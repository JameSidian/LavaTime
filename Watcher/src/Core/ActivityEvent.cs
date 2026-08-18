using System.Text.Json.Serialization;

namespace SidianAgent.Core;

/// <summary>
/// Represents a single activity event captured by the agent.
/// This is the core data model that will be logged locally and eventually sent to the cloud.
/// </summary>
public sealed class ActivityEvent
{
    /// <summary>
    /// UTC timestamp when this event was captured.
    /// </summary>
    [JsonPropertyName("timestamp")]
    public DateTime Timestamp { get; set; }

    /// <summary>
    /// Unique machine identifier (fingerprint).
    /// </summary>
    [JsonPropertyName("machineId")]
    public string MachineId { get; set; } = string.Empty;

    /// <summary>
    /// Windows username of the current session user.
    /// </summary>
    [JsonPropertyName("sessionUser")]
    public string SessionUser { get; set; } = string.Empty;

    /// <summary>
    /// Name of the active application (e.g., "chrome.exe", "WINWORD.EXE").
    /// </summary>
    [JsonPropertyName("application")]
    public string Application { get; set; } = string.Empty;

    /// <summary>
    /// Full path to the application executable.
    /// </summary>
    [JsonPropertyName("processPath")]
    public string? ProcessPath { get; set; }

    /// <summary>
    /// Title of the active window.
    /// </summary>
    [JsonPropertyName("windowTitle")]
    public string WindowTitle { get; set; } = string.Empty;

    /// <summary>
    /// Extracted document path (if determinable from window title or other means).
    /// Null if no document path could be extracted.
    /// </summary>
    [JsonPropertyName("documentPath")]
    public string? DocumentPath { get; set; }

    /// <summary>
    /// Process ID of the active application.
    /// </summary>
    [JsonPropertyName("processId")]
    public int ProcessId { get; set; }

    /// <summary>
    /// Idle time in milliseconds since last user input.
    /// </summary>
    [JsonPropertyName("idleTimeMs")]
    public uint IdleTimeMs { get; set; }
}

