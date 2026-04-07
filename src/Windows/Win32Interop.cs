using System.Runtime.InteropServices;
using System.Text;

namespace SidianAgent.Windows;

/// <summary>
/// Win32 API interop declarations for window and process information.
/// </summary>
internal static class Win32Interop
{
    #region Window APIs

    [DllImport("user32.dll")]
    public static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern int GetWindowTextLength(IntPtr hWnd);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll")]
    public static extern bool GetLastInputInfo(ref LASTINPUTINFO plii);

    #endregion

    #region Process APIs

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern IntPtr OpenProcess(
        ProcessAccessFlags processAccess,
        bool bInheritHandle,
        uint processId);

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern bool CloseHandle(IntPtr hObject);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    public static extern bool QueryFullProcessImageName(
        IntPtr hProcess,
        uint dwFlags,
        StringBuilder lpExeName,
        ref uint lpdwSize);

    [DllImport("kernel32.dll")]
    public static extern uint GetTickCount();

    #endregion

    #region Structures

    [StructLayout(LayoutKind.Sequential)]
    public struct LASTINPUTINFO
    {
        public uint cbSize;
        public uint dwTime;
    }

    #endregion

    #region Enums

    [Flags]
    public enum ProcessAccessFlags : uint
    {
        QueryInformation = 0x0400,
        QueryLimitedInformation = 0x1000,
        Synchronize = 0x00100000
    }

    #endregion

    #region Helper Methods

    /// <summary>
    /// Gets the window title from a window handle.
    /// </summary>
    public static string GetWindowTitle(IntPtr hWnd)
    {
        try
        {
            int length = GetWindowTextLength(hWnd);
            if (length == 0)
                return string.Empty;

            var sb = new StringBuilder(length + 1);
            GetWindowText(hWnd, sb, sb.Capacity);
            return sb.ToString();
        }
        catch
        {
            return string.Empty;
        }
    }

    /// <summary>
    /// Gets the process ID associated with a window.
    /// </summary>
    public static uint? GetWindowProcessId(IntPtr hWnd)
    {
        try
        {
            GetWindowThreadProcessId(hWnd, out uint processId);
            return processId > 0 ? processId : null;
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// Gets the full path to the executable for a given process.
    /// </summary>
    public static string? GetProcessImagePath(uint processId)
    {
        IntPtr hProcess = IntPtr.Zero;
        try
        {
            hProcess = OpenProcess(
                ProcessAccessFlags.QueryLimitedInformation,
                false,
                processId);

            if (hProcess == IntPtr.Zero)
                return null;

            uint size = 1024;
            var sb = new StringBuilder((int)size);

            if (QueryFullProcessImageName(hProcess, 0, sb, ref size))
            {
                return sb.ToString();
            }

            return null;
        }
        catch
        {
            return null;
        }
        finally
        {
            if (hProcess != IntPtr.Zero)
                CloseHandle(hProcess);
        }
    }

    /// <summary>
    /// Gets the idle time in milliseconds since last user input.
    /// </summary>
    public static uint GetIdleTime()
    {
        try
        {
            var lastInputInfo = new LASTINPUTINFO();
            lastInputInfo.cbSize = (uint)Marshal.SizeOf(lastInputInfo);

            if (GetLastInputInfo(ref lastInputInfo))
            {
                return GetTickCount() - lastInputInfo.dwTime;
            }

            return 0;
        }
        catch
        {
            return 0;
        }
    }

    #endregion
}



