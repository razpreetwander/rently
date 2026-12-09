package com.rently.app;

import android.app.Activity;
import android.os.CancellationSignal;
import android.util.Log;
import androidx.annotation.NonNull;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import com.google.firebase.auth.AuthCredential;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.auth.GoogleAuthProvider;
import com.google.firebase.crashlytics.FirebaseCrashlytics;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "NativeAuth")
public class AuthPlugin extends Plugin {
    private static final String TAG = "RentlyAuth";
    private final Executor executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void googleLogin(PluginCall call) {
        int resId = getContext().getResources().getIdentifier(
            "default_web_client_id", "string", getContext().getPackageName()
        );
        if (resId == 0) {
            call.reject("google-services.json missing default_web_client_id");
            return;
        }

        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable for Google Sign-In");
            return;
        }

        String serverClientId = getContext().getString(resId);
        // Use GetSignInWithGoogleOption so the Google account chooser always opens reliably
        GetSignInWithGoogleOption signInOption = new GetSignInWithGoogleOption.Builder(serverClientId)
            .build();

        GetCredentialRequest request = new GetCredentialRequest.Builder()
            .addCredentialOption(signInOption)
            .build();

        CredentialManager cm = CredentialManager.create(getContext());
        activity.runOnUiThread(() -> cm.getCredentialAsync(
            activity,
            request,
            new CancellationSignal(),
            executor,
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse result) {
                    handleCredentialResult(call, result);
                }

                @Override
                public void onError(@NonNull GetCredentialException e) {
                    if (e instanceof GetCredentialCancellationException) {
                        call.reject("Sign-in cancelled");
                        return;
                    }
                    Log.w(TAG, "GetSignInWithGoogleOption failed, trying GetGoogleIdOption: " + e.getMessage());
                    tryOneTapFallback(activity, cm, serverClientId, call);
                }
            }
        ));
    }

    private void tryOneTapFallback(
        Activity activity,
        CredentialManager cm,
        String serverClientId,
        PluginCall call
    ) {
        GetGoogleIdOption googleIdOption = new GetGoogleIdOption.Builder()
            .setServerClientId(serverClientId)
            .setFilterByAuthorizedAccounts(false)
            .build();

        GetCredentialRequest req = new GetCredentialRequest.Builder()
            .addCredentialOption(googleIdOption)
            .build();

        activity.runOnUiThread(() -> cm.getCredentialAsync(
            activity,
            req,
            new CancellationSignal(),
            executor,
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse result) {
                    handleCredentialResult(call, result);
                }

                @Override
                public void onError(@NonNull GetCredentialException e) {
                    Log.e(TAG, "Google login failed", e);
                    try {
                        FirebaseCrashlytics.getInstance().recordException(e);
                    } catch (Exception ignored) {}
                    call.reject("Google Sign-In error: " + e.getMessage());
                }
            }
        ));
    }

    private void handleCredentialResult(PluginCall call, GetCredentialResponse result) {
        Credential cred = result.getCredential();
        if (cred instanceof CustomCredential &&
            GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(cred.getType())) {
            try {
                GoogleIdTokenCredential googleCred = GoogleIdTokenCredential.createFrom(cred.getData());
                AuthCredential firebaseCred = GoogleAuthProvider.getCredential(googleCred.getIdToken(), null);
                FirebaseAuth.getInstance().signInWithCredential(firebaseCred)
                    .addOnSuccessListener(authResult -> {
                        FirebaseUser u = authResult.getUser();
                        String name = u != null && u.getDisplayName() != null ? u.getDisplayName() : "User";
                        String email = u != null && u.getEmail() != null ? u.getEmail() : "";
                        Log.d(TAG, "Logged in: " + name + " <" + email + ">");
                        JSObject ret = new JSObject();
                        ret.put("success", true);
                        ret.put("uid", u != null ? u.getUid() : "");
                        ret.put("name", name);
                        ret.put("email", email);
                        call.resolve(ret);
                    })
                    .addOnFailureListener(e -> {
                        Log.e(TAG, "Firebase signInWithCredential failed", e);
                        try {
                            FirebaseCrashlytics.getInstance().recordException(e);
                        } catch (Exception ignored) {}
                        call.reject("Firebase login failed: " + e.getMessage());
                    });
            } catch (Exception e) {
                call.reject("Invalid Google credential: " + e.getMessage());
            }
        } else {
            call.reject("Unexpected credential type");
        }
    }

    @PluginMethod
    public void getCurrentUser(PluginCall call) {
        try {
            FirebaseUser u = FirebaseAuth.getInstance().getCurrentUser();
            JSObject ret = new JSObject();
            if (u != null) {
                ret.put("loggedIn", true);
                ret.put("uid", u.getUid());
                ret.put("name", u.getDisplayName());
                ret.put("email", u.getEmail());
            } else {
                ret.put("loggedIn", false);
            }
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("loggedIn", false);
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void signOut(PluginCall call) {
        try {
            FirebaseAuth.getInstance().signOut();
        } catch (Exception ignored) {}
        call.resolve();
    }
}
