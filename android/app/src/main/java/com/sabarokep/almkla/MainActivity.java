package com.sabarokep.almkla;

import android.Manifest;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.Button;
import android.widget.FrameLayout;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;

import java.util.concurrent.TimeUnit;

public class MainActivity extends AppCompatActivity {
    private static final String SITE_URL = "https://sabarokep-boop.github.io/Almkla.cr7/";
    private static final String PREFS = "app_prefs";

    private SharedPreferences prefs;
    private Button toggleBtn;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);

        FrameLayout root = new FrameLayout(this);

        WebView webView = new WebView(this);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        webView.setWebViewClient(new WebViewClient());
        webView.loadUrl(SITE_URL);
        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        toggleBtn = new Button(this);
        toggleBtn.setText(label());
        toggleBtn.setOnClickListener(v -> toggleNotifications());
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT);
        lp.gravity = Gravity.TOP | Gravity.END;
        lp.topMargin = 12;
        lp.rightMargin = 12;
        root.addView(toggleBtn, lp);

        setContentView(root);

        PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(NewsWorker.class, 15, TimeUnit.MINUTES).build();
        WorkManager.getInstance(this).enqueueUniquePeriodicWork("news_check", ExistingPeriodicWorkPolicy.KEEP, req);
        enqueueCheck();

        // Ask to enable notifications on first launch
        if (!prefs.contains("notif_asked")) {
            prefs.edit().putBoolean("notif_asked", true).apply();
            new android.app.AlertDialog.Builder(this)
                    .setTitle("إشعارات المدرسة")
                    .setMessage("هل تريد تفعيل إشعارات الأخبار والاختبارات؟")
                    .setPositiveButton("نعم", (d, w) -> {
                        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                            ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1001);
                        } else {
                            prefs.edit().putBoolean("notif_enabled", true).apply();
                            toggleBtn.setText(label());
                            enqueueCheck();
                        }
                    })
                    .setNegativeButton("لا", (d, w) -> prefs.edit().putBoolean("notif_enabled", false).apply())
                    .show();
        }
        if (!prefs.contains("notif_enabled")) {
            boolean canNotify = (Build.VERSION.SDK_INT < 33) ||
                    (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED);
            if (canNotify) prefs.edit().putBoolean("notif_enabled", true).apply();
        }
        if (Build.VERSION.SDK_INT >= 33) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1001);
            }
        }
    }

    private void enqueueCheck() {
        if (!prefs.getBoolean("notif_enabled", false)) return;
        androidx.work.OneTimeWorkRequest once = new androidx.work.OneTimeWorkRequest.Builder(NewsWorker.class).build();
        WorkManager.getInstance(this).enqueue(once);
    }

    private String label() {
        return prefs.getBoolean("notif_enabled", false) ? "🔔 إشعارات: مفعلة" : "🔕 إشعارات: معطلة";
    }

    private void toggleNotifications() {
        boolean now = !prefs.getBoolean("notif_enabled", false);
        if (now && Build.VERSION.SDK_INT >= 33) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1001);
                // enable only if permission granted (handled in callback)
                return;
            }
        }
        prefs.edit().putBoolean("notif_enabled", now).apply();
        toggleBtn.setText(label());
        if (now) enqueueCheck();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == 1001) {
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            prefs.edit().putBoolean("notif_enabled", granted).apply();
            toggleBtn.setText(label());
            if (granted) enqueueCheck();
        }
    }
}
