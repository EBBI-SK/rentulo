package com.rentulo.app.test;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import kotlin.Unit;
import me.didit.sdk.CameraLens;
import me.didit.sdk.Configuration;
import me.didit.sdk.DiditSdk;
import me.didit.sdk.DiditSdkState;
import me.didit.sdk.VerificationResult;
import me.didit.sdk.core.localization.SupportedLanguage;

/** Native bridge only. The authenticated TEST backend must issue the session token
 * after recording consent. The client never grants a verified identity. */
@CapacitorPlugin(name = "RentuloDidit")
public class RentuloDiditPlugin extends Plugin {
    private static final long READY_TIMEOUT_MS = 45000L;
    private final Handler main = new Handler(Looper.getMainLooper());
    // All state is accessed on the Android main thread.
    private PluginCall pending;
    private Runnable readyCheck;

    @PluginMethod
    public void availability(PluginCall call) {
        main.post(() -> {
            try {
                // Resolve the installed SDK class, without creating a session.
                DiditSdk.INSTANCE.isInitialized();
                JSObject result = new JSObject();
                result.put("available", true);
                result.put("sdkVersion", "4.15.4");
                call.resolve(result);
            } catch (RuntimeException | LinkageError error) {
                call.reject("Native verification unavailable", "DIDIT_SDK_UNAVAILABLE");
            }
        });
    }

    @PluginMethod
    public void startVerification(PluginCall call) {
        final String token = call.getString("token");
        final String language = call.getString("language");
        // Token is opaque. Never accept a URL, a workflow ID or an API key field.
        if (token == null || token.isEmpty() || token.length() > 8192 ||
            !token.equals(token.trim()) || token.matches("(?s).*\\s+.*") || token.contains("://")) {
            call.reject("A session token is required", "DIDIT_TOKEN_REQUIRED");
            return;
        }
        main.post(() -> startOnMain(call, token, language));
    }

    private void startOnMain(PluginCall call, String token, String language) {
        if (pending != null) {
            call.reject("Verification is already running", "DIDIT_BUSY");
            return;
        }
        final Activity activity = getActivity();
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
            call.reject("Verification screen unavailable", "DIDIT_ACTIVITY_UNAVAILABLE");
            return;
        }
        pending = call;
        try {
            DiditSdk sdk = DiditSdk.INSTANCE;
            if (!sdk.isInitialized()) sdk.initialize(activity.getApplicationContext());
            sdk.startVerification(token, configuration(language), result -> {
                // No provider status, session identifiers, or biometric data returned.
                // A completed flow is not an approval: refresh the server state.
                main.post(() -> finish(call, result instanceof VerificationResult.Completed ? "completed" :
                        result instanceof VerificationResult.Cancelled ? "cancelled" : "failed"));
                return Unit.INSTANCE;
            });
            final long deadline = SystemClock.elapsedRealtime() + READY_TIMEOUT_MS;
            readyCheck = new Runnable() {
                @Override public void run() {
                    if (pending != call) return;
                    try {
                        if (activity.isFinishing() || activity.isDestroyed()) {
                            stop(call, "DIDIT_ACTIVITY_UNAVAILABLE");
                            return;
                        }
                        DiditSdkState state = sdk.getState().getValue();
                        if (state instanceof DiditSdkState.Ready) {
                            readyCheck = null;
                            sdk.launchVerificationUI(activity);
                        } else if (state instanceof DiditSdkState.Error) {
                            stop(call, "DIDIT_START_FAILED");
                        } else if (SystemClock.elapsedRealtime() >= deadline) {
                            stop(call, "DIDIT_START_TIMEOUT");
                        } else {
                            main.postDelayed(this, 100L);
                        }
                    } catch (RuntimeException | LinkageError error) {
                        stop(call, "DIDIT_START_FAILED");
                    }
                }
            };
            main.post(readyCheck);
        } catch (RuntimeException | LinkageError error) {
            stop(call, "DIDIT_START_FAILED");
        }
    }

    private static Configuration configuration(String language) {
        SupportedLanguage locale;
        switch (language == null ? "cs" : language) {
            case "sk": locale = SupportedLanguage.SLOVAK; break;
            case "en": locale = SupportedLanguage.ENGLISH; break;
            case "de": locale = SupportedLanguage.GERMAN; break;
            case "pl": locale = SupportedLanguage.POLISH; break;
            default: locale = SupportedLanguage.CZECH;
        }
        // Disable SDK debug logs. Allow exit with confirmation, return when done.
        return new Configuration(locale, null, false, true, true, true,
                CameraLens.BACK, CameraLens.FRONT, true, true, false);
    }

    private void clear(PluginCall call) {
        if (pending != call) return;
        pending = null;
        if (readyCheck != null) main.removeCallbacks(readyCheck);
        readyCheck = null;
    }

    private void finish(PluginCall call, String outcome) {
        if (pending != call) return;
        clear(call);
        JSObject result = new JSObject();
        result.put("outcome", outcome);
        call.resolve(result);
    }

    private void stop(PluginCall call, String code) {
        if (pending != call) return;
        clear(call);
        try {
            if (DiditSdk.INSTANCE.isInitialized()) DiditSdk.INSTANCE.cancelVerification();
        } catch (RuntimeException | LinkageError ignored) {
            // No token, provider error message or identity data in logs.
        }
        call.reject("Native verification could not start", code);
    }

    @Override
    protected void handleOnDestroy() {
        if (pending != null) stop(pending, "DIDIT_ACTIVITY_DESTROYED");
        super.handleOnDestroy();
    }
}
