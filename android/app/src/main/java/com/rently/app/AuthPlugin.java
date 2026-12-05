package com.rently.app;

import android.os.CancellationSignal;
import android.util.Log;
import androidx.annotation.NonNull;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import com.google.firebase.auth.AuthCredential;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.auth.GoogleAuthProvider;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "NativeAuth")
public class AuthPlugin extends Plugin {
    private static final String TAG = "RentlyAuth";

    @PluginMethod
    public void googleLogin(PluginCall call) {
        int resId = getContext().getResources().getIdentifier(
            "default_web_client_id", "string", getContext().getPackageName()
        );
        if (resId == 0) {
            JSObject ret = new JSObject();
            ret.put("success", false);
            ret.put("fallbackAllowed", true);
            ret.put("reason", "google-services.json not configured yet");
            call.resolve(ret);
            return;
        }

        String serverClientId = getContext().getString(resId);
        GetGoogleIdOption googleIdOption = new GetGoogleIdOption.Builder()
            .setServerClientId(serverClientId)
            .setFilterByAuthorizedAccounts(false)
            .build();

        GetCredentialRequest request = new GetCredentialRequest.Builder()
            .addCredentialOption(googleIdOption)
            .build();

        CredentialManager cm = CredentialManager.create(getContext());
        cm.getCredentialAsync(
            getActivity(),
            request,
            new CancellationSignal(),
            Executors.newSingleThreadExecutor(),
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse result) {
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
                                    call.reject("Firebase login failed: " + e.getMessage());
                                });
                        } catch (Exception e) {
                            call.reject("Invalid Google credential: " + e.getMessage());
                        }
                    } else {
                        call.reject("Unexpected credential type");
                    }
                }

                @Override
                public void onError(@NonNull GetCredentialException e) {
                    Log.w(TAG, "CredentialManager error: " + e.getMessage());
                    JSObject ret = new JSObject();
                    ret.put("success", false);
                    ret.put("fallbackAllowed", true);
                    ret.put("reason", e.getMessage());
                    call.resolve(ret);
                }
            }
        );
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
