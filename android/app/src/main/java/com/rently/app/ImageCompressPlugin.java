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

@CapacitorPlugin(name = "ImageCompress")
public class ImageCompressPlugin extends Plugin {

    @PluginMethod
    public void compressBase64(PluginCall call) {
        String dataUrl = call.getString("dataUrl");
        int maxBytes = call.getInt("maxBytes", 100 * 1024); // default 100 KB
        if (dataUrl == null || dataUrl.isEmpty()) {
            call.reject("dataUrl is required");
            return;
        }

        try {
            String base64 = dataUrl.contains(",") ? dataUrl.substring(dataUrl.indexOf(',') + 1) : dataUrl;
            byte[] raw = Base64.decode(base64, Base64.DEFAULT);

            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(raw, 0, raw.length, bounds);

            int sampleSize = 1;
            int maxDim = 1280;
            while ((bounds.outWidth / sampleSize) > maxDim || (bounds.outHeight / sampleSize) > maxDim) {
                sampleSize *= 2;
            }

            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = sampleSize;
            Bitmap bmp = BitmapFactory.decodeByteArray(raw, 0, raw.length, opts);
            if (bmp == null) {
                call.reject("Failed to decode bitmap");
                return;
            }

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            int quality = 85;
            bmp.compress(Bitmap.CompressFormat.JPEG, quality, out);
            while (out.size() > maxBytes && quality > 25) {
                out.reset();
                quality -= 10;
                bmp.compress(Bitmap.CompressFormat.JPEG, quality, out);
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
    }
}
