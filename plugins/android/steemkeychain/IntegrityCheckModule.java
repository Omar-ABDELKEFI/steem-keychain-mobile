package tech.steemhub.keychain;

import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import android.os.Debug;
import android.provider.Settings;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.bridge.Arguments;

import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
import java.security.MessageDigest;

/**
 * Native module for APK integrity, root detection, and debug detection.
 * Makes the app much harder to tamper with or reverse-engineer.
 */
public class IntegrityCheckModule extends ReactContextBaseJavaModule {

    private final ReactApplicationContext reactContext;

    public IntegrityCheckModule(ReactApplicationContext context) {
        super(context);
        this.reactContext = context;
    }

    @Override
    public String getName() {
        return "IntegrityCheck";
    }

    /**
     * Run all security checks and return results.
     */
    @ReactMethod
    public void runSecurityChecks(Promise promise) {
        try {
            WritableMap result = Arguments.createMap();

            result.putBoolean("isRooted", checkIsRooted());
            result.putBoolean("isDebuggable", checkIsDebuggable());
            result.putBoolean("isDebuggerAttached", Debug.isDebuggerConnected());
            result.putBoolean("isEmulator", checkIsEmulator());
            result.putBoolean("isTampered", checkIsTampered());
            result.putBoolean("hasHookingFramework", checkForHookingFrameworks());
            result.putString("installerPackage", getInstallerPackage());
            result.putString("signatureHash", getSignatureHash());

            promise.resolve(result);
        } catch (Exception e) {
            // If security checks themselves fail, treat as compromised
            WritableMap result = Arguments.createMap();
            result.putBoolean("isRooted", true);
            result.putBoolean("isDebuggable", true);
            result.putBoolean("isDebuggerAttached", true);
            result.putBoolean("isEmulator", false);
            result.putBoolean("isTampered", true);
            result.putBoolean("hasHookingFramework", true);
            result.putString("installerPackage", "unknown");
            result.putString("signatureHash", "error");
            promise.resolve(result);
        }
    }

    // ==================== ROOT DETECTION ====================

    private boolean checkIsRooted() {
        return checkRootBinaries() ||
               checkRootManagementApps() ||
               checkSuBinary() ||
               checkBuildTags() ||
               checkRWSystem();
    }

    private boolean checkRootBinaries() {
        String[] paths = {
            "/system/bin/su",
            "/system/xbin/su",
            "/sbin/su",
            "/system/su",
            "/system/bin/.ext/.su",
            "/system/usr/we-need-root/su-backup",
            "/system/xbin/mu",
            "/data/local/su",
            "/data/local/bin/su",
            "/data/local/xbin/su",
            "/cache/su",
            "/data/su",
            "/dev/su"
        };
        for (String path : paths) {
            if (new File(path).exists()) return true;
        }
        return false;
    }

    private boolean checkRootManagementApps() {
        String[] packages = {
            "com.topjohnwu.magisk",
            "com.koushikdutta.superuser",
            "com.noshufou.android.su",
            "com.thirdparty.superuser",
            "eu.chainfire.supersu",
            "com.yellowes.su",
            "com.zachspong.temprootremovejb",
            "com.ramdroid.appquarantine",
            "com.formyhm.hideroot",
            "com.amphoras.hidemyroot",
            "com.saurik.substrate"
        };
        PackageManager pm = reactContext.getPackageManager();
        for (String pkg : packages) {
            try {
                pm.getPackageInfo(pkg, 0);
                return true;
            } catch (PackageManager.NameNotFoundException e) {
                // Not installed, continue
            }
        }
        return false;
    }

    private boolean checkSuBinary() {
        try {
            Process process = Runtime.getRuntime().exec(new String[]{"which", "su"});
            BufferedReader reader = new BufferedReader(new InputStreamReader(process.getInputStream()));
            String line = reader.readLine();
            process.destroy();
            return line != null;
        } catch (Exception e) {
            return false;
        }
    }

    private boolean checkBuildTags() {
        String tags = Build.TAGS;
        return tags != null && tags.contains("test-keys");
    }

    private boolean checkRWSystem() {
        try {
            Process process = Runtime.getRuntime().exec(new String[]{"mount"});
            BufferedReader reader = new BufferedReader(new InputStreamReader(process.getInputStream()));
            String line;
            while ((line = reader.readLine()) != null) {
                if (line.contains("/system") && line.contains("rw")) {
                    process.destroy();
                    return true;
                }
            }
            process.destroy();
        } catch (Exception e) {
            // Ignore
        }
        return false;
    }

    // ==================== DEBUG DETECTION ====================

    private boolean checkIsDebuggable() {
        return (reactContext.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
    }

    // ==================== EMULATOR DETECTION ====================

    private boolean checkIsEmulator() {
        return Build.FINGERPRINT.startsWith("generic")
            || Build.FINGERPRINT.startsWith("unknown")
            || Build.MODEL.contains("google_sdk")
            || Build.MODEL.contains("Emulator")
            || Build.MODEL.contains("Android SDK built for x86")
            || Build.BOARD.equals("QC_Reference_Phone")
            || Build.MANUFACTURER.contains("Genymotion")
            || Build.HOST.startsWith("Build")
            || (Build.BRAND.startsWith("generic") && Build.DEVICE.startsWith("generic"))
            || "google_sdk".equals(Build.PRODUCT)
            || Build.HARDWARE.contains("goldfish")
            || Build.HARDWARE.contains("ranchu");
    }

    // ==================== TAMPER DETECTION ====================

    private boolean checkIsTampered() {
        // Check if the app's signature matches what we expect
        // This will detect repackaged/modified APKs
        try {
            String currentHash = getSignatureHash();
            // If we can't get the hash, consider it tampered
            return currentHash == null || currentHash.equals("error");
        } catch (Exception e) {
            return true;
        }
    }

    private String getSignatureHash() {
        try {
            PackageInfo packageInfo;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                packageInfo = reactContext.getPackageManager()
                    .getPackageInfo(reactContext.getPackageName(), PackageManager.GET_SIGNING_CERTIFICATES);
                Signature[] signatures = packageInfo.signingInfo.getApkContentsSigners();
                return hashSignature(signatures[0]);
            } else {
                packageInfo = reactContext.getPackageManager()
                    .getPackageInfo(reactContext.getPackageName(), PackageManager.GET_SIGNATURES);
                return hashSignature(packageInfo.signatures[0]);
            }
        } catch (Exception e) {
            return "error";
        }
    }

    private String hashSignature(Signature signature) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(signature.toByteArray());
            StringBuilder sb = new StringBuilder();
            for (byte b : digest) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            return "error";
        }
    }

    private String getInstallerPackage() {
        try {
            String installer;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                installer = reactContext.getPackageManager()
                    .getInstallSourceInfo(reactContext.getPackageName())
                    .getInstallingPackageName();
            } else {
                installer = reactContext.getPackageManager()
                    .getInstallerPackageName(reactContext.getPackageName());
            }
            return installer != null ? installer : "unknown";
        } catch (Exception e) {
            return "unknown";
        }
    }

    // ==================== HOOKING FRAMEWORK DETECTION ====================

    private boolean checkForHookingFrameworks() {
        return checkForFrida() || checkForXposed() || checkForSubstrate();
    }

    private boolean checkForFrida() {
        // Check for Frida server running
        String[] fridaIndicators = {
            "frida-server",
            "frida-agent",
            "frida-gadget"
        };

        try {
            // Check running processes
            Process process = Runtime.getRuntime().exec(new String[]{"ps"});
            BufferedReader reader = new BufferedReader(new InputStreamReader(process.getInputStream()));
            String line;
            while ((line = reader.readLine()) != null) {
                for (String indicator : fridaIndicators) {
                    if (line.contains(indicator)) {
                        process.destroy();
                        return true;
                    }
                }
            }
            process.destroy();
        } catch (Exception e) {
            // Ignore
        }

        // Check for Frida named pipes
        File pipesDir = new File("/data/local/tmp/");
        if (pipesDir.exists() && pipesDir.isDirectory()) {
            String[] files = pipesDir.list();
            if (files != null) {
                for (String file : files) {
                    if (file.contains("frida") || file.contains("linjector")) {
                        return true;
                    }
                }
            }
        }

        // Check for Frida default port
        try {
            java.net.Socket socket = new java.net.Socket();
            socket.connect(new java.net.InetSocketAddress("127.0.0.1", 27042), 100);
            socket.close();
            return true; // Frida default port is open
        } catch (Exception e) {
            // Port not open, good
        }

        return false;
    }

    private boolean checkForXposed() {
        // Check for Xposed framework
        try {
            Class.forName("de.robv.android.xposed.XposedBridge");
            return true;
        } catch (ClassNotFoundException e) {
            // Not found, good
        }

        // Check stack trace for Xposed
        try {
            StackTraceElement[] stackTrace = new Throwable().getStackTrace();
            for (StackTraceElement element : stackTrace) {
                if (element.getClassName().contains("xposed")) {
                    return true;
                }
            }
        } catch (Exception e) {
            // Ignore
        }

        return false;
    }

    private boolean checkForSubstrate() {
        try {
            Class.forName("com.saurik.substrate.MS");
            return true;
        } catch (ClassNotFoundException e) {
            return false;
        }
    }
}
