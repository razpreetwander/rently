package com.rently.app;

import android.app.Activity;
import android.content.Intent;
import android.util.Log;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.tasks.Task;
import com.google.firebase.auth.AuthCredential;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.auth.GoogleAuthProvider;
import com.google.firebase.crashlytics.FirebaseCrashlytics;

@CapacitorPlugin(name = "NativeAuth")
public class AuthPlugin extends Plugin {
    private static final String TAG = "RentlyAuth";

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
        GoogleSignInOptions gso = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
            .requestIdToken(serverClientId)
            .requestEmail()
            .build();

        GoogleSignInClient client = GoogleSignIn.getClient(activity, gso);
        // Sign out previous Google account cache so user can pick any account cleanly
        client.signOut().addOnCompleteListener(task -> {
            Intent signInIntent = client.getSignInIntent();
            startActivityForResult(call, signInIntent, "handleGoogleSignInResult");
        });
    }

    @ActivityCallback
    private void handleGoogleSignInResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        Task<GoogleSignInAccount> task = GoogleSignIn.getSignedInAccountFromIntent(data);
        try {
            GoogleSignInAccount account = task.getResult(ApiException.class);
            String idToken = account != null ? account.getIdToken() : null;
            if (idToken == null || idToken.isEmpty()) {
                call.reject("Google ID token is empty (check SHA-1 & Web Client ID in Firebase)");
                return;
            }
            AuthCredential firebaseCred = GoogleAuthProvider.getCredential(idToken, null);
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
        } catch (ApiException e) {
            Log.e(TAG, "GoogleSignIn ApiException code=" + e.getStatusCode(), e);
            try {
                FirebaseCrashlytics.getInstance().recordException(e);
            } catch (Exception ignored) {}
            call.reject("Google Sign-In failed (code " + e.getStatusCode() + "): " + e.getMessage());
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
