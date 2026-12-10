package com.sabarokep.almkla;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Checks version.json on the site and installs a newer APK when one exists. */
public final class UpdateChecker {

    private static final String VERSION_URL =
            "https://sabarokep-boop.github.io/Almkla.cr7/android/version.json";

    private UpdateChecker() {
    }

    public static void check(final Activity act) {
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    JSONObject o = new JSONObject(fetch(VERSION_URL));
                    final int remote = o.getInt("versionCode");
                    final String url = o.getString("apk");
                    if (remote <= currentCode(act)) return;

                    File dir = new File(act.getExternalFilesDir(null), "update");
                    if (!dir.exists() && !dir.mkdirs()) return;
                    File apk = new File(dir, "Almkla-" + remote + ".apk");
                    if (!apk.exists() || apk.length() < 1000000) download(url, apk);
                    clean(dir, apk);

                    new Handler(Looper.getMainLooper()).post(new Runnable() {
                        @Override
                        public void run() {
                            Toast.makeText(act, "جارٍ تثبيت التحديث…", Toast.LENGTH_SHORT).show();
                            install(act, apk);
                        }
                    });
                } catch (Exception ignored) {
                    // No update, or no network: keep the app working.
                }
            }
        }).start();
    }

    private static int currentCode(Activity act) throws Exception {
        PackageInfo pi = act.getPackageManager().getPackageInfo(act.getPackageName(), 0);
        return Build.VERSION.SDK_INT >= 28 ? (int) pi.getLongVersionCode() : pi.versionCode;
    }

    private static void install(Activity act, File apk) {
        if (Build.VERSION.SDK_INT >= 26
                && !act.getPackageManager().canRequestPackageInstalls()) {
            Toast.makeText(act, "اسمح بتثبيت التحديث، ثم افتح التطبيق مرة أخرى",
                    Toast.LENGTH_LONG).show();
            try {
                Intent s = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + act.getPackageName()));
                act.startActivity(s);
            } catch (Exception ignored) {
            }
            return;
        }
        try {
            Uri uri = FileProvider.getUriForFile(act,
                    act.getPackageName() + ".fileprovider", apk);
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            act.startActivity(i);
        } catch (Exception ignored) {
        }
    }

    private static void clean(File dir, File keep) {
        File[] all = dir.listFiles();
        if (all == null) return;
        for (File f : all) {
            if (!f.equals(keep)) f.delete();
        }
    }

    private static String fetch(String address) throws Exception {
        HttpURLConnection c = open(address);
        try {
            InputStream in = c.getInputStream();
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            copy(in, out);
            return out.toString("UTF-8");
        } finally {
            c.disconnect();
        }
    }

    private static void download(String address, File target) throws Exception {
        File tmp = new File(target.getParentFile(), target.getName() + ".part");
        HttpURLConnection c = open(address);
        try {
            FileOutputStream out = new FileOutputStream(tmp);
            try {
                copy(c.getInputStream(), out);
            } finally {
                out.close();
            }
        } finally {
            c.disconnect();
        }
        if (tmp.length() < 1000000) {
            tmp.delete();
            throw new Exception("bad download");
        }
        if (target.exists()) target.delete();
        if (!tmp.renameTo(target)) throw new Exception("rename failed");
    }

    private static HttpURLConnection open(String address) throws Exception {
        String sep = address.contains("?") ? "&" : "?";
        URL u = new URL(address + sep + "t=" + System.currentTimeMillis());
        HttpURLConnection c = (HttpURLConnection) u.openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setInstanceFollowRedirects(true);
        c.setRequestProperty("Cache-Control", "no-cache");
        c.connect();
        int code = c.getResponseCode();
        if (code != 200) {
            c.disconnect();
            throw new Exception("HTTP " + code);
        }
        return c;
    }

    private static void copy(InputStream in, java.io.OutputStream out) throws Exception {
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        in.close();
    }
}
