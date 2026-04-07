namespace SidianAgent.Core;

/// <summary>
/// Platform-specific event collector interface.
/// Implementations capture active window information from the OS.
/// </summary>
public interface IEventCollector
{
    /// <summary>
    /// Captures the current active window/application state.
    /// Returns null if no valid window is active or an error occurred.
    /// </summary>
    /// <returns>ActivityEvent or null.</returns>
    SidianAgent.Core.ActivityEvent? CaptureCurrentActivity();
}

