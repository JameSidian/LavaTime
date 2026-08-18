using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using SidianAgent.Core;

namespace SidianAgent.Windows;

/// <summary>
/// Background service that periodically collects activity events and writes them to storage.
/// This service runs as a Windows Service using the Worker SDK pattern.
/// </summary>
public sealed class ActivityCollectorService : BackgroundService
{
    private readonly IEventCollector _collector;
    private readonly EventBatcher _batcher;
    private readonly JsonLogWriter _logWriter;
    private readonly ILogger<ActivityCollectorService> _logger;
    private readonly TimeSpan _captureInterval = TimeSpan.FromSeconds(10);

    public ActivityCollectorService(
        IEventCollector collector,
        EventBatcher batcher,
        JsonLogWriter logWriter,
        ILogger<ActivityCollectorService> logger)
    {
        _collector = collector;
        _batcher = batcher;
        _logWriter = logWriter;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Sidian Activity Agent started");
        _logger.LogInformation("Capture interval: {Interval} seconds", _captureInterval.TotalSeconds);
        _logger.LogInformation("Machine ID: {MachineId}", MachineInfo.GetMachineId());
        _logger.LogInformation("Session User: {User}", MachineInfo.GetSessionUser());

        // Use a timer-based approach for precise intervals
        using var timer = new PeriodicTimer(_captureInterval);

        try
        {
            // Initial capture
            await CaptureAndProcessAsync(stoppingToken);

            // Continuous capture loop
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                await CaptureAndProcessAsync(stoppingToken);
            }
        }
        catch (OperationCanceledException)
        {
            _logger.LogInformation("Activity collection cancelled");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Fatal error in activity collection loop");
            throw; // Let the service framework handle restart
        }
        finally
        {
            // Flush any remaining events
            await FlushRemainingEventsAsync();
            _logger.LogInformation("Sidian Activity Agent stopped");
        }
    }

    private async Task CaptureAndProcessAsync(CancellationToken cancellationToken)
    {
        try
        {
            // Capture current activity
            var evt = _collector.CaptureCurrentActivity();

            if (evt != null)
            {
                // Add to batch
                bool shouldFlush = _batcher.AddEvent(evt);

                // Flush if needed
                if (shouldFlush)
                {
                    await FlushEventsAsync(cancellationToken);
                }
            }
        }
        catch (Exception ex)
        {
            // Log but don't crash the service
            _logger.LogError(ex, "Error during capture and process cycle");
        }
    }

    private async Task FlushEventsAsync(CancellationToken cancellationToken)
    {
        try
        {
            var events = _batcher.FlushEvents();
            if (events.Length > 0)
            {
                await _logWriter.WriteEventsAsync(events, cancellationToken);
                _logger.LogInformation("Flushed {Count} events to storage", events.Length);
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error flushing events to storage");
        }
    }

    private async Task FlushRemainingEventsAsync()
    {
        try
        {
            if (_batcher.PendingCount > 0)
            {
                _logger.LogInformation("Flushing {Count} remaining events", _batcher.PendingCount);
                await FlushEventsAsync(CancellationToken.None);
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error flushing remaining events");
        }
    }

    public override async Task StopAsync(CancellationToken cancellationToken)
    {
        _logger.LogInformation("Stop requested");
        await base.StopAsync(cancellationToken);
    }
}



