package com.aistudio.safenest.ui.screens

import android.Manifest
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.Apps
import androidx.compose.material.icons.filled.BatteryChargingFull
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ContactPhone
import androidx.compose.material.icons.filled.Devices
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.GpsFixed
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material.icons.filled.PhonelinkLock
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Storage
import androidx.compose.material.icons.filled.Sync
import androidx.compose.material.icons.filled.TableChart
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.aistudio.safenest.BuildConfig
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.data.telemetry.RealAppUsageScanner
import com.aistudio.safenest.data.telemetry.RealDeviceTelemetry
import com.aistudio.safenest.ui.components.CrystalCard
import com.aistudio.safenest.ui.components.CrystalCircleThumbnail
import com.aistudio.safenest.ui.components.CrystalHeroCard
import com.aistudio.safenest.ui.components.CrystalShineButton
import com.aistudio.safenest.ui.components.CrystalSquareTag
import com.aistudio.safenest.ui.components.RainbowCrystalButton
import com.aistudio.safenest.ui.theme.CrystalColors
import com.aistudio.safenest.ui.theme.JetBrainsMono
import com.aistudio.safenest.ui.theme.WaterdropThemePreset

@Composable
fun SettingsScreen(
    userName: String,
    userEmail: String,
    activeDevice: ManagedDevice?,
    deviceCount: Int,
    unreadAlerts: Int,
    activeTheme: WaterdropThemePreset,
    onSelectTheme: (WaterdropThemePreset) -> Unit,
    onOpenChildMode: () -> Unit,
    onOpenAddProfile: () -> Unit,
    onOpenDevicePicker: () -> Unit,
    onOpenAlerts: () -> Unit,
    onSyncAllPhoneContacts: (ManagedDevice) -> Unit,
    onExportContactsCsv: (ManagedDevice) -> Unit,
    onExportAuditDb: (ManagedDevice) -> Unit,
    onExportFullCsv: (ManagedDevice) -> Unit,
    onSignOut: () -> Unit
) {
    val context = LocalContext.current
    var diagnostics by remember { mutableStateOf(RealDeviceTelemetry.readSecurityDiagnostics(context)) }

    // Auto-refresh permission statuses every time user returns from Android Settings
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
        diagnostics = RealDeviceTelemetry.readSecurityDiagnostics(context)
    }

    val multiPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) {
        diagnostics = RealDeviceTelemetry.readSecurityDiagnostics(context)
    }

    val contactsPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        diagnostics = RealDeviceTelemetry.readSecurityDiagnostics(context)
        if (granted && activeDevice != null) {
            onSyncAllPhoneContacts(activeDevice)
        }
    }

    val notificationsPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) {
        diagnostics = RealDeviceTelemetry.readSecurityDiagnostics(context)
    }

    val readyCount = listOf(
        diagnostics.locationPermissionGranted,
        diagnostics.gpsProviderEnabled,
        diagnostics.contactsPermissionGranted,
        diagnostics.notificationsPermissionGranted,
        diagnostics.usageAccessGranted
    ).count { it }
    val totalChecks = 5
    val readyFraction = readyCount.toFloat() / totalChecks.toFloat()

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // 1. Google Account & Cloud Workspace Hero Card
        item {
            CrystalHeroCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    CrystalCircleThumbnail(
                        initials = userName.take(2),
                        topColor = CrystalColors.WaterDropIce,
                        bottomColor = CrystalColors.WaterDropSapphire,
                        icon = Icons.Filled.AccountCircle,
                        size = 52.dp
                    )
                    Spacer(Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = userName,
                            style = MaterialTheme.typography.titleLarge,
                            color = Color.White,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = userEmail,
                            style = MaterialTheme.typography.labelMedium,
                            fontFamily = JetBrainsMono,
                            color = Color.White.copy(alpha = 0.90f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Spacer(Modifier.height(4.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            CrystalSquareTag(
                                text = "FIREBASE SYNC ON",
                                bgColor = CrystalColors.EmeraldBright.copy(alpha = 0.55f),
                                textColor = Color.White
                            )
                            CrystalSquareTag(
                                text = "$deviceCount PROFILES",
                                bgColor = Color.White.copy(alpha = 0.25f),
                                textColor = Color.White
                            )
                        }
                    }
                }

                Spacer(Modifier.height(14.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    CrystalShineButton(
                        text = "Switch Profile",
                        icon = Icons.Filled.Devices,
                        topColor = CrystalColors.WaterDropIce,
                        bottomColor = CrystalColors.WaterDropSapphire,
                        contentColor = Color.White,
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 10.dp),
                        onClick = onOpenDevicePicker,
                        modifier = Modifier.weight(1f).testTag("settings_switch_profile_btn")
                    )
                    CrystalShineButton(
                        text = "Add Profile",
                        icon = Icons.Filled.PersonAdd,
                        topColor = CrystalColors.EmeraldBright,
                        bottomColor = CrystalColors.EmeraldDeep,
                        contentColor = Color.White,
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 10.dp),
                        onClick = onOpenAddProfile,
                        modifier = Modifier.weight(1f).testTag("settings_add_profile_btn")
                    )
                }

                Spacer(Modifier.height(8.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    CrystalShineButton(
                        text = "Companion Sync",
                        icon = Icons.Filled.PhonelinkLock,
                        topColor = CrystalColors.MagentaBright,
                        bottomColor = CrystalColors.MagentaDeep,
                        contentColor = Color.White,
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 10.dp),
                        onClick = onOpenChildMode,
                        modifier = Modifier.weight(1f).testTag("settings_companion_mode_btn")
                    )
                    CrystalShineButton(
                        text = if (unreadAlerts > 0) "Alerts ($unreadAlerts)" else "Alerts",
                        icon = Icons.Filled.Notifications,
                        topColor = CrystalColors.GoldBright,
                        bottomColor = CrystalColors.GoldDeep,
                        contentColor = Color.White,
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 10.dp),
                        onClick = onOpenAlerts,
                        modifier = Modifier.weight(1f).testTag("settings_alerts_btn")
                    )
                }
            }
        }

        // 2. Live Multi-Color Waterdrop Theme Studio
        item {
            CrystalCard(cornerRadius = 24.dp) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Palette, null, tint = CrystalColors.MagentaPrimary, modifier = Modifier.size(21.dp))
                        Spacer(Modifier.width(8.dp))
                        Column {
                            Text(
                                text = "Crystal Waterdrop Theme Studio",
                                style = MaterialTheme.typography.titleMedium,
                                color = CrystalColors.InkPrimary
                            )
                            Text(
                                text = "Switch colors live across every button, pill & screen",
                                style = MaterialTheme.typography.labelSmall,
                                color = CrystalColors.InkSecondary
                            )
                        }
                    }
                }

                Spacer(Modifier.height(12.dp))

                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    WaterdropThemePreset.entries.forEach { preset ->
                        val selected = preset == activeTheme
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(18.dp))
                                .background(
                                    if (selected) preset.ice.copy(alpha = if (CrystalColors.isDark) 0.24f else 0.34f)
                                    else CrystalColors.SubSurface
                                )
                                .border(
                                    width = if (selected) 1.8.dp else 1.1.dp,
                                    color = if (selected) preset.primary else CrystalColors.CardBorderRim,
                                    shape = RoundedCornerShape(18.dp)
                                )
                                .clickable { onSelectTheme(preset) }
                                .padding(horizontal = 12.dp, vertical = 10.dp)
                                .testTag("theme_preset_${preset.name.lowercase()}"),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            // Dual-Tone Luxe/Waterdrop Color Preview Orb
                            Box(
                                modifier = Modifier
                                    .size(38.dp)
                                    .clip(CircleShape)
                                    .background(Brush.linearGradient(listOf(preset.bgTop, preset.primary, preset.bgBot)))
                                    .border(1.5.dp, Color(0xFFF3D47E), CircleShape)
                            )
                            Spacer(Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = preset.title,
                                    style = MaterialTheme.typography.titleMedium,
                                    color = CrystalColors.InkPrimary
                                )
                                Text(
                                    text = preset.subtitle,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = CrystalColors.InkSecondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            if (selected) {
                                Icon(
                                    imageVector = Icons.Filled.CheckCircle,
                                    contentDescription = "Active theme",
                                    tint = preset.primary,
                                    modifier = Modifier.size(22.dp)
                                )
                            } else {
                                CrystalSquareTag(
                                    text = "APPLY",
                                    bgColor = preset.ice.copy(alpha = 0.36f),
                                    textColor = preset.primaryDeep
                                )
                            }
                        }
                    }
                }
            }
        }

        // 3. Complete Manual Permissions & Access Setup Center (100% Real Android Status)
        item {
            CrystalCard(cornerRadius = 24.dp) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Filled.Security, null, tint = CrystalColors.EmeraldPrimary, modifier = Modifier.size(21.dp))
                        Spacer(Modifier.width(8.dp))
                        Column {
                            Text(
                                text = "Manual Permission Center",
                                style = MaterialTheme.typography.titleMedium,
                                color = CrystalColors.InkPrimary
                            )
                            Text(
                                text = "$readyCount / $totalChecks ready • Auto-updates on return",
                                style = MaterialTheme.typography.labelSmall,
                                color = CrystalColors.InkSecondary
                            )
                        }
                    }
                    CrystalShineButton(
                        text = "Refresh",
                        icon = Icons.Filled.Refresh,
                        topColor = CrystalColors.WaterDropAqua,
                        bottomColor = CrystalColors.WaterDropSapphire,
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                        onClick = { diagnostics = RealDeviceTelemetry.readSecurityDiagnostics(context) },
                        modifier = Modifier.testTag("settings_refresh_permissions_btn")
                    )
                }

                Spacer(Modifier.height(10.dp))

                // Liquid Waterdrop Readiness Progress Bar
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(10.dp)
                        .clip(RoundedCornerShape(50))
                        .background(CrystalColors.SubSurface)
                        .border(1.dp, CrystalColors.CardBorderRim, RoundedCornerShape(50))
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth(readyFraction.coerceIn(0.06f, 1f))
                            .height(10.dp)
                            .clip(RoundedCornerShape(50))
                            .background(
                                Brush.horizontalGradient(
                                    listOf(
                                        CrystalColors.WaterDropAqua,
                                        CrystalColors.EmeraldBright
                                    )
                                )
                            )
                    )
                }

                Spacer(Modifier.height(12.dp))

                // One-Tap Manual Runtime Permission Request (GPS + Contacts + Notifications)
                RainbowCrystalButton(
                    text = "Grant All Manual Permissions",
                    icon = Icons.Filled.VerifiedUser,
                    onClick = {
                        val runtimePerms = buildList {
                            add(Manifest.permission.ACCESS_FINE_LOCATION)
                            add(Manifest.permission.ACCESS_COARSE_LOCATION)
                            add(Manifest.permission.READ_CONTACTS)
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                                add(Manifest.permission.POST_NOTIFICATIONS)
                            }
                        }
                        multiPermissionLauncher.launch(runtimePerms.toTypedArray())
                    },
                    modifier = Modifier.fillMaxWidth().testTag("settings_grant_all_permissions_btn")
                )

                Spacer(Modifier.height(12.dp))

                PermissionStatusRow(
                    icon = Icons.Filled.GpsFixed,
                    title = "1. Location / GPS Access",
                    subtitle = if (diagnostics.locationPermissionGranted) "Allowed for live satellite location & zones" else "Tap Grant to allow real GPS tracking",
                    granted = diagnostics.locationPermissionGranted,
                    actionLabel = if (diagnostics.locationPermissionGranted) "GPS Menu" else "Grant",
                    onAction = {
                        if (diagnostics.locationPermissionGranted) {
                            RealDeviceTelemetry.openLocationSettings(context)
                        } else {
                            multiPermissionLauncher.launch(
                                arrayOf(
                                    Manifest.permission.ACCESS_FINE_LOCATION,
                                    Manifest.permission.ACCESS_COARSE_LOCATION
                                )
                            )
                        }
                    }
                )

                Spacer(Modifier.height(8.dp))

                PermissionStatusRow(
                    icon = Icons.Filled.LocationOn,
                    title = "2. Phone GPS Hardware Switch",
                    subtitle = if (diagnostics.gpsProviderEnabled) "Phone Location / GPS sensor is ON" else "Turn ON Location toggle in Android Settings",
                    granted = diagnostics.gpsProviderEnabled,
                    actionLabel = if (diagnostics.gpsProviderEnabled) "Open" else "Turn On",
                    onAction = { RealDeviceTelemetry.openLocationSettings(context) }
                )

                Spacer(Modifier.height(8.dp))

                PermissionStatusRow(
                    icon = Icons.Filled.ContactPhone,
                    title = "3. Phonebook Contacts Access",
                    subtitle = if (diagnostics.contactsPermissionGranted) {
                        "Allowed — tap Sync to upload up to 100 real contacts"
                    } else {
                        "Tap Grant to manually allow real phonebook sync"
                    },
                    granted = diagnostics.contactsPermissionGranted,
                    actionLabel = when {
                        !diagnostics.contactsPermissionGranted -> "Grant"
                        activeDevice != null -> "Sync Now"
                        else -> "App Info"
                    },
                    onAction = {
                        if (!diagnostics.contactsPermissionGranted) {
                            contactsPermissionLauncher.launch(Manifest.permission.READ_CONTACTS)
                        } else if (activeDevice != null) {
                            onSyncAllPhoneContacts(activeDevice)
                        } else {
                            RealDeviceTelemetry.openAppDetailsSettings(context)
                        }
                    }
                )

                Spacer(Modifier.height(8.dp))

                PermissionStatusRow(
                    icon = Icons.Filled.NotificationsActive,
                    title = "4. Safety Alerts & Notifications",
                    subtitle = if (diagnostics.notificationsPermissionGranted) "Enabled for SOS, geofence & battery alerts" else "Tap Grant to receive live safety notifications",
                    granted = diagnostics.notificationsPermissionGranted,
                    actionLabel = if (diagnostics.notificationsPermissionGranted) "Settings" else "Grant",
                    onAction = {
                        if (!diagnostics.notificationsPermissionGranted && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            notificationsPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                        } else {
                            RealDeviceTelemetry.openNotificationSettings(context)
                        }
                    }
                )

                Spacer(Modifier.height(8.dp))

                PermissionStatusRow(
                    icon = Icons.Filled.Apps,
                    title = "5. Usage Access (Screen Time)",
                    subtitle = if (diagnostics.usageAccessGranted) "Active — scanning real installed app minutes" else "Open Usage Access & toggle Control+ ON",
                    granted = diagnostics.usageAccessGranted,
                    actionLabel = if (diagnostics.usageAccessGranted) "Open" else "Enable",
                    onAction = { RealAppUsageScanner.openUsageAccessSettings(context) }
                )

                Spacer(Modifier.height(8.dp))

                PermissionStatusRow(
                    icon = Icons.Filled.BatteryChargingFull,
                    title = "6. Battery & Background Sync",
                    subtitle = "Set Control+ to Unrestricted so GPS sync stays reliable",
                    granted = true,
                    badgeOverride = "MANUAL",
                    actionLabel = "Battery",
                    onAction = { RealDeviceTelemetry.openBatterySettings(context) }
                )

                Spacer(Modifier.height(8.dp))

                PermissionStatusRow(
                    icon = Icons.Filled.Settings,
                    title = "7. Android App Info & Export",
                    subtitle = ".CSV & SQLite .DB exports use Android Save Picker (ready now)",
                    granted = true,
                    badgeOverride = "READY",
                    actionLabel = "App Info",
                    onAction = { RealDeviceTelemetry.openAppDetailsSettings(context) }
                )
            }
        }

        // 4. Quick Data Export Vault Shortcut
        if (activeDevice != null) {
            item {
                CrystalCard(cornerRadius = 24.dp) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Storage, null, tint = CrystalColors.OrangePrimary, modifier = Modifier.size(20.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "Direct Export (${activeDevice.profileName})",
                            style = MaterialTheme.typography.titleMedium,
                            color = CrystalColors.InkPrimary
                        )
                    }
                    Spacer(Modifier.height(10.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        CrystalShineButton(
                            text = "Contacts .CSV",
                            icon = Icons.Filled.TableChart,
                            topColor = CrystalColors.EmeraldBright,
                            bottomColor = CrystalColors.EmeraldDeep,
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 10.dp),
                            onClick = { onExportContactsCsv(activeDevice) },
                            modifier = Modifier.weight(1f)
                        )
                        CrystalShineButton(
                            text = "Audit .DB",
                            icon = Icons.Filled.Storage,
                            topColor = CrystalColors.OrangeBright,
                            bottomColor = CrystalColors.OrangeDeep,
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 10.dp),
                            onClick = { onExportAuditDb(activeDevice) },
                            modifier = Modifier.weight(1f)
                        )
                    }
                    Spacer(Modifier.height(8.dp))
                    RainbowCrystalButton(
                        text = "Export Full Calls & Apps Report (.CSV)",
                        icon = Icons.Filled.Download,
                        onClick = { onExportFullCsv(activeDevice) },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        }

        // 5. App Version, Build Info & Sign Out
        item {
            CrystalCard(cornerRadius = 24.dp) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Info, null, tint = CrystalColors.VioletPrimary, modifier = Modifier.size(20.dp))
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = "App Version & Cloud Diagnostics",
                        style = MaterialTheme.typography.titleMedium,
                        color = CrystalColors.InkPrimary
                    )
                }
                Spacer(Modifier.height(10.dp))
                AppMetaRow("App Version", "v${BuildConfig.VERSION_NAME} (Build ${BuildConfig.VERSION_CODE})")
                AppMetaRow("Package ID", BuildConfig.APPLICATION_ID)
                AppMetaRow("Device", "${Build.MANUFACTURER.replaceFirstChar { it.uppercase() }} ${Build.MODEL}")
                AppMetaRow("Android OS", "Android ${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT})")
                AppMetaRow("Cloud Backend", "Google Firebase Auth + Firestore")

                Spacer(Modifier.height(14.dp))

                CrystalShineButton(
                    text = "Sign Out of Google Account",
                    icon = Icons.AutoMirrored.Filled.Logout,
                    topColor = CrystalColors.RubyBright,
                    bottomColor = CrystalColors.RubyDeep,
                    onClick = onSignOut,
                    modifier = Modifier.fillMaxWidth().testTag("settings_sign_out_btn")
                )
            }
        }
    }
}

@Composable
private fun PermissionStatusRow(
    icon: ImageVector,
    title: String,
    subtitle: String,
    granted: Boolean,
    actionLabel: String,
    badgeOverride: String? = null,
    onAction: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(CrystalColors.SubSurface)
            .border(
                1.dp,
                if (granted) CrystalColors.EmeraldBright.copy(alpha = 0.55f) else CrystalColors.GoldBright.copy(alpha = 0.55f),
                RoundedCornerShape(16.dp)
            )
            .padding(10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        CrystalCircleThumbnail(
            initials = "",
            topColor = if (granted) CrystalColors.EmeraldBright else CrystalColors.GoldBright,
            bottomColor = if (granted) CrystalColors.EmeraldDeep else CrystalColors.GoldDeep,
            icon = icon,
            size = 40.dp
        )
        Spacer(Modifier.width(10.dp))
        Column(modifier = Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleMedium,
                    color = CrystalColors.InkPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f, fill = false)
                )
                CrystalSquareTag(
                    text = badgeOverride ?: if (granted) "ON" else "OFF",
                    bgColor = if (granted) CrystalColors.EmeraldSoftBg else CrystalColors.GoldSoftBg,
                    textColor = if (granted) CrystalColors.EmeraldDeep else CrystalColors.GoldDeep
                )
            }
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodyMedium,
                color = CrystalColors.InkSecondary,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
        }
        Spacer(Modifier.width(8.dp))
        CrystalShineButton(
            text = actionLabel,
            topColor = if (granted) CrystalColors.WaterDropAqua else CrystalColors.OrangeBright,
            bottomColor = if (granted) CrystalColors.WaterDropSapphire else CrystalColors.OrangeDeep,
            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
            onClick = onAction
        )
    }
}

@Composable
private fun AppMetaRow(label: String, value: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(text = label, style = MaterialTheme.typography.bodyMedium, color = CrystalColors.InkSecondary)
        Spacer(Modifier.width(8.dp))
        Text(
            text = value,
            style = MaterialTheme.typography.labelMedium,
            fontFamily = JetBrainsMono,
            color = CrystalColors.InkPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}
