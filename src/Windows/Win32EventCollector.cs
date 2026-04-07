using Microsoft.Extensions.Logging;
using SidianAgent.Core;
using System.Diagnostics;
using System.Text.RegularExpressions;

namespace SidianAgent.Windows;

/// <summary>
/// Windows-specific event collector using Win32 APIs.
/// Captures active window information every polling interval.
/// </summary>
public sealed class Win32EventCollector : IEventCollector
{
    private readonly ILogger<Win32EventCollector>? _logger;
    private readonly string _machineId;
    private readonly string _sessionUser;

    // Regex patterns for extracting file paths from window titles
    private static readonly Regex[] FilePathPatterns = new[]
    {
        // Common patterns: "Document.docx - Microsoft Word"
        new Regex(@"^(.+\.[a-zA-Z0-9]+)\s*[-–—]\s*.+$", RegexOptions.Compiled),
        
        // Full path in title: "C:\Users\...\file.xlsx - Excel"
        new Regex(@"([A-Z]:\\[^:*?""<>|\r\n]+\.[a-zA-Z0-9]+)", RegexOptions.Compiled),
        
        // UNC paths: "\\server\share\file.doc"
        new Regex(@"(\\\\[^\\:*?""<>|\r\n]+\\[^:*?""<>|\r\n]+\.[a-zA-Z0-9]+)", RegexOptions.Compiled),
    };

    public Win32EventCollector(ILogger<Win32EventCollector>? logger = null)
    {
        _logger = logger;
        _machineId = MachineInfo.GetMachineId();
        _sessionUser = MachineInfo.GetSessionUser();
    }

    /// <summary>
    /// Captures the current active window state.
    /// Returns null if no window is active or an error occurs.
    /// </summary>
    public SidianAgent.Core.ActivityEvent? CaptureCurrentActivity()
    {
        try
        {
            // Get foreground window
            IntPtr hWnd = Win32Interop.GetForegroundWindow();
            if (hWnd == IntPtr.Zero)
            {
                _logger?.LogTrace("No foreground window found");
                return null;
            }

            // Get window title
            string windowTitle = Win32Interop.GetWindowTitle(hWnd);
            if (string.IsNullOrWhiteSpace(windowTitle))
            {
                _logger?.LogTrace("Empty window title for handle {Handle}", hWnd);
                return null;
            }

            // Get process ID
            uint? processId = Win32Interop.GetWindowProcessId(hWnd);
            if (!processId.HasValue || processId == 0)
            {
                _logger?.LogTrace("Could not get process ID for window");
                return null;
            }

            // Get process information
            string? processPath = Win32Interop.GetProcessImagePath(processId.Value);
            string application = string.Empty;

            if (!string.IsNullOrEmpty(processPath))
            {
                application = Path.GetFileName(processPath);
            }
            else
            {
                // Fallback: try using System.Diagnostics.Process
                try
                {
                    using var process = Process.GetProcessById((int)processId.Value);
                    application = process.ProcessName;
                    
                    // Try to get MainModule path (may fail for protected processes)
                    try
                    {
                        processPath = process.MainModule?.FileName;
                    }
                    catch
                    {
                        // Ignore - some processes don't allow module access
                    }
                }
                catch (Exception ex)
                {
                    _logger?.LogTrace(ex, "Could not get process info for PID {ProcessId}", processId);
                }
            }

            // Extract document path from window title or process
            string? documentPath = ExtractDocumentPath(windowTitle, processPath);

            // Get idle time
            uint idleTime = Win32Interop.GetIdleTime();

            // Create event
            var evt = new SidianAgent.Core.ActivityEvent
            {
                Timestamp = DateTime.UtcNow,
                MachineId = _machineId,
                SessionUser = _sessionUser,
                Application = application,
                ProcessPath = processPath,
                WindowTitle = windowTitle,
                DocumentPath = documentPath,
                ProcessId = (int)processId.Value,
                IdleTimeMs = idleTime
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
            _logger?.LogError(ex, "Error capturing activity event");
            return null;
        }
    }

    /// <summary>
    /// Attempts to extract a document file path from the window title or process.
    /// This is best-effort and application-specific.
    /// </summary>
    private string? ExtractDocumentPath(string windowTitle, string? processPath)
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

            // For specific applications, use custom logic
            if (!string.IsNullOrEmpty(processPath))
            {
                string appName = Path.GetFileNameWithoutExtension(processPath).ToLowerInvariant();

                // Microsoft Office apps often show: "filename.docx - Word"
                if (appName.Contains("word") || appName.Contains("excel") || 
                    appName.Contains("powerpoint") || appName.Contains("visio"))
                {
                    return ExtractOfficeDocumentPath(windowTitle);
                }

                // Visual Studio: often shows full path in title
                if (appName.Contains("devenv") || appName.Contains("code"))
                {
                    return ExtractVisualStudioDocumentPath(windowTitle);
                }

                // Notepad, Notepad++
                if (appName.Contains("notepad"))
                {
                    return ExtractNotepadDocumentPath(windowTitle);
                }

                // Adobe Acrobat/Reader
                if (appName.Contains("acro"))
                {
                    return ExtractAdobeDocumentPath(windowTitle);
                }

                // Revit (for future Revit plugin integration)
                if (appName.Contains("revit"))
                {
                    return ExtractRevitDocumentPath(windowTitle);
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
        var parts = windowTitle.Split(new[] { " - " }, StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length > 0)
        {
            var filenamePart = parts[0].Trim();
            
            // Remove mode indicators like [Compatibility Mode], [Read-Only], etc.
            filenamePart = Regex.Replace(filenamePart, @"\s*\[.*?\]\s*", "");
            
            // Check if it has a file extension
            if (filenamePart.Contains('.') && IsValidFilePath(filenamePart))
            {
                return filenamePart;
            }
        }
        return null;
    }

    private string? ExtractVisualStudioDocumentPath(string windowTitle)
    {
        // Visual Studio shows path in various formats
        // Try to find anything that looks like a file path
        var match = Regex.Match(windowTitle, @"([A-Z]:\\[^:*?""<>|\r\n]+\.[a-zA-Z0-9]+)");
        return match.Success ? match.Groups[1].Value : null;
    }

    private string? ExtractNotepadDocumentPath(string windowTitle)
    {
        // Notepad: "*filename.txt - Notepad" or "filename.txt - Notepad"
        var parts = windowTitle.Split(new[] { " - Notepad" }, StringSplitOptions.None);
        if (parts.Length > 0)
        {
            var filename = parts[0].TrimStart('*').Trim();
            if (IsValidFilePath(filename))
            {
                return filename;
            }
        }
        return null;
    }

    private string? ExtractAdobeDocumentPath(string windowTitle)
    {
        // Adobe Reader: "filename.pdf - Adobe Acrobat Reader DC"
        var parts = windowTitle.Split(new[] { " - Adobe" }, StringSplitOptions.None);
        if (parts.Length > 0)
        {
            var filename = parts[0].Trim();
            if (filename.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase))
            {
                return filename;
            }
        }
        return null;
    }

    private string? ExtractRevitDocumentPath(string windowTitle)
    {
        // Revit: "Project Name - Autodesk Revit 2024" or shows full path
        // This is a placeholder for future enhancement with Revit API
        var match = Regex.Match(windowTitle, @"([A-Z]:\\[^:*?""<>|\r\n]+\.rvt)", RegexOptions.IgnoreCase);
        return match.Success ? match.Groups[1].Value : null;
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

            // Check for invalid path characters (excluding wildcards since we're just checking format)
            char[] invalidChars = Path.GetInvalidPathChars();
            if (path.Any(c => invalidChars.Contains(c)))
                return false;

            return true;
        }
        catch
        {
            return false;
        }
    }
}

