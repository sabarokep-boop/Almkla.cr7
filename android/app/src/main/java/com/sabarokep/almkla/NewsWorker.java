package com.sabarokep.almkla;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;

import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;

public class NewsWorker extends Worker {
    private static final String SUPABASE_URL = "https://mmzfyatemnehbanaxagc.supabase.co";
    private static final String SUPABASE_KEY = "sb_publishable_huokCRMIs9Qa3yGu9rj1-g_FXYy0GHj";
    private static final String CHANNEL_ID = "school_channel";
    private static final String PREFS = "app_prefs";

    public NewsWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context ctx = getApplicationContext();
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (!prefs.getBoolean("notif_enabled", false)) {
            return Result.success();
        }
        try {
            // News
            JSONArray news = fetch("/rest/v1/news?select=id,title,body&order=id.desc&limit=1");
            if (news.length() > 0) {
                JSONObject n = news.getJSONObject(0);
                String id = String.valueOf(n.opt("id"));
                String last = prefs.getString("last_news_id", null);
                if (last != null && !id.equals(last)) {
                    showNotification(ctx, "خبر جديد", n.optString("title", "خبر"), n.optString("body", ""));
                }
                prefs.edit().putString("last_news_id", id).apply();
            }

            // Exams
            JSONArray exams = fetch("/rest/v1/exams?select=id,subject,grade,track,exam_date,date_label&order=id.desc&limit=1");
            if (exams.length() > 0) {
                JSONObject e = exams.getJSONObject(0);
                String id = String.valueOf(e.opt("id"));
                String last = prefs.getString("last_exam_id", null);
                if (last != null && !id.equals(last)) {
                    String subject = e.optString("subject", "اختبار");
                    String when = e.optString("date_label", e.optString("exam_date", ""));
                    showNotification(ctx, "تقويم اختبارات جديد", subject, when);
                }
                prefs.edit().putString("last_exam_id", id).apply();
            }

            return Result.success();
        } catch (Exception ex) {
            return Result.retry();
        }
    }

    private JSONArray fetch(String path) throws Exception {
        URL url = new URL(SUPABASE_URL + path);
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setRequestMethod("GET");
        conn.setRequestProperty("apikey", SUPABASE_KEY);
        conn.setRequestProperty("Authorization", "Bearer " + SUPABASE_KEY);
        conn.setRequestProperty("Accept", "application/json");
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(15000);
        int code = conn.getResponseCode();
        if (code != 200) throw new RuntimeException("HTTP " + code);
        BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream()));
        StringBuilder sb = new StringBuilder();
        String line;
        while ((line = br.readLine()) != null) sb.append(line);
        br.close();
        conn.disconnect();
        return new JSONArray(sb.toString());
    }

    private void showNotification(Context ctx, String title, String subject, String body) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "المدرسة", NotificationManager.IMPORTANCE_DEFAULT);
            nm.createNotificationChannel(ch);
        }
        android.content.Intent open = new android.content.Intent(ctx, MainActivity.class);
        open.setFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK | android.content.Intent.FLAG_ACTIVITY_CLEAR_TOP);
        android.app.PendingIntent pi = android.app.PendingIntent.getActivity(ctx, (int) System.currentTimeMillis(), open, android.app.PendingIntent.FLAG_UPDATE_CURRENT | android.app.PendingIntent.FLAG_IMMUTABLE);
        Bitmap logo = BitmapFactory.decodeResource(ctx.getResources(), R.mipmap.ic_launcher);
        String text = subject + (body.isEmpty() ? "" : " — " + body);
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_school)
                .setLargeIcon(logo)
                .setColor(0xFF1E40AF)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new NotificationCompat.BigPictureStyle()
                        .bigPicture(logo)
                        .bigLargeIcon((Bitmap) null)
                        .setBigContentTitle(title)
                        .setSummaryText(text))
                .setAutoCancel(true)
                .setContentIntent(pi)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT);
        nm.notify((int) System.currentTimeMillis(), b.build());
    }
}
