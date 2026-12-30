package com.velocoder.ide;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.OpenableColumns;
import android.view.View;
import android.view.Window;
import android.view.WindowInsetsController;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.webkit.WebViewAssetLoader;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;

public class MainActivity extends Activity {
    private static final int REQ_PICK_FILE = 1001;
    private static final String APP_URL = "https://appassets.androidplatform.net/assets/www/index.html";

    private WebView webView;
    private File projectsRoot;
    private File appDataRoot;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        projectsRoot = new File(getFilesDir(), "velocoder_projects");
        appDataRoot = new File(getFilesDir(), "velocoder_appdata");
        if (!projectsRoot.exists()) projectsRoot.mkdirs();
        if (!appDataRoot.exists()) appDataRoot.mkdirs();

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#1E1E1E"));
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setMediaPlaybackRequiresUserGesture(false);

        final WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String host = uri.getHost();
                if ("appassets.androidplatform.net".equals(host)) {
                    return false;
                }
                if ("http".equals(uri.getScheme()) || "https".equals(uri.getScheme())) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (Exception ignored) {
                    }
                    return true;
                }
                return false;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage consoleMessage) {
                return super.onConsoleMessage(consoleMessage);
            }
        });

        webView.addJavascriptInterface(new AndroidBridge(), "AndroidBridge");
        webView.loadUrl(APP_URL);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_PICK_FILE && resultCode == RESULT_OK && data != null && data.getData() != null) {
            Uri uri = data.getData();
            try {
                String name = queryDisplayName(uri);
                InputStream is = getContentResolver().openInputStream(uri);
                if (is != null) {
                    ByteArrayOutputStream bos = new ByteArrayOutputStream();
                    byte[] buf = new byte[4096];
                    int read;
                    while ((read = is.read(buf)) != -1) {
                        bos.write(buf, 0, read);
                        if (bos.size() > 2 * 1024 * 1024) break; // 2MB cap
                    }
                    is.close();
                    String content = bos.toString(StandardCharsets.UTF_8.name());
                    String js = "if (window.__velocoderOnFilePicked) window.__velocoderOnFilePicked("
                            + JSONObject.quote(name) + ", " + JSONObject.quote(content) + ");";
                    runOnUiThread(() -> webView.evaluateJavascript(js, null));
                }
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(this, "Import failed: " + e.getMessage(), Toast.LENGTH_SHORT).show());
            }
        }
    }

    private String queryDisplayName(Uri uri) {
        String result = "imported.txt";
        Cursor cursor = getContentResolver().query(uri, null, null, null, null);
        if (cursor != null) {
            try {
                if (cursor.moveToFirst()) {
                    int idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                    if (idx >= 0) result = cursor.getString(idx);
                }
            } finally {
                cursor.close();
            }
        }
        return result;
    }

    private File safeResolve(File root, String rel) throws Exception {
        File target = new File(root, rel == null ? "" : rel).getCanonicalFile();
        String rootPath = root.getCanonicalPath();
        String targetPath = target.getPath();
        if (!targetPath.equals(rootPath) && !targetPath.startsWith(rootPath + File.separator)) {
            throw new SecurityException("Path escapes workspace");
        }
        return target;
    }

    public class AndroidBridge {
        @JavascriptInterface
        public boolean isNativeApp() {
            return true;
        }

        @JavascriptInterface
        public String getDeviceInfo() {
            try {
                JSONObject obj = new JSONObject();
                obj.put("platform", "android-apk");
                obj.put("model", Build.MANUFACTURER + " " + Build.MODEL);
                obj.put("androidVersion", Build.VERSION.RELEASE);
                obj.put("sdk", Build.VERSION.SDK_INT);
                return obj.toString();
            } catch (Exception e) {
                return "{\"platform\":\"android-apk\"}";
            }
        }

        @JavascriptInterface
        public String getProjectsDir() {
            return projectsRoot.getAbsolutePath();
        }

        @JavascriptInterface
        public boolean saveWorkspaceFile(String projectId, String relPath, String content) {
            try {
                String safeProj = projectId.replaceAll("[^a-zA-Z0-9._-]", "_");
                File projDir = safeResolve(projectsRoot, safeProj);
                File target = safeResolve(projDir, relPath);
                File parent = target.getParentFile();
                if (parent != null && !parent.exists()) parent.mkdirs();
                try (FileOutputStream fos = new FileOutputStream(target)) {
                    fos.write((content == null ? "" : content).getBytes(StandardCharsets.UTF_8));
                }
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean deleteWorkspaceFile(String projectId, String relPath) {
            try {
                String safeProj = projectId.replaceAll("[^a-zA-Z0-9._-]", "_");
                File projDir = safeResolve(projectsRoot, safeProj);
                File target = safeResolve(projDir, relPath);
                return target.exists() && target.delete();
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean writeAppData(String key, String json) {
            try {
                String safeKey = key.replaceAll("[^a-zA-Z0-9._-]", "_");
                File f = safeResolve(appDataRoot, safeKey + ".json");
                try (FileOutputStream fos = new FileOutputStream(f)) {
                    fos.write((json == null ? "" : json).getBytes(StandardCharsets.UTF_8));
                }
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public String readAppData(String key) {
            try {
                String safeKey = key.replaceAll("[^a-zA-Z0-9._-]", "_");
                File f = safeResolve(appDataRoot, safeKey + ".json");
                if (!f.exists()) return "";
                try (FileInputStream fis = new FileInputStream(f);
                     ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
                    byte[] buf = new byte[4096];
                    int n;
                    while ((n = fis.read(buf)) != -1) bos.write(buf, 0, n);
                    return bos.toString(StandardCharsets.UTF_8.name());
                }
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public String execShell(String command, String cwd) {
            JSONObject res = new JSONObject();
            try {
                File workDir = safeResolve(projectsRoot, cwd);
                if (!workDir.exists()) workDir = projectsRoot;

                ProcessBuilder pb = new ProcessBuilder("/system/bin/sh", "-c", command);
                pb.directory(workDir);
                pb.redirectErrorStream(false);
                Process process = pb.start();

                StringBuilder stdout = new StringBuilder();
                StringBuilder stderr = new StringBuilder();
                Thread tOut = new Thread(() -> readStream(process.getInputStream(), stdout));
                Thread tErr = new Thread(() -> readStream(process.getErrorStream(), stderr));
                tOut.start();
                tErr.start();

                boolean finished = process.waitFor(10, TimeUnit.SECONDS);
                if (!finished) {
                    process.destroyForcibly();
                    stderr.append("\n[Command timed out after 10s]");
                }
                tOut.join(1000);
                tErr.join(1000);

                res.put("stdout", stdout.toString());
                res.put("stderr", stderr.toString());
                res.put("exitCode", finished ? process.exitValue() : -1);
                res.put("cwd", cwd == null ? "" : cwd);
            } catch (Exception e) {
                try {
                    res.put("stdout", "");
                    res.put("stderr", e.getMessage() == null ? "Execution error" : e.getMessage());
                    res.put("exitCode", 1);
                    res.put("cwd", cwd == null ? "" : cwd);
                } catch (Exception ignored) {
                }
            }
            return res.toString();
        }

        private void readStream(InputStream is, StringBuilder out) {
            try (BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                String line;
                int lines = 0;
                while ((line = br.readLine()) != null && lines < 400) {
                    out.append(line).append('\n');
                    lines++;
                }
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void haptic(String kind) {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null || !v.hasVibrator()) return;
                long ms = "medium".equals(kind) ? 22 : "success".equals(kind) ? 16 : 10;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    v.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    v.vibrate(ms);
                }
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void setStatusBarColor(String hex, boolean isDark) {
            runOnUiThread(() -> {
                try {
                    Window w = getWindow();
                    int color = Color.parseColor(hex);
                    w.setStatusBarColor(color);
                    w.setNavigationBarColor(color);
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                        WindowInsetsController ctrl = w.getInsetsController();
                        if (ctrl != null) {
                            int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                                    | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                            ctrl.setSystemBarsAppearance(isDark ? 0 : mask, mask);
                        }
                    } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        int flags = w.getDecorView().getSystemUiVisibility();
                        if (isDark) {
                            flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                        } else {
                            flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                        }
                        w.getDecorView().setSystemUiVisibility(flags);
                    }
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public void shareText(String title, String text) {
            runOnUiThread(() -> {
                try {
                    Intent sendIntent = new Intent(Intent.ACTION_SEND);
                    sendIntent.setType("text/plain");
                    sendIntent.putExtra(Intent.EXTRA_SUBJECT, title);
                    sendIntent.putExtra(Intent.EXTRA_TEXT, text);
                    startActivity(Intent.createChooser(sendIntent, title));
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public void copyToClipboard(String text) {
            runOnUiThread(() -> {
                try {
                    ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    if (cm != null) {
                        cm.setPrimaryClip(ClipData.newPlainText("VeloCode", text));
                    }
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public void showToast(String message) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, message, Toast.LENGTH_SHORT).show());
        }

        @JavascriptInterface
        public void openFilePicker() {
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("*/*");
                    startActivityForResult(intent, REQ_PICK_FILE);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "No file picker available", Toast.LENGTH_SHORT).show();
                }
            });
        }
    }
}
