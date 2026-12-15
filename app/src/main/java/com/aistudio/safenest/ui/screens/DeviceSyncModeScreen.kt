package com.aistudio.safenest.ui.screens

import android.Manifest
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.BatteryChargingFull
import androidx.compose.material.icons.filled.BatteryStd
import androidx.compose.material.icons.filled.Block
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.CloudDone
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.GpsFixed
import androidx.compose.material.icons.filled.Key
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.PhonelinkLock
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Sync
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material.icons.filled.Wifi
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.aistudio.safenest.data.model.GeofenceZone
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.data.telemetry.DeviceAlarmPlayer
import com.aistudio.safenest.data.telemetry.RealDeviceTelemetry
import com.aistudio.safenest.data.telemetry.RealGpsFix
import com.aistudio.safenest.data.telemetry.SyncModeState
import com.aistudio.safenest.ui.components.CrystalCard
import com.aistudio.safenest.ui.components.CrystalCircleThumbnail
import com.aistudio.safenest.ui.components.CrystalHeroCard
import com.aistudio.safenest.ui.components.CrystalShineButton
import com.aistudio.safenest.ui.components.CrystalSquareTag
import com.aistudio.safenest.ui.components.RainbowCrystalButton
import com.aistudio.safenest.ui.theme.CrystalColors
import com.aistudio.safenest.ui.theme.JetBrainsMono
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun PairDeviceSyncDialog(
    activeDevice: ManagedDevice?,
    allDevices: List<ManagedDevice>,
    onActivateDeviceSyncMode: (ManagedDevice, String, String) -> Unit,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val activeCode = remember(activeDevice) {
        activeDevice?.let { RealDeviceTelemetry.pairingCodeFor(it) } ?: ""
    }
    var enteredCode by remember(activeCode) { mutableStateOf(activeCode) }
    var adminPin by remember { mutableStateOf("") }
    var confirmPin by remember { mutableStateOf("") }
    var copiedNotice by remember { mutableStateOf(false) }
    var validationError by remember { mutableStateOf<String?>(null) }

    val matchedDevice = remember(enteredCode, allDevices) {
        val clean = enteredCode.filter { it.isDigit() }
        if (clean.length == 6) {
            allDevices.firstOrNull { RealDeviceTelemetry.pairingCodeFor(it) == clean }
        } else null
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.QrCode2, null, tint = CrystalColors.MagentaPrimary, modifier = Modifier.size(22.dp))
                Spacer(Modifier.width(8.dp))
                Text("6-Digit Live Device Pairing", fontWeight = FontWeight.ExtraBold, color = CrystalColors.InkPrimary)
            }
        },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (activeDevice != null) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(18.dp))
                            .background(Brush.linearGradient(CrystalColors.RainbowHeroGradient))
                            .border(1.4.dp, Color.White.copy(alpha = 0.72f), RoundedCornerShape(18.dp))
                            .padding(14.dp)
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                            Text(
                                text = "PAIRING CODE FOR ${activeDevice.profileName.uppercase()}",
                                style = MaterialTheme.typography.labelSmall,
                                color = Color.White.copy(alpha = 0.90f),
                                fontWeight = FontWeight.Bold
                            )
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = RealDeviceTelemetry.formatPairingCode(activeCode),
                                fontFamily = JetBrainsMono,
                                fontSize = 30.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = Color.White,
                                letterSpacing = 3.sp
                            )
                            Spacer(Modifier.height(8.dp))
                            CrystalShineButton(
                                text = if (copiedNotice) "Code Copied!" else "Copy 6-Digit Code",
                                icon = if (copiedNotice) Icons.Filled.CheckCircle else Icons.Filled.ContentCopy,
                                topColor = CrystalColors.EmeraldBright,
                                bottomColor = CrystalColors.EmeraldDeep,
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                                onClick = {
                                    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                                    cm?.setPrimaryClip(ClipData.newPlainText("Control+ Pairing Code", activeCode))
                                    copiedNotice = true
                                }
                            )
                        }
                    }
                }

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(CrystalColors.MagentaSoftBg)
                        .border(
                            1.dp,
                            CrystalColors.MagentaBright.copy(alpha = 0.45f),
                            RoundedCornerShape(14.dp)
                        )
                        .padding(10.dp)
                ) {
                    Text(
                        text = "2-Phone Cloud Sync: Install Control+ on the second phone, sign in with this Google account, enter this 6-digit code, set an Admin PIN, and allow GPS permission.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = CrystalColors.MagentaDeep
                    )
                }

                Text(
                    text = "Activate PIN-Locked Device Sync on THIS Phone",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = CrystalColors.InkPrimary
                )

                OutlinedTextField(
                    value = enteredCode,
                    onValueChange = {
                        enteredCode = it.filter { ch -> ch.isDigit() }.take(6)
                        validationError = null
                    },
                    label = { Text("Enter 6-Digit Pairing Code") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().testTag("pairing_code_input")
                )

                if (matchedDevice != null) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.CheckCircle, null, tint = CrystalColors.EmeraldDeep, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = "Matched Profile: ${matchedDevice.profileName} (${matchedDevice.deviceModel})",
                            style = MaterialTheme.typography.labelMedium,
                            color = CrystalColors.EmeraldDeep,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }

                OutlinedTextField(
                    value = adminPin,
                    onValueChange = {
                        adminPin = it.filter { ch -> ch.isDigit() }.take(6)
                        validationError = null
                    },
                    label = { Text("Set Admin Unlock PIN (4-6 digits)") },
                    singleLine = true,
                    visualTransformation = PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().testTag("admin_pin_input")
                )

                OutlinedTextField(
                    value = confirmPin,
                    onValueChange = {
                        confirmPin = it.filter { ch -> ch.isDigit() }.take(6)
                        validationError = null
                    },
                    label = { Text("Confirm Admin PIN") },
                    singleLine = true,
                    visualTransformation = PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().testTag("confirm_admin_pin_input")
                )

                if (!validationError.isNullOrBlank()) {
                    Text(
                        text = validationError.orEmpty(),
                        style = MaterialTheme.typography.bodyMedium,
                        color = CrystalColors.RubyDeep,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        },
        confirmButton = {
            CrystalShineButton(
                text = "Start PIN Sync",
                icon = Icons.Filled.PhonelinkLock,
                topColor = CrystalColors.EmeraldBright,
                bottomColor = CrystalColors.EmeraldDeep,
                onClick = {
                    val target = matchedDevice
                    when {
                        target == null -> validationError = "Enter a valid 6-digit code from your profiles list."
                        adminPin.length < 4 -> validationError = "Admin PIN must be at least 4 digits."
                        adminPin != confirmPin -> validationError = "Both PIN entries must match."
                        else -> onActivateDeviceSyncMode(target, enteredCode, adminPin)
                    }
                },
                modifier = Modifier.testTag("activate_sync_mode_btn")
            )
        },
        dismissButton = {
            CrystalShineButton(
                text = "Close",
                topColor = CrystalColors.QuartzBright,
                bottomColor = CrystalColors.QuartzDeep,
                onClick = onDismiss
            )
        }
    )
}

@Composable
fun DeviceSyncModeScreen(
    syncState: SyncModeState,
    pairedDevice: ManagedDevice?,
    geofences: List<GeofenceZone>,
    isCloudConnected: Boolean,
    onSyncRealFix: (ManagedDevice, RealGpsFix) -> Unit,
    onVerifyPinAndUnlock: (String) -> Boolean
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var hasLocationPerm by remember { mutableStateOf(RealDeviceTelemetry.hasLocationPermission(context)) }
    var lastFix by remember { mutableStateOf<RealGpsFix?>(null) }
    var syncCount by remember { mutableIntStateOf(0) }
    var lastSyncTime by remember { mutableStateOf("Waiting for GPS...") }
    var gpsStatusText by remember { mutableStateOf("Ready to acquire real GPS signal") }
    var showPinDialog by remember { mutableStateOf(false) }

    val hwStatus = remember(syncCount, pairedDevice?.battery) {
        RealDeviceTelemetry.readHardwareStatus(context)
    }
    val timeFmt = remember { SimpleDateFormat("hh:mm:ss a", Locale.getDefault()) }

    val locationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        val granted = grants[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            grants[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        hasLocationPerm = granted || RealDeviceTelemetry.hasLocationPermission(context)
        if (!hasLocationPerm) {
            gpsStatusText = "Location permission denied — tap Enable Real GPS to allow tracking"
        }
    }

    BackHandler(enabled = true) {
        showPinDialog = true
    }

    // Real audible alarm playback when Controller triggers "Ring Alarm"
    val alarmPlayer = remember(context) { DeviceAlarmPlayer(context) }
    val isAlarmRinging = pairedDevice?.alarmRinging == true
    LaunchedEffect(isAlarmRinging) {
        if (isAlarmRinging) alarmPlayer.start() else alarmPlayer.stop()
    }
    DisposableEffect(Unit) {
        onDispose { alarmPlayer.stop() }
    }

    // Continuous real hardware GPS stream -> live Firebase push
    LaunchedEffect(hasLocationPerm, pairedDevice?.id) {
        val target = pairedDevice ?: return@LaunchedEffect
        if (!hasLocationPerm) return@LaunchedEffect
        gpsStatusText = "Live GPS listener active (Hardware LocationManager)"
        RealDeviceTelemetry.observeRealGpsFixes(context, minTimeMs = 7_000L, minDistanceMeters = 8f)
            .catch { err ->
                gpsStatusText = "GPS sensor notice: ${err.localizedMessage ?: "Enable phone Location"}"
            }
            .collect { fix ->
                lastFix = fix
                syncCount++
                lastSyncTime = timeFmt.format(Date(System.currentTimeMillis()))
                gpsStatusText = "Live GPS fix via ${fix.provider.uppercase()} (±${fix.accuracyMeters}m)"
                onSyncRealFix(target, fix)
            }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    if (pairedDevice?.screenLocked == true) {
                        listOf(CrystalColors.RubyPrimary, CrystalColors.MagentaDeep, CrystalColors.VioletDeep)
                    } else {
                        listOf(CrystalColors.PearlBgTop, CrystalColors.PearlBgMid, CrystalColors.PearlBgBot)
                    }
                )
            )
            .safeDrawingPadding()
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = 600.dp)
                .align(Alignment.TopCenter)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 20.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            if (isAlarmRinging) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(20.dp))
                        .background(Brush.linearGradient(listOf(CrystalColors.RubyBright, CrystalColors.OrangeDeep)))
                        .border(2.dp, Color.White, RoundedCornerShape(20.dp))
                        .padding(16.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.NotificationsActive, null, tint = Color.White, modifier = Modifier.size(30.dp))
                        Spacer(Modifier.width(12.dp))
                        Column {
                            Text(
                                text = "REMOTE ALARM TRIGGERED",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.ExtraBold,
                                color = Color.White
                            )
                            Text(
                                text = "Controller triggered an audible alert. Stop from Controller or unlock with Admin PIN.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = Color.White.copy(alpha = 0.92f)
                            )
                        }
                    }
                }
            }

            if (pairedDevice?.screenLocked == true) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(20.dp))
                        .background(Color.White.copy(alpha = 0.18f))
                        .border(1.6.dp, Color.White.copy(alpha = 0.72f), RoundedCornerShape(20.dp))
                        .padding(18.dp)
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                        CrystalCircleThumbnail(
                            initials = "",
                            topColor = CrystalColors.GoldBright,
                            bottomColor = CrystalColors.RubyDeep,
                            icon = Icons.Filled.Lock,
                            size = 56.dp
                        )
                        Spacer(Modifier.height(10.dp))
                        Text(
                            text = "Device Locked by Control+",
                            style = MaterialTheme.typography.headlineSmall,
                            color = Color.White,
                            fontWeight = FontWeight.ExtraBold
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "Active Mode: ${pairedDevice.activeMode.label} • Real GPS telemetry stays active.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = Color.White.copy(alpha = 0.90f),
                            textAlign = TextAlign.Center
                        )
                    }
                }
            }

            CrystalHeroCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    CrystalCircleThumbnail(
                        initials = "",
                        topColor = CrystalColors.EmeraldBright,
                        bottomColor = CrystalColors.EmeraldDeep,
                        icon = Icons.Filled.Shield,
                        size = 54.dp
                    )
                    Spacer(Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Device Sync Mode Active",
                            style = MaterialTheme.typography.titleLarge,
                            color = Color.White
                        )
                        Text(
                            text = "Profile: ${pairedDevice?.profileName ?: syncState.pairedProfileName}",
                            style = MaterialTheme.typography.bodyMedium,
                            color = Color.White.copy(alpha = 0.92f)
                        )
                        Spacer(Modifier.height(6.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            CrystalSquareTag(
                                text = if (isCloudConnected) "FIREBASE LIVE" else "LOCAL SYNC",
                                bgColor = CrystalColors.EmeraldBright.copy(alpha = 0.34f),
                                textColor = Color.White
                            )
                            CrystalSquareTag(
                                text = "PIN PROTECTED",
                                bgColor = Color.White.copy(alpha = 0.24f),
                                textColor = Color.White
                            )
                        }
                    }
                }

                Spacer(Modifier.height(14.dp))

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(Color.White.copy(alpha = 0.16f))
                        .padding(12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            if (hwStatus.isCharging) Icons.Filled.BatteryChargingFull else Icons.Filled.BatteryStd,
                            null,
                            tint = Color.White,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(Modifier.width(5.dp))
                        Text("${hwStatus.batteryPercent}%", color = Color.White, fontFamily = JetBrainsMono, fontWeight = FontWeight.Bold)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Wifi, null, tint = CrystalColors.GoldBright, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(5.dp))
                        Text(hwStatus.networkType, color = Color.White, fontFamily = JetBrainsMono, fontWeight = FontWeight.Bold)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.CloudDone, null, tint = CrystalColors.EmeraldBright, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(5.dp))
                        Text("$syncCount syncs", color = Color.White, fontFamily = JetBrainsMono, fontWeight = FontWeight.Bold)
                    }
                }
            }

            CrystalCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.GpsFixed, null, tint = CrystalColors.OrangePrimary, modifier = Modifier.size(20.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "Real Hardware GPS Telemetry",
                            style = MaterialTheme.typography.titleMedium,
                            color = CrystalColors.InkPrimary
                        )
                    }
                    CrystalSquareTag(
                        text = if (hasLocationPerm) "GPS ON" else "NEED PERM",
                        bgColor = if (hasLocationPerm) CrystalColors.EmeraldSoftBg else CrystalColors.RubySoftBg,
                        textColor = if (hasLocationPerm) CrystalColors.EmeraldDeep else CrystalColors.RubyDeep
                    )
                }

                Spacer(Modifier.height(10.dp))

                Text(
                    text = gpsStatusText,
                    style = MaterialTheme.typography.bodyMedium,
                    color = CrystalColors.InkSecondary
                )

                Spacer(Modifier.height(8.dp))

                val latShow = lastFix?.lat ?: pairedDevice?.lat?.takeIf { it != 0.0 }
                val lngShow = lastFix?.lng ?: pairedDevice?.lng?.takeIf { it != 0.0 }
                if (latShow != null && lngShow != null) {
                    Text(
                        text = "LAT ${String.format(Locale.US, "%.5f", latShow)}  •  LNG ${String.format(Locale.US, "%.5f", lngShow)}",
                        style = MaterialTheme.typography.labelLarge,
                        fontFamily = JetBrainsMono,
                        color = CrystalColors.MagentaDeep
                    )
                    Text(
                        text = "${pairedDevice?.locationLabel ?: "Acquiring street name..."} • Last push: $lastSyncTime",
                        style = MaterialTheme.typography.labelSmall,
                        color = CrystalColors.InkSecondary
                    )
                }

                Spacer(Modifier.height(12.dp))

                if (!hasLocationPerm) {
                    RainbowCrystalButton(
                        text = "Enable Real GPS Permission",
                        icon = Icons.Filled.GpsFixed,
                        onClick = {
                            locationPermissionLauncher.launch(
                                arrayOf(
                                    Manifest.permission.ACCESS_FINE_LOCATION,
                                    Manifest.permission.ACCESS_COARSE_LOCATION
                                )
                            )
                        },
                        modifier = Modifier.fillMaxWidth().testTag("sync_grant_gps_btn")
                    )
                } else {
                    CrystalShineButton(
                        text = "Push Real GPS to Server Now",
                        icon = Icons.Filled.Sync,
                        topColor = CrystalColors.EmeraldBright,
                        bottomColor = CrystalColors.EmeraldDeep,
                        onClick = {
                            val target = pairedDevice ?: return@CrystalShineButton
                            gpsStatusText = "Acquiring live satellite GPS fix..."
                            scope.launch {
                                val fix = RealDeviceTelemetry.requestSingleRealFix(context)
                                if (fix != null) {
                                    lastFix = fix
                                    syncCount++
                                    lastSyncTime = timeFmt.format(Date(System.currentTimeMillis()))
                                    gpsStatusText = "Synced real fix via ${fix.provider.uppercase()} (±${fix.accuracyMeters}m)"
                                    onSyncRealFix(target, fix)
                                } else {
                                    gpsStatusText = "Turn ON phone GPS/Location in Android Quick Settings, then retry."
                                }
                            }
                        },
                        modifier = Modifier.fillMaxWidth().testTag("sync_push_gps_now_btn")
                    )
                }
            }

            // Live Synced Rules & Blocked Apps from Controller
            if (pairedDevice != null) {
                val blockedApps = pairedDevice.apps.filter { it.blocked }
                CrystalCard {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Block, null, tint = CrystalColors.RubyPrimary, modifier = Modifier.size(19.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "Active Synced Policies (${pairedDevice.activeMode.label})",
                            style = MaterialTheme.typography.titleMedium,
                            color = CrystalColors.InkPrimary
                        )
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "Daily Limit: ${pairedDevice.dailyScreenTimeLimitMin}m • Active Geofences: ${geofences.count { it.active }} • Blocked Apps: ${blockedApps.size}",
                        style = MaterialTheme.typography.bodyMedium,
                        color = CrystalColors.InkSecondary
                    )
                    if (blockedApps.isNotEmpty()) {
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "Restricted: ${blockedApps.joinToString(", ") { it.appName }}",
                            style = MaterialTheme.typography.labelMedium,
                            color = CrystalColors.RubyDeep
                        )
                    }
                }
            }

            CrystalCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Warning, null, tint = CrystalColors.GoldDeep, modifier = Modifier.size(19.dp))
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = "Transparent Device Sync — PIN Protected",
                        style = MaterialTheme.typography.titleMedium,
                        color = CrystalColors.InkPrimary
                    )
                }
                Spacer(Modifier.height(6.dp))
                Text(
                    text = "Only the Admin PIN can exit Device Sync Mode or alter sync settings on this phone.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = CrystalColors.InkSecondary
                )
                Spacer(Modifier.height(12.dp))
                CrystalShineButton(
                    text = "Unlock Admin Console (Enter PIN)",
                    icon = Icons.Filled.Key,
                    topColor = CrystalColors.VioletBright,
                    bottomColor = CrystalColors.VioletDeep,
                    onClick = { showPinDialog = true },
                    modifier = Modifier.fillMaxWidth().testTag("unlock_sync_mode_btn")
                )
            }
        }
    }

    if (showPinDialog) {
        var attempt by remember { mutableStateOf("") }
        var pinError by remember { mutableStateOf<String?>(null) }

        AlertDialog(
            onDismissRequest = { showPinDialog = false },
            title = { Text("Enter Admin PIN", fontWeight = FontWeight.ExtraBold, color = CrystalColors.InkPrimary) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "Enter your Admin PIN to exit PIN-Locked Device Sync Mode.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = CrystalColors.InkSecondary
                    )
                    OutlinedTextField(
                        value = attempt,
                        onValueChange = {
                            attempt = it.filter { ch -> ch.isDigit() }.take(6)
                            pinError = null
                        },
                        label = { Text("Admin PIN") },
                        singleLine = true,
                        visualTransformation = PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth().testTag("unlock_pin_input")
                    )
                    if (!pinError.isNullOrBlank()) {
                        Text(pinError.orEmpty(), color = CrystalColors.RubyDeep, style = MaterialTheme.typography.bodyMedium)
                    }
                }
            },
            confirmButton = {
                CrystalShineButton(
                    text = "Verify & Unlock",
                    icon = Icons.Filled.CheckCircle,
                    topColor = CrystalColors.EmeraldBright,
                    bottomColor = CrystalColors.EmeraldDeep,
                    onClick = {
                        if (onVerifyPinAndUnlock(attempt)) {
                            showPinDialog = false
                        } else {
                            pinError = "Incorrect Admin PIN. Try again."
                        }
                    },
                    modifier = Modifier.testTag("confirm_unlock_pin_btn")
                )
            },
            dismissButton = {
                CrystalShineButton(
                    text = "Cancel",
                    topColor = CrystalColors.QuartzBright,
                    bottomColor = CrystalColors.QuartzDeep,
                    onClick = { showPinDialog = false }
                )
            }
        )
    }
}
