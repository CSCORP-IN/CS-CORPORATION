package app.cscorp.in;

import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Environment;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
import java.io.File;

public class WebAppInterface {
    private final Context context;
    private final SharedPreferences prefs;

    public WebAppInterface(Context context) {
        this.context = context;
        this.prefs = context.getSharedPreferences("CSCorpAuthPrefs", Context.MODE_PRIVATE);
    }

    @JavascriptInterface
    public void downloadFile(String url, String filename) {
        try {
            if (url == null || url.trim().isEmpty()) return;
            Uri uri = Uri.parse(url);
            String scheme = uri.getScheme();
            String host = uri.getHost();
            boolean isTrusted = "https".equalsIgnoreCase(scheme)
                && host != null
                && (host.equalsIgnoreCase("cscorp.in") || host.toLowerCase().endsWith(".cscorp.in"));
            if (!isTrusted) {
                return;
            }

            DownloadManager.Request request = new DownloadManager.Request(uri);
            request.setDescription("Downloading file from CS Locker...");
            String rawName = (filename != null && !filename.trim().isEmpty()) ? new File(filename).getName() : "Document.pdf";
            String safeTitle = rawName.replaceAll("[^a-zA-Z0-9._\\-() ]", "_");
            if (safeTitle.isEmpty() || safeTitle.startsWith(".")) safeTitle = "Document.pdf";
            request.setTitle(safeTitle);
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, safeTitle);
            DownloadManager dm = (DownloadManager) context.getSystemService(Context.DOWNLOAD_SERVICE);
            if (dm != null) {
                dm.enqueue(request);
                Toast.makeText(context, "Downloading " + safeTitle + "...", Toast.LENGTH_SHORT).show();
            }
        } catch (Exception e) {
            try {
                Uri fallbackUri = Uri.parse(url);
                if ("https".equalsIgnoreCase(fallbackUri.getScheme())) {
                    Intent intent = new Intent(Intent.ACTION_VIEW, fallbackUri);
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    context.startActivity(intent);
                }
            } catch (Exception ignored) {}
        }
    }

    @JavascriptInterface
    public void saveUserSession(String token, String userJson) {
        prefs.edit()
            .putString("auth_token", token)
            .putString("auth_user", userJson)
            .apply();
    }

    @JavascriptInterface
    public String getSavedToken() {
        return prefs.getString("auth_token", "");
    }

    @JavascriptInterface
    public String getSavedUser() {
        return prefs.getString("auth_user", "");
    }

    @JavascriptInterface
    public void clearUserSession() {
        prefs.edit().clear().apply();
    }

    @JavascriptInterface
    public boolean isNativeApp() {
        return true;
    }
}
