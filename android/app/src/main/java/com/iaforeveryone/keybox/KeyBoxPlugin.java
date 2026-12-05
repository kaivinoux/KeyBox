package com.iaforeveryone.keybox;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipDescription;
import android.content.ClipboardManager;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.PersistableBundle;
import android.provider.OpenableColumns;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Comparator;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONException;

@CapacitorPlugin(name = "KeyBoxNative")
public class KeyBoxPlugin extends Plugin {
    private static final String SETTINGS_FILE = "keybox_settings.json";
    private static final String BACKUPS_DIR = "backups";
    private static final int MAX_BACKUPS_PER_VAULT = 5;
    private static final int MAX_VAULT_BYTES = 64 * 1024 * 1024;

    @Override
    protected void handleOnResume() {
        notifyListeners("appResumed", new JSObject());
    }

    @Override
    protected void handleOnPause() {
        notifyListeners("appPaused", new JSObject());
    }

    @PluginMethod
    public void loadSettings(PluginCall call) {
        File file = new File(getContext().getFilesDir(), SETTINGS_FILE);
        JSObject ret = new JSObject();
        if (!file.exists()) {
            ret.put("json", "");
            call.resolve(ret);
            return;
        }
        try (InputStream in = new FileInputStream(file)) {
            byte[] bytes = readAllBytesLimited(in, 4 * 1024 * 1024);
            ret.put("json", new String(bytes, StandardCharsets.UTF_8));
            call.resolve(ret);
        } catch (IOException ex) {
            ret.put("json", "");
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void saveSettings(PluginCall call) {
        String json = call.getString("json", "{}");
        File dir = getContext().getFilesDir();
        File target = new File(dir, SETTINGS_FILE);
        File tmp = new File(dir, SETTINGS_FILE + ".tmp");
        try {
            try (OutputStream out = new FileOutputStream(tmp)) {
                out.write(json.getBytes(StandardCharsets.UTF_8));
                out.flush();
            }
            if (!tmp.renameTo(target)) {
                try (OutputStream out = new FileOutputStream(target)) {
                    out.write(json.getBytes(StandardCharsets.UTF_8));
                    out.flush();
                }
                //noinspection ResultOfMethodCallIgnored
                tmp.delete();
            }
            call.resolve(new JSObject());
        } catch (IOException ex) {
            call.reject("Failed to save settings: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void pickOpenFile(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.addFlags(
            Intent.FLAG_GRANT_READ_URI_PERMISSION |
            Intent.FLAG_GRANT_WRITE_URI_PERMISSION |
            Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
        );
        startActivityForResult(call, intent, "handlePickOpenResult");
    }

    @ActivityCallback
    private void handlePickOpenResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.resolve(new JSObject());
            return;
        }
        Uri uri = result.getData().getData();
        if (uri == null) {
            call.resolve(new JSObject());
            return;
        }
        takePersistablePermissionSafe(uri, result.getData().getFlags());
        JSObject ret = new JSObject();
        ret.put("uri", uri.toString());
        ret.put("name", queryDisplayName(uri));
        call.resolve(ret);
    }

    @PluginMethod
    public void pickCreateFile(PluginCall call) {
        String suggestedName = call.getString("suggestedName", "Mon-Coffre.keybox");
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/octet-stream");
        intent.putExtra(Intent.EXTRA_TITLE, suggestedName);
        intent.addFlags(
            Intent.FLAG_GRANT_READ_URI_PERMISSION |
            Intent.FLAG_GRANT_WRITE_URI_PERMISSION |
            Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
        );
        startActivityForResult(call, intent, "handlePickCreateResult");
    }

    @ActivityCallback
    private void handlePickCreateResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.resolve(new JSObject());
            return;
        }
        Uri uri = result.getData().getData();
        if (uri == null) {
            call.resolve(new JSObject());
            return;
        }
        takePersistablePermissionSafe(uri, result.getData().getFlags());
        JSObject ret = new JSObject();
        ret.put("uri", uri.toString());
        ret.put("name", queryDisplayName(uri));
        call.resolve(ret);
    }

    @PluginMethod
    public void readVaultBytes(PluginCall call) {
        String rawUri = call.getString("uri", "");
        if (rawUri == null || rawUri.trim().isEmpty()) {
            call.reject("Missing vault URI.");
            return;
        }
        Uri uri = Uri.parse(rawUri);
        JSObject ret = new JSObject();
        ret.put("name", queryDisplayName(uri));
        try (InputStream in = getContext().getContentResolver().openInputStream(uri)) {
            if (in == null) {
                ret.put("exists", false);
                ret.put("base64", "");
                call.resolve(ret);
                return;
            }
            byte[] bytes = readAllBytesLimited(in, MAX_VAULT_BYTES);
            ret.put("exists", true);
            ret.put("base64", Base64.encodeToString(bytes, Base64.NO_WRAP));
            call.resolve(ret);
        } catch (SecurityException | IOException ex) {
            ret.put("exists", false);
            ret.put("base64", "");
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void writeVaultBytes(PluginCall call) {
        String rawUri = call.getString("uri", "");
        String base64 = call.getString("base64", "");
        if (rawUri == null || rawUri.trim().isEmpty()) {
            call.reject("Missing vault URI.");
            return;
        }
        Uri uri = Uri.parse(rawUri);
        byte[] bytes;
        try {
            bytes = Base64.decode(base64, Base64.DEFAULT);
        } catch (IllegalArgumentException ex) {
            call.reject("Invalid base64 payload.", ex);
            return;
        }

        ContentResolver resolver = getContext().getContentResolver();
        try (OutputStream out = openWritableStream(resolver, uri)) {
            if (out == null) {
                call.reject(
                    "READ_ONLY_DRIVE_URI: Provider returned null output stream.",
                    "READ_ONLY_DRIVE_URI"
                );
                return;
            }
            out.write(bytes);
            out.flush();
            call.resolve(new JSObject());
        } catch (SecurityException | UnsupportedOperationException | IOException ex) {
            call.reject("READ_ONLY_DRIVE_URI: " + ex.getMessage(), "READ_ONLY_DRIVE_URI", ex);
        }
    }

    @PluginMethod
    public void checkVaultExists(PluginCall call) {
        JSArray uris = call.getArray("uris");
        JSObject map = new JSObject();
        ContentResolver resolver = getContext().getContentResolver();
        if (uris != null) {
            for (int i = 0; i < uris.length(); i++) {
                try {
                    String raw = uris.getString(i);
                    if (raw == null || raw.isEmpty()) continue;
                    boolean ok = false;
                    try (InputStream in = resolver.openInputStream(Uri.parse(raw))) {
                        ok = in != null;
                    } catch (SecurityException | IOException ignored) {
                        ok = false;
                    }
                    map.put(raw, ok);
                } catch (JSONException ignored) {
                    // Ignore malformed item
                }
            }
        }
        JSObject ret = new JSObject();
        ret.put("map", map);
        call.resolve(ret);
    }

    @PluginMethod
    public void writeLocalBackup(PluginCall call) {
        String vaultId = call.getString("vaultId", "vault");
        String base64 = call.getString("base64", "");
        String safeId = (vaultId == null ? "vault" : vaultId).replaceAll("[^a-zA-Z0-9_-]", "");
        if (safeId.isEmpty()) safeId = "vault";

        File vaultDir = new File(new File(getContext().getFilesDir(), BACKUPS_DIR), safeId);
        if (!vaultDir.exists() && !vaultDir.mkdirs()) {
            call.reject("Unable to create backups directory.");
            return;
        }

        byte[] bytes;
        try {
            bytes = Base64.decode(base64, Base64.DEFAULT);
        } catch (IllegalArgumentException ex) {
            call.reject("Invalid base64 backup payload.", ex);
            return;
        }

        SimpleDateFormat fmt = new SimpleDateFormat("yyyy-MM-dd'T'HH-mm-ss-SSS'Z'", Locale.US);
        fmt.setTimeZone(TimeZone.getTimeZone("UTC"));
        String fileName = fmt.format(new Date()) + ".keybox.bak";
        File target = new File(vaultDir, fileName);

        try (OutputStream out = new FileOutputStream(target)) {
            out.write(bytes);
            out.flush();
        } catch (IOException ex) {
            call.reject("Failed to write local backup: " + ex.getMessage(), ex);
            return;
        }

        File[] files = vaultDir.listFiles((dir, name) -> name.endsWith(".keybox.bak"));
        if (files != null && files.length > MAX_BACKUPS_PER_VAULT) {
            Arrays.sort(files, Comparator.comparingLong(File::lastModified).reversed());
            for (int i = MAX_BACKUPS_PER_VAULT; i < files.length; i++) {
                //noinspection ResultOfMethodCallIgnored
                files[i].delete();
            }
        }

        JSObject ret = new JSObject();
        ret.put("path", target.getAbsolutePath());
        call.resolve(ret);
    }

    @PluginMethod
    public void listBackups(PluginCall call) {
        String vaultId = call.getString("vaultId", "vault");
        String safeId = (vaultId == null ? "vault" : vaultId).replaceAll("[^a-zA-Z0-9_-]", "");
        if (safeId.isEmpty()) safeId = "vault";

        File vaultDir = new File(new File(getContext().getFilesDir(), BACKUPS_DIR), safeId);
        JSArray items = new JSArray();
        File[] files = vaultDir.exists()
            ? vaultDir.listFiles((dir, name) -> name.endsWith(".keybox.bak"))
            : null;
        if (files != null) {
            Arrays.sort(files, Comparator.comparingLong(File::lastModified).reversed());
            SimpleDateFormat iso = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
            iso.setTimeZone(TimeZone.getTimeZone("UTC"));
            for (File f : files) {
                JSObject item = new JSObject();
                item.put("fileName", f.getName());
                item.put("filePath", f.getAbsolutePath());
                item.put("createdAt", iso.format(new Date(f.lastModified())));
                item.put("sizeBytes", f.length());
                items.put(item);
            }
        }
        JSObject ret = new JSObject();
        ret.put("items", items);
        call.resolve(ret);
    }

    @PluginMethod
    public void pickCsvAndRead(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        startActivityForResult(call, intent, "handlePickCsvResult");
    }

    @ActivityCallback
    private void handlePickCsvResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.resolve(new JSObject());
            return;
        }
        Uri uri = result.getData().getData();
        if (uri == null) {
            call.resolve(new JSObject());
            return;
        }
        try (InputStream in = getContext().getContentResolver().openInputStream(uri)) {
            if (in == null) {
                call.reject("Unable to read selected CSV file.");
                return;
            }
            byte[] bytes = readAllBytesLimited(in, 32 * 1024 * 1024);
            JSObject ret = new JSObject();
            ret.put("uri", uri.toString());
            ret.put("name", queryDisplayName(uri));
            ret.put("content", new String(bytes, StandardCharsets.UTF_8));
            call.resolve(ret);
        } catch (SecurityException | IOException ex) {
            call.reject("Failed to read CSV file: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void exportTextFile(PluginCall call) {
        String suggestedName = call.getString("suggestedName", "keybox-export.csv");
        String mimeType = call.getString("mimeType", "text/csv");
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(mimeType != null && !mimeType.isEmpty() ? mimeType : "text/plain");
        intent.putExtra(Intent.EXTRA_TITLE, suggestedName);
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        startActivityForResult(call, intent, "handleExportTextResult");
    }

    @ActivityCallback
    private void handleExportTextResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.resolve(new JSObject());
            return;
        }
        Uri uri = result.getData().getData();
        if (uri == null) {
            call.resolve(new JSObject());
            return;
        }
        String content = call.getString("content", "");
        ContentResolver resolver = getContext().getContentResolver();
        try (OutputStream out = openWritableStream(resolver, uri)) {
            if (out == null) {
                call.reject("Unable to open export file for writing.");
                return;
            }
            out.write((content != null ? content : "").getBytes(StandardCharsets.UTF_8));
            out.flush();
            JSObject ret = new JSObject();
            ret.put("uri", uri.toString());
            call.resolve(ret);
        } catch (SecurityException | IOException ex) {
            call.reject("Failed to write export file: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void copySecret(PluginCall call) {
        String secret = call.getString("secret", "");
        ClipboardManager clipboard =
            (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
        if (clipboard != null) {
            ClipData clip = ClipData.newPlainText("KeyBox", secret != null ? secret : "");
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                PersistableBundle extras = new PersistableBundle();
                extras.putBoolean(ClipDescription.EXTRA_IS_SENSITIVE, true);
                clip.getDescription().setExtras(extras);
            }
            clipboard.setPrimaryClip(clip);
        }
        call.resolve(new JSObject());
    }

    @PluginMethod
    public void clearClipboard(PluginCall call) {
        ClipboardManager clipboard =
            (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
        if (clipboard != null) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                clipboard.clearPrimaryClip();
            } else {
                clipboard.setPrimaryClip(ClipData.newPlainText("", ""));
            }
        }
        call.resolve(new JSObject());
    }

    @PluginMethod
    public void openExternalUrl(PluginCall call) {
        String raw = call.getString("url", "");
        JSObject ret = new JSObject();
        if (raw == null || raw.trim().isEmpty()) {
            ret.put("opened", false);
            call.resolve(ret);
            return;
        }
        try {
            Uri uri = Uri.parse(raw.trim());
            String scheme = uri.getScheme();
            if (
                scheme == null ||
                (!scheme.equalsIgnoreCase("http") && !scheme.equalsIgnoreCase("https"))
            ) {
                ret.put("opened", false);
                call.resolve(ret);
                return;
            }
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            ret.put("opened", true);
            call.resolve(ret);
        } catch (Exception ex) {
            ret.put("opened", false);
            call.resolve(ret);
        }
    }

    private OutputStream openWritableStream(ContentResolver resolver, Uri uri) throws IOException {
        String[] modes = new String[] { "rwt", "wt", "w" };
        for (int i = 0; i < modes.length; i++) {
            try {
                OutputStream stream = resolver.openOutputStream(uri, modes[i]);
                if (stream != null) return stream;
            } catch (IllegalArgumentException | UnsupportedOperationException ex) {
                if (i == modes.length - 1) throw ex;
            }
        }
        return resolver.openOutputStream(uri);
    }

    private void takePersistablePermissionSafe(Uri uri, int intentFlags) {
        ContentResolver resolver = getContext().getContentResolver();
        int takeFlags =
            intentFlags &
            (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        if ((takeFlags & Intent.FLAG_GRANT_READ_URI_PERMISSION) == 0) {
            takeFlags |= Intent.FLAG_GRANT_READ_URI_PERMISSION;
        }
        try {
            resolver.takePersistableUriPermission(uri, takeFlags);
        } catch (SecurityException ex) {
            try {
                resolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } catch (SecurityException ignored) {
                // Provider does not support persistable grants
            }
        }
    }

    private String queryDisplayName(Uri uri) {
        String fallback = uri.getLastPathSegment();
        if (fallback == null || fallback.isEmpty()) fallback = "vault.keybox";
        try (
            Cursor cursor = getContext()
                .getContentResolver()
                .query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)
        ) {
            if (cursor != null && cursor.moveToFirst()) {
                int idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (idx >= 0) {
                    String name = cursor.getString(idx);
                    if (name != null && !name.trim().isEmpty()) {
                        return name.trim();
                    }
                }
            }
        } catch (Exception ignored) {
            // Fall back to path segment
        }
        return fallback;
    }

    private byte[] readAllBytesLimited(InputStream in, int maxBytes) throws IOException {
        ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        byte[] chunk = new byte[16384];
        int total = 0;
        int n;
        while ((n = in.read(chunk)) != -1) {
            total += n;
            if (total > maxBytes) {
                throw new IOException("File exceeds maximum allowed size.");
            }
            buffer.write(chunk, 0, n);
        }
        return buffer.toByteArray();
    }
}
