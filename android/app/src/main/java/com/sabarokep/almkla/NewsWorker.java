package com.sabarokep.almkla;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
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
    private static final String CHANNEL_ID = "news_channel";
    private static final String PREFS = "news_prefs";
    private static final String LAST_ID = "last_news_id";
    private static final boolean FIRST_RUN = true;

    public NewsWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context ctx = getApplicationContext();
        try {
            URL url = new URL(SUPABASE_URL + "/rest/v1/news?select=id,title,body&order=created_at.desc&limit=1");
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setRequestProperty("apikey", SUPABASE_KEY);
            conn.setRequestProperty("Authorization", "Bearer " + SUPABASE_KEY);
            conn.setRequestProperty("Accept", "application/json");
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(15000);
            int code = conn.getResponseCode();
            if (code != 200) return Result.retry();
            BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream()));
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = br.readLine()) != null) sb.append(line);
            br.close();
            conn.disconnect();
            JSONArray arr = new JSONArray(sb.toString());
            if (arr.length() == 0) return Result.success();
            JSONObject n = arr.getJSONObject(0);
            String id = n.optString("id");
            String title = n.optString("title", "خبر جديد");
            String body = n.optString("body", "");
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String last = prefs.getString(LAST_ID, null);
            boolean first = (last == null);
            if (!first && !id.equals(last)) {
                showNotification(ctx, title, body);
            }
            prefs.edit().putString(LAST_ID, id).apply();
            return Result.success();
        } catch (Exception e) {
            return Result.retry();
        }
    }

    private void showNotification(Context ctx, String title, String body) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "الأخبار", NotificationManager.IMPORTANCE_DEFAULT);
            nm.createNotificationChannel(ch);
        }
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle(title)
                .setContentText(body)
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT);
        nm.notify((int) System.currentTimeMillis(), b.build());
    }
}
