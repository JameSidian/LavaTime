#if WINDOWS
using System.Management;
#endif
using System.Security.Cryptography;
using System.Text;

namespace SidianAgent.Core;

/// <summary>
/// Provides machine-specific identifiers and user information.
/// </summary>
public static class MachineInfo
{
    private static string? _cachedMachineId;
    private static string? _cachedUsername;

    /// <summary>
    /// Gets a stable, unique machine identifier.
    /// On Windows, this is derived from CPU ID, motherboard serial, and MAC address.
    /// </summary>
    public static string GetMachineId()
    {
        if (_cachedMachineId != null)
            return _cachedMachineId;

        try
        {
#if WINDOWS
            // Try WMI-based approach (Windows only)
            var identifiers = new List<string>();

            // CPU ID
            try
            {
                using var searcher = new ManagementObjectSearcher("SELECT ProcessorId FROM Win32_Processor");
                foreach (var obj in searcher.Get())
                {
                    identifiers.Add(obj["ProcessorId"]?.ToString() ?? "");
                }
            }
            catch { /* Ignore */ }

            // Motherboard serial
            try
            {
                using var searcher = new ManagementObjectSearcher("SELECT SerialNumber FROM Win32_BaseBoard");
                foreach (var obj in searcher.Get())
                {
                    identifiers.Add(obj["SerialNumber"]?.ToString() ?? "");
                }
            }
            catch { /* Ignore */ }
#else
            // Non-Windows: Use basic identifiers
            var identifiers = new List<string>();
#endif

            // MAC address
            try
            {
                var networkInterfaces = System.Net.NetworkInformation.NetworkInterface.GetAllNetworkInterfaces();
                var mac = networkInterfaces
                    .Where(n => n.OperationalStatus == System.Net.NetworkInformation.OperationalStatus.Up)
                    .Select(n => n.GetPhysicalAddress().ToString())
                    .FirstOrDefault(m => !string.IsNullOrEmpty(m));
                
                if (!string.IsNullOrEmpty(mac))
                    identifiers.Add(mac);
            }
            catch { /* Ignore */ }

            // Combine and hash
            var combined = string.Join("-", identifiers.Where(s => !string.IsNullOrWhiteSpace(s)));
            if (string.IsNullOrWhiteSpace(combined))
            {
                // Fallback to machine name
                combined = Environment.MachineName;
            }

            _cachedMachineId = ComputeSha256Hash(combined);
            return _cachedMachineId;
        }
        catch
        {
            // Ultimate fallback
            _cachedMachineId = ComputeSha256Hash(Environment.MachineName);
            return _cachedMachineId;
        }
    }

    /// <summary>
    /// Gets the current Windows username.
    /// </summary>
    public static string GetSessionUser()
    {
        if (_cachedUsername != null)
            return _cachedUsername;

        try
        {
            _cachedUsername = Environment.UserName;
            return _cachedUsername;
        }
        catch
        {
            return "Unknown";
        }
    }

    private static string ComputeSha256Hash(string input)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(input));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }
}

