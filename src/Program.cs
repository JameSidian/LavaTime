using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using SidianAgent.Core;
using System.Runtime.InteropServices;

#if WINDOWS
using SidianAgent.Windows;
#elif OSX
using SidianAgent.Mac;
#endif

namespace SidianAgent;

/// <summary>
/// Entry point for the Sidian Activity Agent.
/// Configures and runs as a platform-specific service (Windows Service or macOS launchd).
/// </summary>
public class Program
{
    public static void Main(string[] args)
    {
        try
        {
            CreateHostBuilder(args).Build().Run();
        }
        catch (Exception ex)
        {
            // Platform-specific error logging
            if (RuntimeInformation.IsOSPlatform(OSPlatform.Windows))
            {
                try
                {
                    System.Diagnostics.EventLog.WriteEntry(
                        "Application",
                        $"Sidian Activity Agent failed to start: {ex}",
                        System.Diagnostics.EventLogEntryType.Error);
                }
                catch
                {
                    Console.Error.WriteLine($"Fatal error: {ex}");
                }
            }
            else
            {
                Console.Error.WriteLine($"Fatal error: {ex}");
            }

            throw;
        }
    }

    public static IHostBuilder CreateHostBuilder(string[] args)
    {
        var builder = Host.CreateDefaultBuilder(args);

        // Platform-specific service configuration
        if (RuntimeInformation.IsOSPlatform(OSPlatform.Windows))
        {
#if WINDOWS
            builder.UseWindowsService(options =>
            {
                options.ServiceName = "SidianActivityAgent";
            });
#endif
        }
        else if (RuntimeInformation.IsOSPlatform(OSPlatform.OSX))
        {
#if OSX
            // On macOS, use systemd hosting (works with launchd)
            builder.UseSystemd();
#endif
        }

        builder.ConfigureServices((hostContext, services) =>
        {
            // Determine log directory (platform-specific)
            string logDirectory = GetLogDirectory();

            // Register platform-specific event collector
            if (RuntimeInformation.IsOSPlatform(OSPlatform.Windows))
            {
#if WINDOWS
                services.AddSingleton<IEventCollector, Win32EventCollector>();
                services.AddHostedService<ActivityCollectorService>();
#endif
            }
            else if (RuntimeInformation.IsOSPlatform(OSPlatform.OSX))
            {
#if OSX
                services.AddSingleton<IEventCollector, MacOSEventCollector>();
                services.AddHostedService<MacOSBackgroundService>();
#endif
            }
            else
            {
                throw new PlatformNotSupportedException("This platform is not yet supported. Only Windows and macOS are currently supported.");
            }

            // Register shared core services
            services.AddSingleton<EventBatcher>(_ => new EventBatcher(batchSize: 50));
            services.AddSingleton<JsonLogWriter>(sp => 
            {
                var logger = sp.GetService<ILogger<JsonLogWriter>>();
                return new JsonLogWriter(logDirectory, logger);
            });
        });

        builder.ConfigureLogging((hostContext, logging) =>
        {
            logging.ClearProviders();
            
            // Console logging (useful during development)
            logging.AddConsole();

            // Platform-specific logging
            if (RuntimeInformation.IsOSPlatform(OSPlatform.Windows))
            {
#if WINDOWS
                // Windows Event Log
                logging.AddEventLog(settings =>
                {
                    settings.SourceName = "SidianActivityAgent";
                });
#endif
            }

            // Set minimum log level
            logging.SetMinimumLevel(LogLevel.Information);
        });

        return builder;
    }

    /// <summary>
    /// Gets the platform-specific log directory.
    /// </summary>
    private static string GetLogDirectory()
    {
        if (RuntimeInformation.IsOSPlatform(OSPlatform.Windows))
        {
            // Windows: C:\ProgramData\SidianAgent\logs
            return Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData),
                "SidianAgent",
                "logs");
        }
        else if (RuntimeInformation.IsOSPlatform(OSPlatform.OSX))
        {
            // macOS: ~/Library/Logs/SidianAgent or /var/log/SidianAgent
            // Use user's Library for easier access during development
            string userLibrary = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
                "Library",
                "Logs",
                "SidianAgent");
            
            return userLibrary;
        }
        else
        {
            // Linux (future): /var/log/SidianAgent
            return Path.Combine("/var", "log", "SidianAgent");
        }
    }
}

