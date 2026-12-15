package com.aistudio.safenest.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CloudDone
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Login
import androidx.compose.material.icons.filled.OpenInBrowser
import androidx.compose.material.icons.filled.PhoneAndroid
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.credentials.CredentialManager
import com.aistudio.safenest.R
import com.aistudio.safenest.data.firebase.attemptAutoSignIn
import com.aistudio.safenest.data.firebase.onGoogleBrowserSignInClicked
import com.aistudio.safenest.data.firebase.onGoogleSignInClicked
import com.aistudio.safenest.ui.components.CrystalCard
import com.aistudio.safenest.ui.components.CrystalShineButton
import com.aistudio.safenest.ui.theme.CrystalColors

@Composable
fun AuthScreen(
    onAuthSuccess: () -> Unit,
    onEnterLocalMode: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val credentialManager = remember(context) { CredentialManager.create(context) }

    var isLoading by remember { mutableStateOf(false) }
    var isAutoChecking by remember { mutableStateOf(true) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(Unit) {
        attemptAutoSignIn(
            context = context,
            credentialManager = credentialManager,
            onAuthSuccess = {
                isAutoChecking = false
                onAuthSuccess()
            },
            onUnauthenticated = {
                isAutoChecking = false
            },
            scope = scope
        )
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(
                        Color(0xFFE1EEFF),
                        CrystalColors.PorcelainBg,
                        Color(0xFFF6F9FF)
                    )
                )
            )
            .safeDrawingPadding(),
        contentAlignment = Alignment.Center
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .widthIn(max = 520.dp)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 24.dp, vertical = 24.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Box(
                modifier = Modifier
                    .size(100.dp)
                    .shadow(
                        elevation = 18.dp,
                        shape = CircleShape,
                        ambientColor = CrystalColors.CobaltPrimary.copy(alpha = 0.45f),
                        spotColor = CrystalColors.CobaltDeep.copy(alpha = 0.55f)
                    )
                    .clip(CircleShape)
                    .border(3.dp, Color.White, CircleShape)
            ) {
                Image(
                    painter = painterResource(id = R.drawable.ic_control_plus_clean),
                    contentDescription = "Control+ emblem",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
            }

            Spacer(Modifier.height(16.dp))

            Text(
                text = stringResource(R.string.auth_title),
                style = MaterialTheme.typography.displaySmall,
                color = CrystalColors.InkPrimary
            )

            Spacer(Modifier.height(6.dp))

            Text(
                text = stringResource(R.string.auth_subtitle),
                style = MaterialTheme.typography.bodyLarge,
                color = CrystalColors.InkSecondary,
                textAlign = TextAlign.Center
            )

            Spacer(Modifier.height(18.dp))

            CrystalCard(cornerRadius = 22.dp) {
                AuthFeatureRow(
                    icon = Icons.Filled.CloudDone,
                    title = "Verified Google Cloud Sync",
                    detail = "Works with any Gmail via native picker or browser OAuth for private encrypted cloud sync.",
                    accentTop = CrystalColors.CobaltBright,
                    accentBottom = CrystalColors.CobaltDeep
                )
                Spacer(Modifier.height(12.dp))
                AuthFeatureRow(
                    icon = Icons.Filled.LocationOn,
                    title = "3-Layer Google-Style Live Map",
                    detail = "Switch Default, Satellite, and Terrain layers with real-time movement path & geofences.",
                    accentTop = CrystalColors.CyanBright,
                    accentBottom = CrystalColors.CyanGlow
                )
                Spacer(Modifier.height(12.dp))
                AuthFeatureRow(
                    icon = Icons.Filled.Download,
                    title = "Multi-Profile & .CSV / .DB Vault",
                    detail = "Add all profiles, inspect installed apps & contacts, and download .csv / SQLite .db.",
                    accentTop = CrystalColors.EmeraldBright,
                    accentBottom = CrystalColors.EmeraldDeep
                )

                Spacer(Modifier.height(18.dp))

                if (isAutoChecking || isLoading) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(54.dp),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(24.dp),
                            color = CrystalColors.CobaltPrimary,
                            strokeWidth = 2.5.dp
                        )
                        Spacer(Modifier.width(12.dp))
                        Text(
                            text = if (isAutoChecking) "Checking Google session..." else "Signing in with Google...",
                            style = MaterialTheme.typography.titleMedium,
                            color = CrystalColors.InkPrimary
                        )
                    }
                } else {
                    // Primary Google Sign-In (Auto-fallback: Credential Manager -> Account Picker -> Browser OAuth)
                    CrystalShineButton(
                        text = stringResource(R.string.sign_in_with_google),
                        icon = Icons.Filled.Login,
                        topColor = CrystalColors.CobaltBright,
                        bottomColor = CrystalColors.CobaltDeep,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(54.dp)
                            .testTag("google_sign_in_button"),
                        onClick = {
                            errorMessage = null
                            isLoading = true
                            onGoogleSignInClicked(
                                context = context,
                                credentialManager = credentialManager,
                                onAuthSuccess = {
                                    isLoading = false
                                    onAuthSuccess()
                                },
                                onAuthError = { msg ->
                                    isLoading = false
                                    errorMessage = msg
                                },
                                scope = scope,
                                onAuthCancelled = {
                                    isLoading = false
                                }
                            )
                        }
                    )

                    Spacer(Modifier.height(10.dp))

                    // Direct Mobile Browser Google OAuth (Bypasses Credential Manager bugs on Xiaomi/Vivo/Realme/Samsung)
                    CrystalShineButton(
                        text = "Sign in via Google Browser",
                        icon = Icons.Filled.OpenInBrowser,
                        topColor = CrystalColors.IndigoBright,
                        bottomColor = CrystalColors.IndigoDeep,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(52.dp)
                            .testTag("google_browser_sign_in_button"),
                        onClick = {
                            errorMessage = null
                            isLoading = true
                            onGoogleBrowserSignInClicked(
                                context = context,
                                onAuthSuccess = {
                                    isLoading = false
                                    onAuthSuccess()
                                },
                                onAuthError = { msg ->
                                    isLoading = false
                                    errorMessage = msg
                                },
                                scope = scope,
                                onAuthCancelled = {
                                    isLoading = false
                                }
                            )
                        }
                    )

                    Spacer(Modifier.height(10.dp))

                    // Instant Local Mode (Zero friction on emulators or offline testing)
                    CrystalShineButton(
                        text = "Continue on This Device (Local Mode)",
                        icon = Icons.Filled.PhoneAndroid,
                        topColor = CrystalColors.EmeraldBright,
                        bottomColor = CrystalColors.EmeraldDeep,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(52.dp)
                            .testTag("local_device_mode_button"),
                        onClick = onEnterLocalMode
                    )
                }

                Spacer(Modifier.height(12.dp))

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color(0xFFEFF6FF))
                        .border(1.dp, Color(0xFFBFDBFE), RoundedCornerShape(12.dp))
                        .padding(10.dp)
                ) {
                    Text(
                        text = "Mobile Tip: If native Google popup fails on your phone, tap \"Sign in via Google Browser\" for direct Gmail login—or tap \"Continue on This Device\" to open Control+ instantly.",
                        color = CrystalColors.CobaltDeep,
                        style = MaterialTheme.typography.bodyMedium
                    )
                }

                if (!errorMessage.isNullOrBlank()) {
                    Spacer(Modifier.height(10.dp))
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color(0xFFFFF1F2))
                            .border(1.dp, Color(0xFFFDA4AF), RoundedCornerShape(12.dp))
                            .padding(12.dp)
                    ) {
                        Text(
                            text = errorMessage.orEmpty(),
                            color = CrystalColors.CrimsonDeep,
                            style = MaterialTheme.typography.bodyMedium
                        )
                    }
                }
            }

            Spacer(Modifier.height(14.dp))

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center
            ) {
                Icon(
                    imageVector = Icons.Filled.VerifiedUser,
                    contentDescription = null,
                    tint = CrystalColors.EmeraldDeep,
                    modifier = Modifier.size(16.dp)
                )
                Spacer(Modifier.width(6.dp))
                Text(
                    text = "Real Google OAuth • Zero-Trust Cloud Sync",
                    style = MaterialTheme.typography.labelSmall,
                    color = CrystalColors.InkSecondary
                )
            }
        }
    }
}

@Composable
private fun AuthFeatureRow(
    icon: ImageVector,
    title: String,
    detail: String,
    accentTop: Color,
    accentBottom: Color
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(42.dp)
                .shadow(6.dp, CircleShape, ambientColor = accentBottom.copy(alpha = 0.35f))
                .clip(CircleShape)
                .background(Brush.linearGradient(listOf(accentTop, accentBottom)))
                .border(1.5.dp, Color.White.copy(alpha = 0.8f), CircleShape),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = Color.White,
                modifier = Modifier.size(20.dp)
            )
        }
        Spacer(Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                color = CrystalColors.InkPrimary
            )
            Text(
                text = detail,
                style = MaterialTheme.typography.bodyMedium,
                color = CrystalColors.InkSecondary
            )
        }
    }
}
