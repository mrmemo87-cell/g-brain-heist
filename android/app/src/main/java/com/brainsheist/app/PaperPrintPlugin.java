package com.brainsheist.app;

import android.app.Activity;
import android.content.Context;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Prints pages the web app has already laid out (answer sheets, question papers, reports).
 * The pages are loaded into an off-screen web view and handed to Android's print screen, where the
 * teacher chooses a printer or "Save as PDF". Nothing is uploaded or stored by this plugin.
 */
@CapacitorPlugin(name = "PaperPrint")
public class PaperPrintPlugin extends Plugin {

    // Kept until the next print so the off-screen web view is not released while Android reads it.
    private WebView printView;

    @PluginMethod
    public void printHtml(final PluginCall call) {
        final String html = call.getString("html", "");
        final String name = call.getString("name", "Brains Heist Paper");
        final boolean letter = "letter".equals(call.getString("paper", "a4"));
        final boolean bothSides = Boolean.TRUE.equals(call.getBoolean("bothSides", false));
        final Activity activity = getActivity();
        if (html == null || html.isEmpty() || activity == null) {
            call.reject("There is nothing to print.");
            return;
        }
        activity.runOnUiThread(() -> {
            try {
                WebView view = new WebView(activity);
                // The pages are finished HTML and CSS: no scripts run in the print copy.
                view.getSettings().setJavaScriptEnabled(false);
                view.setWebViewClient(new WebViewClient() {
                    private boolean started;

                    @Override
                    public void onPageFinished(WebView finished, String url) {
                        if (started) return;
                        started = true;
                        try {
                            PrintManager manager = (PrintManager) activity.getSystemService(Context.PRINT_SERVICE);
                            if (manager == null) {
                                call.reject("Printing is not available on this phone.");
                                return;
                            }
                            PrintAttributes attributes = new PrintAttributes.Builder()
                                .setMediaSize(letter ? PrintAttributes.MediaSize.NA_LETTER : PrintAttributes.MediaSize.ISO_A4)
                                .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                                // A starting choice only: the teacher can still change it on the print screen.
                                .setDuplexMode(bothSides ? PrintAttributes.DUPLEX_MODE_LONG_EDGE : PrintAttributes.DUPLEX_MODE_NONE)
                                .build();
                            manager.print(name, finished.createPrintDocumentAdapter(name), attributes);
                            call.resolve(new JSObject());
                        } catch (Exception error) {
                            call.reject("Printing could not start. Try again.", error);
                        }
                    }
                });
                printView = view;
                view.loadDataWithBaseURL("https://www.brainsheist.com/", html, "text/html", "UTF-8", null);
            } catch (Exception error) {
                call.reject("Printing could not start. Try again.", error);
            }
        });
    }
}
