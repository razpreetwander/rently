package com.rently.app;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "ImageCompress")
public class ImageCompressPlugin extends Plugin {
    private final ExecutorService pool = Executors.newCachedThreadPool();

    @PluginMethod
    public void compressBase64(PluginCall call) {
        String dataUrl = call.getString("dataUrl");
        int maxBytes = call.getInt("maxBytes", 85 * 1024); // target 50-100 KB
        if (dataUrl == null || dataUrl.isEmpty()) {
            call.reject("dataUrl is required");
            return;
        }

        pool.execute(() -> {
            try {
                String base64 = dataUrl.contains(",") ? dataUrl.substring(dataUrl.indexOf(',') + 1) : dataUrl;
                byte[] raw = Base64.decode(base64, Base64.DEFAULT);

                BitmapFactory.Options bounds = new BitmapFactory.Options();
                bounds.inJustDecodeBounds = true;
                BitmapFactory.decodeByteArray(raw, 0, raw.length, bounds);

                int maxDim = 1080;
                int sampleSize = 1;
                while ((bounds.outWidth / sampleSize) > maxDim * 2 || (bounds.outHeight / sampleSize) > maxDim * 2) {
                    sampleSize *= 2;
                }

                BitmapFactory.Options opts = new BitmapFactory.Options();
                opts.inSampleSize = sampleSize;
                Bitmap bmp = BitmapFactory.decodeByteArray(raw, 0, raw.length, opts);
                if (bmp == null) {
                    call.reject("Failed to decode bitmap");
                    return;
                }

                // Scale down precisely to max 1080px on longest side so quality stays high at 50-100 KB
                int w = bmp.getWidth();
                int h = bmp.getHeight();
                if (w > maxDim || h > maxDim) {
                    float ratio = Math.min((float) maxDim / w, (float) maxDim / h);
                    int nw = Math.max(1, Math.round(w * ratio));
                    int nh = Math.max(1, Math.round(h * ratio));
                    Bitmap scaled = Bitmap.createScaledBitmap(bmp, nw, nh, true);
                    if (scaled != bmp) {
                        bmp.recycle();
                        bmp = scaled;
                    }
                }

                ByteArrayOutputStream out = new ByteArrayOutputStream();
                int quality = 80;
                bmp.compress(Bitmap.CompressFormat.JPEG, quality, out);
                while (out.size() > maxBytes && quality > 40) {
                    out.reset();
                    quality -= 8;
                    bmp.compress(Bitmap.CompressFormat.JPEG, quality, out);
                }

                // If still > 100 KB, scale slightly smaller (800px) rather than destroying JPEG quality
                if (out.size() > 100 * 1024) {
                    float ratio = Math.min(800f / bmp.getWidth(), 800f / bmp.getHeight());
                    if (ratio < 1f) {
                        Bitmap smaller = Bitmap.createScaledBitmap(
                            bmp,
                            Math.max(1, Math.round(bmp.getWidth() * ratio)),
                            Math.max(1, Math.round(bmp.getHeight() * ratio)),
                            true
                        );
                        bmp.recycle();
                        bmp = smaller;
                        out.reset();
                        bmp.compress(Bitmap.CompressFormat.JPEG, 68, out);
                    }
                }
                bmp.recycle();

                String encoded = "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
                JSObject ret = new JSObject();
                ret.put("dataUrl", encoded);
                ret.put("bytes", out.size());
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Compression error: " + e.getMessage());
            }
        });
    }
}
