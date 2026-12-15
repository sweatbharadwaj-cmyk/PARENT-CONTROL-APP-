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
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Login
import androidx.compose.material.icons.filled.OpenInBrowser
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
import com.aistudio.safenest.ui.components.CrystalCircleThumbnail
import com.aistudio.safenest.ui.components.CrystalShineButton
import com.aistudio.safenest.ui.components.RainbowCrystalButton
import com.aistudio.safenest.ui.theme.CrystalColors

@Composable
fun AuthScreen(
    onAuthSuccess: () -> Unit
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
                        CrystalColors.PearlBgTop,
                        CrystalColors.PearlBgMid,
                        CrystalColors.PearlBgBot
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
                    .size(108.dp)
                    .shadow(
                        elevation = 22.dp,
                        shape = CircleShape,
                        ambientColor = CrystalColors.MagentaPrimary.copy(alpha = 0.50f),
                        spotColor = CrystalColors.OrangePrimary.copy(alpha = 0.55f)
                    )
                    .clip(CircleShape)
                    .border(
                        width = 3.2.dp,
                        brush = Brush.sweepGradient(CrystalColors.RainbowSpectrum),
                        shape = CircleShape
                    )
            ) {
                Image(
                    painter = painterResource(id = R.drawable.ic_control_plus_clean),
                    contentDescription = "Control+ rainbow crystal emblem",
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

            CrystalCard(cornerRadius = 24.dp) {
                AuthFeatureRow(
                    icon = Icons.Filled.CloudDone,
                    title = "Verified Google Cloud Sync",
                    detail = "Works with any Gmail via native picker or browser OAuth for encrypted 2-phone sync.",
                    accentTop = CrystalColors.RubyBright,
                    accentBottom = CrystalColors.RubyDeep
                )
                Spacer(Modifier.height(12.dp))
                AuthFeatureRow(
                    icon = Icons.Filled.Explore,
                    title = "3-Layer Real Hardware GPS Map",
                    detail = "Default, Satellite, and Terrain map layers powered strictly by real Android GPS sensors.",
                    accentTop = CrystalColors.OrangeBright,
                    accentBottom = CrystalColors.OrangeDeep
                )
                Spacer(Modifier.height(12.dp))
                AuthFeatureRow(
                    icon = Icons.Filled.Download,
                    title = "Multi-Profile & .CSV / .DB Vault",
                    detail = "Add profiles, pair with 6-digit PIN sync mode, and export real .csv and SQLite .db files.",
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
                            color = CrystalColors.MagentaPrimary,
                            strokeWidth = 2.8.dp
                        )
                        Spacer(Modifier.width(12.dp))
                        Text(
                            text = if (isAutoChecking) "Checking Google session..." else "Signing in with Google...",
                            style = MaterialTheme.typography.titleMedium,
                            color = CrystalColors.InkPrimary
                        )
                    }
                } else {
                    RainbowCrystalButton(
                        text = stringResource(R.string.sign_in_with_google),
                        icon = Icons.Filled.Login,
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

                    CrystalShineButton(
                        text = "Sign in via Google Browser",
                        icon = Icons.Filled.OpenInBrowser,
                        topColor = CrystalColors.VioletBright,
                        bottomColor = CrystalColors.VioletDeep,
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
                }

                Spacer(Modifier.height(12.dp))

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(CrystalColors.GoldSoftBg)
                        .border(1.dp, CrystalColors.GoldBright.copy(alpha = 0.6f), RoundedCornerShape(14.dp))
                        .padding(10.dp)
                ) {
                    Text(
                        text = "Cloud Auth Tip: Use \"Continue with Google\" for native sign-in, or tap \"Sign in via Google Browser\" for direct Gmail login on any Android device.",
                        color = CrystalColors.GoldDeep,
                        style = MaterialTheme.typography.bodyMedium
                    )
                }

                if (!errorMessage.isNullOrBlank()) {
                    Spacer(Modifier.height(10.dp))
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(CrystalColors.RubySoftBg)
                            .border(1.dp, CrystalColors.RubyBright.copy(alpha = 0.55f), RoundedCornerShape(14.dp))
                            .padding(12.dp)
                    ) {
                        Text(
                            text = errorMessage.orEmpty(),
                            color = CrystalColors.RubyDeep,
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
        CrystalCircleThumbnail(
            initials = "",
            topColor = accentTop,
            bottomColor = accentBottom,
            icon = icon,
            size = 44.dp
        )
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
