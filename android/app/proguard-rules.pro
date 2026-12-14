# ============================================================================
# ProGuard / R8 Rules for Steem Keychain Mobile
# ============================================================================
# These rules ensure the app works correctly when R8 obfuscation is enabled.
# R8 will rename classes/methods/fields to short random names, remove unused
# code, and optimize the bytecode — making reverse engineering much harder.
# ============================================================================

# ---- React Native Core ----
-keep,allowobfuscation @interface com.facebook.proguard.annotations.DoNotStrip
-keep,allowobfuscation @interface com.facebook.proguard.annotations.KeepGettersAndSetters
-keep @com.facebook.proguard.annotations.DoNotStrip class *
-keepclassmembers class * {
    @com.facebook.proguard.annotations.DoNotStrip *;
}
-keepclassmembers @com.facebook.proguard.annotations.KeepGettersAndSetters class * {
    void set*(***);
    *** get*();
}

-keep class * extends com.facebook.react.bridge.JavaScriptModule { *; }
-keep class * extends com.facebook.react.bridge.NativeModule { *; }
-keepclassmembers class * extends com.facebook.react.bridge.NativeModule {
    @com.facebook.react.bridge.ReactMethod *;
}
-keepclassmembers,includedescriptorclasses class * { native <methods>; }
-keepclassmembers class *  { @com.facebook.react.uimanager.annotations.ReactProp <methods>; }
-keepclassmembers class *  { @com.facebook.react.uimanager.annotations.ReactPropGroup <methods>; }

-dontwarn com.facebook.react.**

# ---- Hermes Engine ----
-keep class com.facebook.hermes.unicode.** { *; }
-keep class com.facebook.jni.** { *; }

# ---- React Native Reanimated ----
-keep class com.swmansion.reanimated.** { *; }
-keep class com.facebook.react.turbomodule.** { *; }

# ---- OkHttp (used by React Native networking) ----
-keepattributes Signature
-keepattributes *Annotation*
-keep class okhttp3.** { *; }
-keep interface okhttp3.** { *; }
-dontwarn okhttp3.**
-dontwarn okio.**

# ---- Expo Modules ----
-keep class expo.modules.** { *; }
-keep class com.facebook.react.bridge.** { *; }

# ---- Crypto / Security (for keychain functionality) ----
-keep class javax.crypto.** { *; }
-keep class java.security.** { *; }

# ---- Keep source file names for crash reports (optional but recommended) ----
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# ---- Remove logging in release builds ----
-assumenosideeffects class android.util.Log {
    public static boolean isLoggable(java.lang.String, int);
    public static int v(...);
    public static int i(...);
    public static int w(...);
    public static int d(...);
}

# ---- Additional obfuscation settings ----
# Repackage all obfuscated classes into a single package for extra obfuscation
-repackageclasses ''
-allowaccessmodification
-optimizations !code/simplification/arithmetic,!field/*,!class/merging/*

# Add any project specific keep options here:

# Steem crypto libs — do NOT obfuscate
-keep class org.bitcoinj.** { *; }
-keep class org.spongycastle.** { *; }
