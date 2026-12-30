# Keep JavaScript interface bridge methods
-keepclassmembers class com.velocoder.ide.MainActivity$AndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
