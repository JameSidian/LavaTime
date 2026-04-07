using Microsoft.Extensions.Logging;
using SidianAgent.Core;
using System.Diagnostics;
using System.Text.RegularExpressions;

namespace SidianAgent.Mac;

/// <summary>
/// macOS-specific event collector using NSWorkspace and CGWindowList APIs.
/// Captures active window information every polling interval.
/// </summary>
public sealed class MacOSEventCollector : IEventCollector
{
    private readonly ILogger<MacOSEventCollector>? _logger;
    private readonly string _machineId;
    private readonly string _sessionUser;

    // Regex patterns for extracting file paths from window titles
    private static readonly Regex[] FilePathPatterns = new[]
    {
        // Full path: "/Users/name/Documents/file.txt - Application"
        new Regex(@"(/[^:]+\.[a-zA-Z0-9]+)", RegexOptions.Compiled),
        
        // Filename with extension at start
        new Regex(@"^([^/]+\.[a-zA-Z0-9]+)\s*[-–—]\s*.+$", RegexOptions.Compiled),
    };

    public MacOSEventCollector(ILogger<MacOSEventCollector>? logger = null)
    {
        _logger = logger;
        _machineId = MacOSMachineInfo.GetMachineId();
        _sessionUser = MacOSMachineInfo.GetSessionUser();
    }

    /// <summary>
    /// Captures the current active window state on macOS.
    /// Returns null if no window is active or an error occurs.
    /// </summary>
    public SidianAgent.Core.ActivityEvent? CaptureCurrentActivity()
    {
        try
        {
            // Use CGWindowList to get the frontmost window directly
            // This works from command-line apps unlike NSWorkspace
            _logger?.LogDebug("Getting window list via CGWindowListCopyWindowInfo...");
            
            var (processId, windowTitle, appName) = GetFrontmostWindowInfo();
            
            if (processId == 0 || string.IsNullOrWhiteSpace(appName))
            {
                _logger?.LogDebug("No valid frontmost window found");
                return null;
            }

            _logger?.LogDebug("Found frontmost: PID={PID}, App={App}, Title={Title}", 
                processId, appName, windowTitle ?? "(none)");

            // Get process path using Process API
            string? processPath = null;
            try
            {
                using var process = Process.GetProcessById(processId);
                processPath = process.MainModule?.FileName;
            }
            catch (Exception ex)
            {
                _logger?.LogTrace(ex, "Could not get process path for PID {PID}", processId);
            }

            // Get bundle ID (best effort, may not always work)
            string? bundleId = GetBundleIdForProcess(processId);

            // Extract document path from window title or process
            string? documentPath = ExtractDocumentPath(windowTitle ?? "", bundleId, processPath);

            // Get idle time
            double idleTimeSeconds = MacOSInterop.GetIdleTimeSeconds();
            uint idleTimeMs = (uint)(idleTimeSeconds * 1000);

            // Create event
            var evt = new SidianAgent.Core.ActivityEvent
            {
                Timestamp = DateTime.UtcNow,
                MachineId = _machineId,
                SessionUser = _sessionUser,
                Application = appName,
                ProcessPath = processPath,
                WindowTitle = windowTitle ?? "",
                DocumentPath = documentPath,
                ProcessId = processId,
                IdleTimeMs = idleTimeMs
            };

            _logger?.LogDebug(
                "Captured: {App} | {Title} | Doc: {Doc}",
                evt.Application,
                evt.WindowTitle.Length > 50 ? evt.WindowTitle[..50] + "..." : evt.WindowTitle,
                evt.DocumentPath ?? "(none)");

            return evt;
        }
        catch (Exception ex)
        {
            // Swallow errors - don't crash the service
            _logger?.LogError(ex, "Error capturing activity event on macOS");
            return null;
        }
    }

    /// <summary>
    /// Gets the frontmost window info (PID, title, app name) using CGWindowList.
    /// This works from command-line apps unlike NSWorkspace.
    /// </summary>
    private (int processId, string? windowTitle, string? appName) GetFrontmostWindowInfo()
    {
        IntPtr windowList = IntPtr.Zero;
        try
        {
            // Get list of on-screen windows, ordered by layer (frontmost first)
            windowList = MacOSInterop.CGWindowListCopyWindowInfo(
                MacOSInterop.kCGWindowListOptionOnScreenOnly | MacOSInterop.kCGWindowListExcludeDesktopElements,
                MacOSInterop.kCGNullWindowID);

            if (windowList == IntPtr.Zero)
            {
                _logger?.LogDebug("CGWindowListCopyWindowInfo returned null");
                return (0, null, null);
            }

            int count = MacOSInterop.CFArrayGetCount(windowList);
            _logger?.LogDebug("Found {Count} windows", count);

            // First pass: Look for a layer 0 window (normal app window)
            // These are actual app content windows, not menu bar apps
            // Check ALL windows, not just first 30
            for (int i = 0; i < count; i++)
            {
                IntPtr windowInfo = MacOSInterop.CFArrayGetValueAtIndex(windowList, i);
                if (windowInfo == IntPtr.Zero)
                {
                    _logger?.LogDebug("Window {Index}: windowInfo is null", i);
                    continue;
                }

                // Get window layer (0 = normal window level)
                int? layer = MacOSInterop.GetDictionaryInt(windowInfo, "kCGWindowLayer");
                
                // Get process ID
                int? pid = MacOSInterop.GetDictionaryInt(windowInfo, "kCGWindowOwnerPID");
                
                // Get window name (title)
                string? title = MacOSInterop.GetDictionaryString(windowInfo, "kCGWindowName");
                
                // Get owner name (application name)
                string? owner = MacOSInterop.GetDictionaryString(windowInfo, "kCGWindowOwnerName");

                // Only log first 30 windows to avoid spam, but always log layer 0 windows
                if (i < 30 || layer == 0)
                {
                    _logger?.LogDebug("Window {Index}: PID={PID}, Owner={Owner}, Title={Title}, Layer={Layer}", 
                        i, pid?.ToString() ?? "null", owner ?? "null", title ?? "null", layer?.ToString() ?? "null");
                }

                // Skip system windows and UI elements
                if (owner == "Window Server" || 
                    owner == "Dock" || 
                    owner == "SystemUIServer" ||
                    owner == "Control Center" ||
                    owner == "Notification Center" ||
                    owner == "Spotlight")
                {
                    _logger?.LogDebug("  → Skipping system/UI window: {Owner}", owner);
                    continue;
                }

                // Skip very high layer numbers (system overlays, cursor layer, etc.)
                if (layer.HasValue && layer.Value > 100)
                {
                    _logger?.LogDebug("  → Skipping high layer window: {Layer}", layer);
                    continue;
                }

                // FIRST PASS: Only accept layer 0 windows (normal app windows)
                if (pid.HasValue && pid > 0 && !string.IsNullOrWhiteSpace(owner) && layer == 0)
                {
                    _logger?.LogDebug("✓ Accepting window {Index} as frontmost (layer 0 app window)", i);
                    return (pid.Value, title, owner);
                }
            }

            _logger?.LogDebug("No layer 0 window found, trying second pass (windows with titles)...");
            
            // SECOND PASS: If no layer 0 window found, accept any app with a title
            // (This catches some edge cases where apps use different layers)
            for (int i = 0; i < count; i++)
            {
                IntPtr windowInfo = MacOSInterop.CFArrayGetValueAtIndex(windowList, i);
                if (windowInfo == IntPtr.Zero)
                    continue;

                int? pid = MacOSInterop.GetDictionaryInt(windowInfo, "kCGWindowOwnerPID");
                string? owner = MacOSInterop.GetDictionaryString(windowInfo, "kCGWindowOwnerName");
                string? title = MacOSInterop.GetDictionaryString(windowInfo, "kCGWindowName");
                
                // Skip system windows
                if (owner == "Window Server" || owner == "Dock" || owner == "SystemUIServer" ||
                    owner == "Control Center" || owner == "Notification Center" || owner == "Spotlight")
                    continue;

                // Accept if it has a title (actual content window)
                if (pid.HasValue && pid > 0 && !string.IsNullOrWhiteSpace(owner) && !string.IsNullOrWhiteSpace(title))
                {
                    _logger?.LogDebug("✓ Accepting window {Index} as frontmost (has title)", i);
                    return (pid.Value, title, owner);
                }
            }

            return (0, null, null);
        }
        catch (Exception ex)
        {
            _logger?.LogTrace(ex, "Error getting frontmost window info");
            return (0, null, null);
        }
        finally
        {
            if (windowList != IntPtr.Zero)
                MacOSInterop.CFRelease(windowList);
        }
    }

    /// <summary>
    /// Gets the bundle ID for a process (best effort).
    /// </summary>
    private string? GetBundleIdForProcess(int processId)
    {
        try
        {
            using var process = Process.GetProcessById(processId);
            // Try to extract bundle ID from process path
            var path = process.MainModule?.FileName;
            if (path?.Contains(".app/") == true)
            {
                // Extract bundle ID from path like "/Applications/Safari.app/Contents/MacOS/Safari"
                var match = Regex.Match(path, @"([^/]+)\.app/");
                if (match.Success)
                {
                    return "com.apple." + match.Groups[1].Value.ToLowerInvariant();
                }
            }
            return null;
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// DEPRECATED: Gets the title of the active window using CGWindowList.
    /// Now using GetFrontmostWindowInfo instead.
    /// </summary>
    private string GetActiveWindowTitle(int processId)
    {
        IntPtr windowList = IntPtr.Zero;
        try
        {
            // Get list of on-screen windows
            windowList = MacOSInterop.CGWindowListCopyWindowInfo(
                MacOSInterop.kCGWindowListOptionOnScreenOnly | MacOSInterop.kCGWindowListExcludeDesktopElements,
                MacOSInterop.kCGNullWindowID);

            if (windowList == IntPtr.Zero)
                return string.Empty;

            int count = MacOSInterop.CFArrayGetCount(windowList);

            // Find window matching the process ID
            for (int i = 0; i < count; i++)
            {
                IntPtr windowInfo = MacOSInterop.CFArrayGetValueAtIndex(windowList, i);
                if (windowInfo == IntPtr.Zero)
                    continue;

                // Check if this window belongs to our process
                int? windowPid = MacOSInterop.GetDictionaryInt(windowInfo, "kCGWindowOwnerPID");
                if (windowPid == processId)
                {
                    // Get window name (title)
                    string? title = MacOSInterop.GetDictionaryString(windowInfo, "kCGWindowName");
                    if (!string.IsNullOrWhiteSpace(title))
                    {
                        return title;
                    }
                }
            }

            return string.Empty;
        }
        catch (Exception ex)
        {
            _logger?.LogTrace(ex, "Error getting window title for PID {ProcessId}", processId);
            return string.Empty;
        }
        finally
        {
            if (windowList != IntPtr.Zero)
                MacOSInterop.CFRelease(windowList);
        }
    }

    /// <summary>
    /// Attempts to extract a document file path from the window title or application.
    /// This is best-effort and application-specific.
    /// </summary>
    private string? ExtractDocumentPath(string windowTitle, string? bundleId, string? appPath)
    {
        if (string.IsNullOrWhiteSpace(windowTitle))
            return null;

        try
        {
            // Try each regex pattern
            foreach (var pattern in FilePathPatterns)
            {
                var match = pattern.Match(windowTitle);
                if (match.Success)
                {
                    var path = match.Groups[1].Value.Trim();
                    
                    // Validate that it looks like a real path
                    if (IsValidFilePath(path))
                    {
                        return path;
                    }
                }
            }

            // Application-specific extraction based on bundle ID
            if (!string.IsNullOrEmpty(bundleId))
            {
                // Microsoft Office apps
                if (bundleId.Contains("microsoft.Word") || 
                    bundleId.Contains("microsoft.Excel") || 
                    bundleId.Contains("microsoft.Powerpoint"))
                {
                    return ExtractOfficeDocumentPath(windowTitle);
                }

                // Visual Studio Code
                if (bundleId.Contains("com.microsoft.VSCode"))
                {
                    return ExtractVSCodeDocumentPath(windowTitle);
                }

                // TextEdit
                if (bundleId.Contains("com.apple.TextEdit"))
                {
                    return ExtractTextEditDocumentPath(windowTitle);
                }

                // Preview (PDF viewer)
                if (bundleId.Contains("com.apple.Preview"))
                {
                    return ExtractPreviewDocumentPath(windowTitle);
                }

                // Xcode
                if (bundleId.Contains("com.apple.dt.Xcode"))
                {
                    return ExtractXcodeDocumentPath(windowTitle);
                }
            }

            return null;
        }
        catch (Exception ex)
        {
            _logger?.LogTrace(ex, "Error extracting document path from title: {Title}", windowTitle);
            return null;
        }
    }

    private string? ExtractOfficeDocumentPath(string windowTitle)
    {
        // Pattern: "filename.ext - AppName" or "filename.ext [Mode] - AppName"
        var parts = windowTitle.Split(new[] { " - ", " — " }, StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length > 0)
        {
            var filenamePart = parts[0].Trim();
            
            // Remove mode indicators
            filenamePart = Regex.Replace(filenamePart, @"\s*\[.*?\]\s*", "");
            
            if (filenamePart.Contains('.') && IsValidFilePath(filenamePart))
            {
                return filenamePart;
            }
        }
        return null;
    }

    private string? ExtractVSCodeDocumentPath(string windowTitle)
    {
        // VS Code shows: "filename.ext - folder - Visual Studio Code"
        // Or full path in some cases
        var match = Regex.Match(windowTitle, @"(/[^:]+\.[a-zA-Z0-9]+)");
        if (match.Success)
            return match.Groups[1].Value;

        // Just filename
        var parts = windowTitle.Split(new[] { " - " }, StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length > 0 && parts[0].Contains('.'))
            return parts[0].Trim();

        return null;
    }

    private string? ExtractTextEditDocumentPath(string windowTitle)
    {
        // TextEdit shows filename or full path
        if (windowTitle.StartsWith("/"))
            return windowTitle;

        if (windowTitle.Contains('.'))
            return windowTitle;

        return null;
    }

    private string? ExtractPreviewDocumentPath(string windowTitle)
    {
        // Preview shows the filename or path
        if (windowTitle.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase))
            return windowTitle;

        return null;
    }

    private string? ExtractXcodeDocumentPath(string windowTitle)
    {
        // Xcode shows: "filename.swift — Workspace"
        var parts = windowTitle.Split(new[] { " — ", " - " }, StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length > 0 && parts[0].Contains('.'))
            return parts[0].Trim();

        return null;
    }

    private bool IsValidFilePath(string path)
    {
        try
        {
            // Must have an extension
            if (!path.Contains('.'))
                return false;

            var extension = Path.GetExtension(path);
            if (string.IsNullOrEmpty(extension) || extension.Length < 2)
                return false;

            return true;
        }
        catch
        {
            return false;
        }
    }
}

