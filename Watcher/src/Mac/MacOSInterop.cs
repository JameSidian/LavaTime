using System.Runtime.InteropServices;
using System.Text;

namespace SidianAgent.Mac;

/// <summary>
/// macOS native API interop declarations for window and process information.
/// Uses Objective-C runtime and Accessibility APIs.
/// </summary>
internal static class MacOSInterop
{
    #region Constants

    private const string AppKitFramework = "/System/Library/Frameworks/AppKit.framework/AppKit";
    private const string CoreGraphicsFramework = "/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics";
    private const string ApplicationServicesFramework = "/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices";

    #endregion

    #region Objective-C Runtime

    [DllImport("/usr/lib/libobjc.dylib")]
    public static extern IntPtr objc_getClass(string name);

    [DllImport("/usr/lib/libobjc.dylib")]
    public static extern IntPtr sel_registerName(string name);

    [DllImport("/usr/lib/libobjc.dylib", EntryPoint = "objc_msgSend")]
    public static extern IntPtr objc_msgSend_IntPtr(IntPtr receiver, IntPtr selector);

    [DllImport("/usr/lib/libobjc.dylib", EntryPoint = "objc_msgSend")]
    public static extern void objc_msgSend_void(IntPtr receiver, IntPtr selector);

    [DllImport("/usr/lib/libobjc.dylib", EntryPoint = "objc_msgSend")]
    public static extern int objc_msgSend_int(IntPtr receiver, IntPtr selector);

    [DllImport("/usr/lib/libobjc.dylib", EntryPoint = "objc_msgSend")]
    public static extern long objc_msgSend_long(IntPtr receiver, IntPtr selector);

    #endregion

    #region Core Graphics (Window Information)

    [DllImport(CoreGraphicsFramework)]
    public static extern IntPtr CGWindowListCopyWindowInfo(uint option, uint relativeToWindow);

    [DllImport(CoreGraphicsFramework)]
    public static extern IntPtr CGEventSourceSecondsSinceLastEventType(int sourceType, int eventType);

    public const uint kCGWindowListOptionOnScreenOnly = 1;
    public const uint kCGWindowListExcludeDesktopElements = 16;
    public const uint kCGNullWindowID = 0;

    // Event types for idle time
    public const int kCGEventSourceStateHIDSystemState = 1;
    public const int kCGAnyInputEventType = ~0;

    #endregion

    #region Accessibility API (Window Titles)

    [DllImport(ApplicationServicesFramework)]
    public static extern IntPtr AXUIElementCreateApplication(int pid);

    [DllImport(ApplicationServicesFramework)]
    public static extern int AXUIElementCopyAttributeValue(IntPtr element, IntPtr attribute, out IntPtr value);

    // AX error codes
    public const int kAXErrorSuccess = 0;
    public const int kAXErrorFailure = -25200;
    public const int kAXErrorAttributeUnsupported = -25201;
    public const int kAXErrorInvalidUIElement = -25202;
    public const int kAXErrorCannotComplete = -25203;
    public const int kAXErrorNotImplemented = -25204;

    #endregion

    #region Core Foundation (String and Array handling)

    [DllImport("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation")]
    public static extern int CFArrayGetCount(IntPtr array);

    [DllImport("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation")]
    public static extern IntPtr CFArrayGetValueAtIndex(IntPtr array, int index);

    [DllImport("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation")]
    public static extern IntPtr CFDictionaryGetValue(IntPtr dict, IntPtr key);

    [DllImport("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation")]
    public static extern IntPtr CFCopyDescription(IntPtr cf);

    [DllImport("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation")]
    public static extern void CFRelease(IntPtr obj);

    [DllImport("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation")]
    public static extern IntPtr CFStringCreateWithCString(IntPtr allocator, string str, uint encoding);

    [DllImport("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation")]
    public static extern int CFStringGetLength(IntPtr str);

    [DllImport("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation")]
    public static extern bool CFStringGetCString(IntPtr str, byte[] buffer, int bufferSize, uint encoding);

    [DllImport("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation")]
    public static extern int CFNumberGetValue(IntPtr number, int type, out int value);

    [DllImport("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation")]
    public static extern int CFNumberGetValue(IntPtr number, int type, out long value);

    public const uint kCFStringEncodingUTF8 = 0x08000100;
    public const int kCFNumberIntType = 9;
    public const int kCFNumberLongType = 10;

    #endregion

    #region Helper Methods

    /// <summary>
    /// Converts a CFString to a C# string.
    /// </summary>
    public static string? CFStringToString(IntPtr cfString)
    {
        if (cfString == IntPtr.Zero)
            return null;

        try
        {
            int length = CFStringGetLength(cfString);
            if (length == 0)
                return string.Empty;

            byte[] buffer = new byte[length * 4 + 1]; // UTF-8 can use up to 4 bytes per char
            if (CFStringGetCString(cfString, buffer, buffer.Length, kCFStringEncodingUTF8))
            {
                return Encoding.UTF8.GetString(buffer).TrimEnd('\0');
            }

            return null;
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// Gets a string value from a CFDictionary.
    /// </summary>
    public static string? GetDictionaryString(IntPtr dict, string key)
    {
        try
        {
            IntPtr cfKey = CFStringCreateWithCString(IntPtr.Zero, key, kCFStringEncodingUTF8);
            if (cfKey == IntPtr.Zero)
                return null;

            try
            {
                IntPtr value = CFDictionaryGetValue(dict, cfKey);
                if (value == IntPtr.Zero)
                    return null;

                return CFStringToString(value);
            }
            finally
            {
                CFRelease(cfKey);
            }
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// Gets an integer value from a CFDictionary.
    /// </summary>
    public static int? GetDictionaryInt(IntPtr dict, string key)
    {
        try
        {
            IntPtr cfKey = CFStringCreateWithCString(IntPtr.Zero, key, kCFStringEncodingUTF8);
            if (cfKey == IntPtr.Zero)
                return null;

            try
            {
                IntPtr value = CFDictionaryGetValue(dict, cfKey);
                if (value == IntPtr.Zero)
                    return null;

                if (CFNumberGetValue(value, kCFNumberIntType, out int intValue) != 0)
                    return intValue;

                return null;
            }
            finally
            {
                CFRelease(cfKey);
            }
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// Gets the idle time in seconds since last user input.
    /// </summary>
    public static double GetIdleTimeSeconds()
    {
        try
        {
            IntPtr seconds = CGEventSourceSecondsSinceLastEventType(
                kCGEventSourceStateHIDSystemState,
                kCGAnyInputEventType);

            // CGEventSourceSecondsSinceLastEventType returns a double encoded as IntPtr
            return BitConverter.Int64BitsToDouble(seconds.ToInt64());
        }
        catch
        {
            return 0;
        }
    }

    /// <summary>
    /// Calls an Objective-C method using NSWorkspace to get the frontmost application.
    /// </summary>
    public static IntPtr GetFrontmostApplication()
    {
        try
        {
            // Get NSWorkspace shared instance
            IntPtr nsWorkspaceClass = objc_getClass("NSWorkspace");
            IntPtr sharedWorkspaceSelector = sel_registerName("sharedWorkspace");
            IntPtr workspace = objc_msgSend_IntPtr(nsWorkspaceClass, sharedWorkspaceSelector);

            if (workspace == IntPtr.Zero)
                return IntPtr.Zero;

            // Get frontmost application
            IntPtr frontmostAppSelector = sel_registerName("frontmostApplication");
            IntPtr app = objc_msgSend_IntPtr(workspace, frontmostAppSelector);

            return app;
        }
        catch
        {
            return IntPtr.Zero;
        }
    }

    /// <summary>
    /// Gets the localized name of an NSRunningApplication.
    /// </summary>
    public static string? GetApplicationName(IntPtr app)
    {
        try
        {
            if (app == IntPtr.Zero)
                return null;

            IntPtr selector = sel_registerName("localizedName");
            IntPtr namePtr = objc_msgSend_IntPtr(app, selector);

            return CFStringToString(namePtr);
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// Gets the bundle identifier of an NSRunningApplication.
    /// </summary>
    public static string? GetApplicationBundleIdentifier(IntPtr app)
    {
        try
        {
            if (app == IntPtr.Zero)
                return null;

            IntPtr selector = sel_registerName("bundleIdentifier");
            IntPtr bundleIdPtr = objc_msgSend_IntPtr(app, selector);

            return CFStringToString(bundleIdPtr);
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// Gets the process identifier (PID) of an NSRunningApplication.
    /// </summary>
    public static int? GetApplicationProcessId(IntPtr app)
    {
        try
        {
            if (app == IntPtr.Zero)
                return null;

            IntPtr selector = sel_registerName("processIdentifier");
            int pid = objc_msgSend_int(app, selector);

            return pid > 0 ? pid : null;
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// Gets the bundle URL (application path) of an NSRunningApplication.
    /// </summary>
    public static string? GetApplicationPath(IntPtr app)
    {
        try
        {
            if (app == IntPtr.Zero)
                return null;

            // Get bundleURL
            IntPtr bundleUrlSelector = sel_registerName("bundleURL");
            IntPtr urlPtr = objc_msgSend_IntPtr(app, bundleUrlSelector);

            if (urlPtr == IntPtr.Zero)
                return null;

            // Get path from URL
            IntPtr pathSelector = sel_registerName("path");
            IntPtr pathPtr = objc_msgSend_IntPtr(urlPtr, pathSelector);

            return CFStringToString(pathPtr);
        }
        catch
        {
            return null;
        }
    }

    /// <summary>
    /// Gets the title of the focused window for a given process using Accessibility API.
    /// Requires Accessibility permissions.
    /// </summary>
    public static string? GetWindowTitleForProcess(int pid)
    {
        IntPtr appElement = IntPtr.Zero;
        IntPtr focusedWindowAttr = IntPtr.Zero;
        IntPtr titleAttr = IntPtr.Zero;
        IntPtr focusedWindow = IntPtr.Zero;
        IntPtr titleValue = IntPtr.Zero;

        try
        {
            // Create an accessibility element for the application
            appElement = AXUIElementCreateApplication(pid);
            if (appElement == IntPtr.Zero)
                return null;

            // Create CFString for "AXFocusedWindow" attribute
            focusedWindowAttr = CFStringCreateWithCString(IntPtr.Zero, "AXFocusedWindow", kCFStringEncodingUTF8);
            if (focusedWindowAttr == IntPtr.Zero)
                return null;

            // Get the focused window
            int result = AXUIElementCopyAttributeValue(appElement, focusedWindowAttr, out focusedWindow);
            if (result != kAXErrorSuccess || focusedWindow == IntPtr.Zero)
                return null;

            // Create CFString for "AXTitle" attribute
            titleAttr = CFStringCreateWithCString(IntPtr.Zero, "AXTitle", kCFStringEncodingUTF8);
            if (titleAttr == IntPtr.Zero)
                return null;

            // Get the title
            result = AXUIElementCopyAttributeValue(focusedWindow, titleAttr, out titleValue);
            if (result != kAXErrorSuccess || titleValue == IntPtr.Zero)
                return null;

            return CFStringToString(titleValue);
        }
        catch
        {
            return null;
        }
        finally
        {
            // Clean up CF objects
            if (titleValue != IntPtr.Zero) CFRelease(titleValue);
            if (focusedWindow != IntPtr.Zero) CFRelease(focusedWindow);
            if (titleAttr != IntPtr.Zero) CFRelease(titleAttr);
            if (focusedWindowAttr != IntPtr.Zero) CFRelease(focusedWindowAttr);
            if (appElement != IntPtr.Zero) CFRelease(appElement);
        }
    }

    #endregion
}



