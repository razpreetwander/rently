package com.rently.app;

import android.util.Log;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import java.io.IOException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import okhttp3.MediaType;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.RequestBody;
import okhttp3.Response;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "CloudApi")
public class ApiPlugin extends Plugin {
    private static final String TAG = "RentlyApi";
    private static final String WORKER = "https://rental-worker.xsupream.workers.dev";
    private static final String SB_URL = "https://tnprgflwkulpybfruepo.supabase.co";
    private static final String SB_KEY = "sb_publishable_MxBBgNI_H0yNIMJF2U2X5Q_tyccuhEn";
    private static final MediaType JSON_TYPE = MediaType.get("application/json; charset=utf-8");

    private final OkHttpClient http = new OkHttpClient();
    private final ExecutorService pool = Executors.newCachedThreadPool();

    @PluginMethod
    public void postWorker(PluginCall call) {
        String path = call.getString("path");
        JSObject bodyObj = call.getObject("body");
        if (path == null || bodyObj == null) {
            call.reject("path and body are required");
            return;
        }

        FirebaseUser user = FirebaseAuth.getInstance().getCurrentUser();
        if (user == null) {
            call.reject("Not logged in with Firebase");
            return;
        }

        user.getIdToken(false).addOnSuccessListener(result -> {
            String token = result.getToken();
            pool.execute(() -> {
                try {
                    Request req = new Request.Builder()
                        .url(WORKER + path)
                        .header("Authorization", "Bearer " + token)
                        .post(RequestBody.create(bodyObj.toString(), JSON_TYPE))
                        .build();
                    try (Response res = http.newCall(req).execute()) {
                        String respStr = res.body() != null ? res.body().string() : "{}";
                        if (!res.isSuccessful()) {
                            String errMsg = "HTTP " + res.code() + ": " + respStr;
                            Log.e(TAG, "postWorker " + path + " -> " + errMsg);
                            com.google.firebase.crashlytics.FirebaseCrashlytics.getInstance()
                                .recordException(new Exception("postWorker " + path + " " + errMsg));
                            call.reject(errMsg);
                            return;
                        }
                        JSObject out = new JSObject(respStr.isEmpty() ? "{}" : respStr);
                        call.resolve(out);
                    }
                } catch (Exception e) {
                    Log.e(TAG, "postWorker failed", e);
                    com.google.firebase.crashlytics.FirebaseCrashlytics.getInstance().recordException(e);
                    call.reject("Worker error: " + e.getMessage());
                }
            });
        }).addOnFailureListener(e -> call.reject("Token error: " + e.getMessage()));
    }

    @PluginMethod
    public void nearbyListings(PluginCall call) {
        double lat = call.getDouble("lat", 28.6139);
        double lng = call.getDouble("lng", 77.2090);
        double km = call.getDouble("km", 5.0);

        pool.execute(() -> {
            try {
                JSONObject body = new JSONObject()
                    .put("p_lat", lat)
                    .put("p_lng", lng)
                    .put("p_km", km);

                Request req = new Request.Builder()
                    .url(SB_URL + "/rest/v1/rpc/nearby_listings")
                    .header("apikey", SB_KEY)
                    .post(RequestBody.create(body.toString(), JSON_TYPE))
                    .build();

                try (Response res = http.newCall(req).execute()) {
                    String respStr = res.body() != null ? res.body().string() : "[]";
                    if (!res.isSuccessful()) {
                        call.reject(res.code() + ": " + respStr);
                        return;
                    }
                    JSONArray arr = new JSONArray(respStr);
                    JSObject out = new JSObject();
                    out.put("items", arr);
                        call.resolve(out);
                    }
                } catch (Exception e) {
                    Log.e(TAG, "nearbyListings failed", e);
                    call.reject("Supabase error: " + e.getMessage());
                }
            });
    }

    @PluginMethod
    public void uploadJpeg(PluginCall call) {
        String dataUrl = call.getString("dataUrl");
        if (dataUrl == null || dataUrl.isEmpty()) {
            call.reject("dataUrl is required");
            return;
        }

        FirebaseUser user = FirebaseAuth.getInstance().getCurrentUser();
        if (user == null) {
            call.reject("Not logged in with Firebase");
            return;
        }

        user.getIdToken(false).addOnSuccessListener(result -> {
            String token = result.getToken();
            pool.execute(() -> {
                try {
                    String b64 = dataUrl.contains(",") ? dataUrl.substring(dataUrl.indexOf(',') + 1) : dataUrl;
                    byte[] bytes = android.util.Base64.decode(b64, android.util.Base64.DEFAULT);
                    MediaType jpegType = MediaType.get("image/jpeg");

                    Request req = new Request.Builder()
                        .url(WORKER + "/upload")
                        .header("Authorization", "Bearer " + token)
                        .post(RequestBody.create(bytes, jpegType))
                        .build();

                    try (Response res = http.newCall(req).execute()) {
                        String respStr = res.body() != null ? res.body().string() : "{}";
                        if (!res.isSuccessful()) {
                            call.reject(res.code() + ": " + respStr);
                            return;
                        }
                        call.resolve(new JSObject(respStr));
                    }
                    } catch (Exception e) {
                        Log.e(TAG, "uploadJpeg failed", e);
                        com.google.firebase.crashlytics.FirebaseCrashlytics.getInstance().recordException(e);
                        call.reject("Upload error: " + e.getMessage());
                    }
                });
        }).addOnFailureListener(e -> call.reject("Token error: " + e.getMessage()));
    }

    @PluginMethod
    public void logError(PluginCall call) {
        String tag = call.getString("tag", "RentlyJS");
        String message = call.getString("message", "Unknown error");
        Log.e(tag, message);
        try {
            com.google.firebase.crashlytics.FirebaseCrashlytics.getInstance()
                .recordException(new Exception(tag + ": " + message));
        } catch (Exception ignored) {}
        call.resolve();
    }
}
