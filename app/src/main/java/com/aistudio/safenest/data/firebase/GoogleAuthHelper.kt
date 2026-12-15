package com.aistudio.safenest.data.firebase

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.util.Log
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import com.aistudio.safenest.R
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential.Companion.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.auth.OAuthProvider
import com.google.firebase.auth.auth
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext

private const val AUTH_TAG = "Auth"

tailrec fun Context?.findActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.findActivity()
    else -> null
}

fun FirebaseAuth.authStateFlow(): Flow<FirebaseUser?> = callbackFlow {
    val listener = FirebaseAuth.AuthStateListener { firebaseAuth ->
        trySend(firebaseAuth.currentUser)
    }
    addAuthStateListener(listener)
    awaitClose { removeAuthStateListener(listener) }
}

/**
 * Checks for an existing Firebase session, any pending Google browser OAuth result
 * (after Activity recreation), and finally silent Credential Manager auto sign-in.
 */
fun attemptAutoSignIn(
    context: Context,
    credentialManager: CredentialManager,
    onAuthSuccess: () -> Unit,
    onUnauthenticated: () -> Unit,
    scope: CoroutineScope
) {
    if (Firebase.auth.currentUser != null) {
        onAuthSuccess()
        return
    }
    val activity = context.findActivity() ?: run {
        onUnauthenticated()
        return
    }
    val clientId = try {
        context.getString(R.string.default_web_client_id)
    } catch (_: Exception) {
        onUnauthenticated()
        return
    }
    scope.launch {
        try {
            // Recover any pending web/CustomTab Google OAuth sign-in result first
            val pending = Firebase.auth.pendingAuthResult
            if (pending != null) {
                val res = pending.await()
                if (res.user != null) {
                    onAuthSuccess()
                    return@launch
                }
            }

            // Silent auto sign-in using one option per GetCredentialRequest
            val googleIdOption = GetGoogleIdOption.Builder()
                .setFilterByAuthorizedAccounts(true)
                .setServerClientId(clientId)
                .setAutoSelectEnabled(true)
                .build()
            val request = GetCredentialRequest.Builder()
                .addCredentialOption(googleIdOption)
                .build()

            val cred = credentialManager.getCredential(activity, request).credential
            if (cred is CustomCredential && cred.type == TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
                val token = GoogleIdTokenCredential.createFrom(cred.data).idToken
                Firebase.auth.signInWithCredential(GoogleAuthProvider.getCredential(token, null)).await()
                onAuthSuccess()
            } else {
                onUnauthenticated()
            }
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
            onUnauthenticated()
        }
    }
}

/**
 * Reliable 3-tier Google Sign-In for Android mobile devices:
 * 1. Primary: Jetpack Credential Manager with GetSignInWithGoogleOption (1 option per request).
 * 2. Fallback 1: Jetpack Credential Manager with GetGoogleIdOption(filterByAuthorizedAccounts = false).
 * 3. Fallback 2: Official Firebase Google OAuth CustomTab/Browser sign-in (works even on phones
 *    with MIUI/Realme/Vivo Credential Manager issues or Play Services account picker errors).
 */
fun onGoogleSignInClicked(
    context: Context,
    credentialManager: CredentialManager,
    onAuthSuccess: () -> Unit,
    onAuthError: (String) -> Unit,
    scope: CoroutineScope,
    onAuthCancelled: () -> Unit = {}
) {
    val activity = context.findActivity() ?: run {
        onAuthError("Unable to launch Google Sign-In without an Activity context")
        return
    }
    val clientId = try {
        context.getString(R.string.default_web_client_id)
    } catch (_: Exception) {
        onAuthError("Google Sign-In configuration missing: default_web_client_id not found")
        return
    }

    scope.launch {
        // Tier 1: GetSignInWithGoogleOption via Jetpack Credential Manager
        try {
            val signInOption = GetSignInWithGoogleOption.Builder(serverClientId = clientId).build()
            val request = GetCredentialRequest.Builder()
                .addCredentialOption(signInOption)
                .build()
            val cred = credentialManager.getCredential(activity, request).credential
            if (cred is CustomCredential && cred.type == TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
                val token = GoogleIdTokenCredential.createFrom(cred.data).idToken
                Firebase.auth.signInWithCredential(GoogleAuthProvider.getCredential(token, null)).await()
                onAuthSuccess()
                return@launch
            }
        } catch (e: GetCredentialCancellationException) {
            Log.w(AUTH_TAG, "Google Sign-In cancelled by user: ${e.message}", e)
            onAuthCancelled()
            return@launch
        } catch (e: CancellationException) {
            throw e
        } catch (tier1Error: Exception) {
            Log.w(AUTH_TAG, "Tier 1 GetSignInWithGoogleOption failed, trying Tier 2 account picker", tier1Error)
        }

        // Tier 2: GetGoogleIdOption (all device accounts, single option per GetCredentialRequest)
        try {
            val allAccountsOption = GetGoogleIdOption.Builder()
                .setFilterByAuthorizedAccounts(false)
                .setServerClientId(clientId)
                .setAutoSelectEnabled(false)
                .build()
            val request2 = GetCredentialRequest.Builder()
                .addCredentialOption(allAccountsOption)
                .build()
            val cred = credentialManager.getCredential(activity, request2).credential
            if (cred is CustomCredential && cred.type == TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
                val token = GoogleIdTokenCredential.createFrom(cred.data).idToken
                Firebase.auth.signInWithCredential(GoogleAuthProvider.getCredential(token, null)).await()
                onAuthSuccess()
                return@launch
            }
        } catch (e: GetCredentialCancellationException) {
            Log.w(AUTH_TAG, "Google Account Picker cancelled by user: ${e.message}", e)
            onAuthCancelled()
            return@launch
        } catch (e: CancellationException) {
            throw e
        } catch (tier2Error: Exception) {
            Log.w(AUTH_TAG, "Tier 2 GetGoogleIdOption failed, falling back to Google Browser OAuth", tier2Error)
        }

        // Tier 3: Official Firebase Google OAuth Provider (Browser / Chrome Custom Tab)
        launchGoogleBrowserOAuth(
            activity = activity,
            onAuthSuccess = onAuthSuccess,
            onAuthError = onAuthError,
            onAuthCancelled = onAuthCancelled
        )
    }
}

/**
 * Direct official Firebase Google OAuth sign-in via Chrome Custom Tab / Browser.
 * Works reliably on all Android phones even when Credential Manager / Play Services has issues.
 */
fun onGoogleBrowserSignInClicked(
    context: Context,
    onAuthSuccess: () -> Unit,
    onAuthError: (String) -> Unit,
    scope: CoroutineScope,
    onAuthCancelled: () -> Unit = {}
) {
    val activity = context.findActivity() ?: run {
        onAuthError("Unable to open Google Browser Sign-In without an Activity context")
        return
    }
    scope.launch {
        launchGoogleBrowserOAuth(
            activity = activity,
            onAuthSuccess = onAuthSuccess,
            onAuthError = onAuthError,
            onAuthCancelled = onAuthCancelled
        )
    }
}

private suspend fun launchGoogleBrowserOAuth(
    activity: Activity,
    onAuthSuccess: () -> Unit,
    onAuthError: (String) -> Unit,
    onAuthCancelled: () -> Unit
) {
    try {
        val provider = OAuthProvider.newBuilder("google.com")
            .addCustomParameter("prompt", "select_account")
            .build()
        val result = Firebase.auth.startActivityForSignInWithProvider(activity, provider).await()
        if (result.user != null) {
            onAuthSuccess()
        } else {
            onAuthError("Google sign-in did not return an account. Please try again.")
        }
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        val msg = e.localizedMessage ?: "Google Sign-In failed"
        if (msg.contains("cancel", ignoreCase = true) || msg.contains("closed", ignoreCase = true)) {
            Log.w(AUTH_TAG, "Google Browser OAuth cancelled: $msg")
            onAuthCancelled()
        } else {
            Log.e(AUTH_TAG, "Google Browser OAuth failed", e)
            onAuthError("Google Sign-In failed: $msg. You can also tap 'Continue on This Device' to open Control+ immediately.")
        }
    }
}

fun signOutGoogle(
    credentialManager: CredentialManager,
    scope: CoroutineScope,
    onSignOutComplete: () -> Unit = {}
) {
    scope.launch {
        withContext(NonCancellable) {
            try {
                credentialManager.clearCredentialState(ClearCredentialStateRequest())
            } catch (e: Exception) {
                Log.w(AUTH_TAG, "Failed to clear credential state: ${e.message}")
            } finally {
                Firebase.auth.signOut()
                onSignOutComplete()
            }
        }
    }
}
