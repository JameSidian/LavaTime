using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;

namespace SidianAgent.Mac;

/// <summary>
/// Provides macOS-specific machine identifiers and user information.
/// </summary>
public static class MacOSMachineInfo
{
    private static string? _cachedMachineId;
    private static string? _cachedUsername;

    /// <summary>
    /// Gets a stable, unique machine identifier for macOS.
    /// Uses hardware UUID from IOPlatformExpertDevice.
    /// </summary>
    public static string GetMachineId()
    {
        if (_cachedMachineId != null)
            return _cachedMachineId;

        try
        {
            var identifiers = new List<string>();

            // Get hardware UUID using ioreg
            try
            {
                var process = new Process
                {
                    StartInfo = new ProcessStartInfo
                    {
                        FileName = "/usr/sbin/ioreg",
                        Arguments = "-rd1 -c IOPlatformExpertDevice",
                        RedirectStandardOutput = true,
                        UseShellExecute = false,
                        CreateNoWindow = true
                    }
                };

                process.Start();
                string output = process.StandardOutput.ReadToEnd();
                process.WaitForExit();

                // Extract IOPlatformUUID
                var match = System.Text.RegularExpressions.Regex.Match(output, @"""IOPlatformUUID""\s*=\s*""([^""]+)""");
                if (match.Success)
                {
                    identifiers.Add(match.Groups[1].Value);
                }
            }
            catch { /* Ignore */ }

            // Get serial number using system_profiler
            try
            {
                var process = new Process
                {
                    StartInfo = new ProcessStartInfo
                    {
                        FileName = "/usr/sbin/system_profiler",
                        Arguments = "SPHardwareDataType",
                        RedirectStandardOutput = true,
                        UseShellExecute = false,
                        CreateNoWindow = true
                    }
                };

                process.Start();
                string output = process.StandardOutput.ReadToEnd();
                process.WaitForExit();

                // Extract Serial Number
                var match = System.Text.RegularExpressions.Regex.Match(output, @"Serial Number[^:]*:\s*(.+)");
                if (match.Success)
                {
                    identifiers.Add(match.Groups[1].Value.Trim());
                }
            }
            catch { /* Ignore */ }

            // Get MAC address
            try
            {
                var networkInterfaces = System.Net.NetworkInformation.NetworkInterface.GetAllNetworkInterfaces();
                var mac = networkInterfaces
                    .Where(n => n.OperationalStatus == System.Net.NetworkInformation.OperationalStatus.Up)
                    .Where(n => n.NetworkInterfaceType != System.Net.NetworkInformation.NetworkInterfaceType.Loopback)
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
                // Fallback to hostname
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
    /// Gets the current macOS username.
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



