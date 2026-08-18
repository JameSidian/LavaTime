using System.Text.Json;
using Microsoft.Extensions.Logging;

namespace SidianAgent.Core;

/// <summary>
/// Writes activity events to a rolling JSON log file.
/// TODO: Replace this with an HTTP client that uploads to the backend.
/// 
/// PERFORMANCE NOTES:
/// ==================
/// - File writes are batched (50 events or 5 minutes)
/// - Uses file locking to prevent corruption
/// - Synchronous writes (blocking) - consider async in future
/// - No compression - logs can grow large over time
/// 
/// SYSTEM IMPACT:
/// ==============
/// - Disk I/O: Burst writes every 5 minutes (minimal impact)
/// - File handles: One file handle per day (negligible)
/// - Disk space: ~1-5 MB per day, ~30-150 MB per month
/// - No automatic cleanup - implement log rotation
/// </summary>
public sealed class JsonLogWriter : IDisposable
{
    private readonly string _logDirectory;
    private readonly ILogger<JsonLogWriter>? _logger;
    private readonly object _lock = new();
    private readonly JsonSerializerOptions _jsonOptions;

    public JsonLogWriter(string logDirectory, ILogger<JsonLogWriter>? logger = null)
    {
        _logDirectory = logDirectory;
        _logger = logger;

        _jsonOptions = new JsonSerializerOptions
        {
            WriteIndented = false,
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };

        // Ensure log directory exists
        try
        {
            Directory.CreateDirectory(_logDirectory);
        }
        catch (Exception ex)
        {
            _logger?.LogError(ex, "Failed to create log directory: {Directory}", _logDirectory);
        }
    }

    /// <summary>
    /// Writes a batch of events to the log file.
    /// Uses a rolling file pattern: activity-YYYY-MM-DD.jsonl
    /// Each event is written as a single line (JSON Lines format).
    /// </summary>
    public async Task WriteEventsAsync(IEnumerable<SidianAgent.Core.ActivityEvent> events, CancellationToken cancellationToken = default)
    {
        if (events == null || !events.Any())
            return;

        var date = DateTime.UtcNow.ToString("yyyy-MM-dd");
        var logFile = Path.Combine(_logDirectory, $"activity-{date}.jsonl");

        try
        {
            lock (_lock)
            {
                // Append each event as a single line
                using var writer = new StreamWriter(logFile, append: true);
                foreach (var evt in events)
                {
                    var json = JsonSerializer.Serialize(evt, _jsonOptions);
                    writer.WriteLine(json);
                }
            }

            _logger?.LogDebug("Wrote {Count} events to {File}", events.Count(), logFile);
        }
        catch (Exception ex)
        {
            _logger?.LogError(ex, "Failed to write events to log file: {File}", logFile);
        }

        // TODO: In the future, replace the above with:
        // await _httpClient.PostAsJsonAsync("https://api.sidian.com/events", events, cancellationToken);
    }

    /// <summary>
    /// Writes a single event immediately (for testing or low-volume scenarios).
    /// </summary>
    public async Task WriteEventAsync(SidianAgent.Core.ActivityEvent evt, CancellationToken cancellationToken = default)
    {
        await WriteEventsAsync(new[] { evt }, cancellationToken);
    }

    public void Dispose()
    {
        // Nothing to dispose for file-based logging
        // In the future, dispose HttpClient here
    }
}

