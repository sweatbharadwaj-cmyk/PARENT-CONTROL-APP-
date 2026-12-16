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
import androidx.compose.material.icons.filled.Apps
import androidx.compose.material.icons.filled.BatteryChargingFull
import androidx.compose.material.icons.filled.BatteryStd
import androidx.compose.material.icons.filled.Bedtime
import androidx.compose.material.icons.filled.Block
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.CloudDone
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.GpsFixed
import androidx.compose.material.icons.filled.Key
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PhonelinkLock
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Public
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Sync
import androidx.compose.material.icons.filled.Timer
import androidx.compose.material.icons.filled.VerifiedUser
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
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.aistudio.safenest.data.model.DeviceRestrictions
import com.aistudio.safenest.data.model.GeofenceZone
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.data.model.SafetyAlert
import com.aistudio.safenest.data.telemetry.DeviceAlarmPlayer
import com.aistudio.safenest.data.telemetry.MotionSample
import com.aistudio.safenest.data.telemetry.RealAppUsageScanner
import com.aistudio.safenest.data.telemetry.RealDeviceTelemetry
import com.aistudio.safenest.data.telemetry.RealGpsFix
import com.aistudio.safenest.data.telemetry.SafetyNotificationHelper
import com.aistudio.safenest.data.telemetry.SyncModeState
import com.aistudio.safenest.ui.components.CrystalCard
import com.aistudio.safenest.ui.components.CrystalCircleThumbnail
import com.aistudio.safenest.ui.components.CrystalHeroCard
import com.aistudio.safenest.ui.components.CrystalShineButton
import com.aistudio.safenest.ui.components.CrystalSquareTag
import com.aistudio.safenest.ui.components.RainbowCrystalButton
import com.aistudio.safenest.ui.components.WaterdropAmbientBackdrop
import com.aistudio.safenest.ui.components.WaterdropPill
import com.aistudio.safenest.ui.theme.CrystalColors
import com.aistudio.safenest.ui.theme.JetBrainsMono
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Calendar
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
        containerColor = CrystalColors.DialogSurface,
        shape = RoundedCornerShape(26.dp),
        title = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.QrCode2, null, tint = CrystalColors.WaterDropAqua, modifier = Modifier.size(22.dp))
                Spacer(Modifier.width(8.dp))
                Text("6-Digit Device Pairing", fontWeight = FontWeight.ExtraBold, color = CrystalColors.InkPrimary)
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
                            .clip(RoundedCornerShape(20.dp))
                            .background(Brush.linearGradient(CrystalColors.RainbowHeroGradient))
                            .border(1.4.dp, Color.White.copy(alpha = 0.85f), RoundedCornerShape(20.dp))
                            .padding(14.dp)
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                            Text(
                                text = "PAIRING CODE FOR ${activeDevice.profileName.uppercase()}",
                                style = MaterialTheme.typography.labelSmall,
                                color = Color.White.copy(alpha = 0.92f),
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
                                topColor = Color.White,
                                bottomColor = CrystalColors.WaterDropIce,
                                contentColor = CrystalColors.InkPrimary,
                                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 7.dp),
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
                        .border(1.dp, Color.White.copy(alpha = 0.80f), RoundedCornerShape(14.dp))
                        .padding(10.dp)
                ) {
                    Text(
                        text = "Dual-Device Cloud Sync: Install Control+ on the second Android phone, sign in with the same Google account, enter this 6-digit code, set an Admin PIN, and grant Location + Usage Access.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = CrystalColors.InkPrimary
                    )
                }

                Text(
                    text = "Switch THIS Phone into PIN-Locked Companion Sync Mode",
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
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier.fillMaxWidth().testTag("pairing_code_input")
                )

                if (matchedDevice != null) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.CheckCircle, null, tint = CrystalColors.TextEmerald, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = "Matched Profile: ${matchedDevice.profileName} (${matchedDevice.deviceModel})",
                            style = MaterialTheme.typography.labelMedium,
                            color = CrystalColors.TextEmerald,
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
                    shape = RoundedCornerShape(16.dp),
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
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier.fillMaxWidth().testTag("confirm_admin_pin_input")
                )

                if (!validationError.isNullOrBlank()) {
                    Text(
                        text = validationError.orEmpty(),
                        style = MaterialTheme.typography.bodyMedium,
                        color = CrystalColors.TextRuby,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        },
        confirmButton = {
            RainbowCrystalButton(
                text = "Start Companion Sync",
                icon = Icons.Filled.PhonelinkLock,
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

/**
 * Full-Power Native Android Companion Sync & Live Telemetry Screen.
 * Runs continuous real GPS streaming, real UsageStatsManager app usage sync,
 * bi-directional Admin remote lock/alarm/locate-ping/message commands, one-tap SOS Panic,
 * Safe Check-In, Bedtime & Focus Schedule indicators, Pomodoro Timer, Safe URL Checker, and Hardware Diagnostics.
 */
@Composable
fun DeviceSyncModeScreen(
    syncState: SyncModeState,
    pairedDevice: ManagedDevice?,
    geofences: List<GeofenceZone>,
    alerts: List<SafetyAlert>,
    isCloudConnected: Boolean,
    onSyncRealFix: (ManagedDevice, RealGpsFix, String) -> Unit,
    onSyncRealApps: (ManagedDevice, Boolean) -> Unit,
    onClearLocatePing: (ManagedDevice) -> Unit,
    onSendDeviceSos: (ManagedDevice, String) -> Unit,
    onSendDeviceCheckIn: (ManagedDevice) -> Unit,
    onAcknowledgeAlert: (String) -> Unit,
    onVerifyPinAndUnlock: (String) -> Boolean
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var hasLocationPerm by remember { mutableStateOf(RealDeviceTelemetry.hasLocationPermission(context)) }
    var diagnostics by remember { mutableStateOf(RealDeviceTelemetry.readSecurityDiagnostics(context)) }
    var lastFix by remember { mutableStateOf<RealGpsFix?>(null) }
    var syncCount by remember { mutableIntStateOf(0) }
    var lastSyncTime by remember { mutableStateOf("Waiting for GPS...") }
    var gpsStatusText by remember { mutableStateOf("Ready to acquire live GPS signal") }
    var showPinDialog by remember { mutableStateOf(false) }

    // SOS quick reason pills
    var sosReason by remember { mutableStateOf("Need Pickup Now") }
    var sosNotice by remember { mutableStateOf<String?>(null) }

    // Real Focus / Study Pomodoro Timer
    var focusDurationMin by remember { mutableIntStateOf(25) }
    var focusRemainingSec by remember { mutableIntStateOf(25 * 60) }
    var focusRunning by remember { mutableStateOf(false) }
    var completedSessions by remember { mutableIntStateOf(0) }

    // Real Acutis-Style Safe Web URL Checker
    var urlCheckInput by remember { mutableStateOf("") }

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
        diagnostics = RealDeviceTelemetry.readSecurityDiagnostics(context)
        if (!hasLocationPerm) {
            gpsStatusText = "Location permission denied — tap Enable Real GPS to allow tracking"
        }
    }

    BackHandler(enabled = true) {
        showPinDialog = true
    }

    // Real audible alarm + vibration playback when Parent triggers "Ring Alarm"
    val alarmPlayer = remember(context) { DeviceAlarmPlayer(context) }
    val isAlarmRinging = pairedDevice?.alarmRinging == true
    LaunchedEffect(isAlarmRinging) {
        if (isAlarmRinging) alarmPlayer.start() else alarmPlayer.stop()
    }
    DisposableEffect(Unit) {
        onDispose { alarmPlayer.stop() }
    }

    // Bi-directional Remote Locate Ping: immediately respond when Parent taps "Locate Ping"
    val locatePingActive = pairedDevice?.ambientAudioActive == true
    LaunchedEffect(locatePingActive, pairedDevice?.id) {
        val target = pairedDevice ?: return@LaunchedEffect
        if (locatePingActive) {
            alarmPlayer.pulseShort()
            gpsStatusText = "Admin requested instant locate ping — acquiring GPS..."
            val fix = RealDeviceTelemetry.requestSingleRealFix(context)
            if (fix != null) {
                lastFix = fix
                syncCount++
                lastSyncTime = timeFmt.format(Date(System.currentTimeMillis()))
                onSyncRealFix(target, fix, "Remote Locate Ping")
            }
            onSyncRealApps(target, false)
            onClearLocatePing(target)
        }
    }

    // Continuous real hardware GPS stream -> live Firebase push
    LaunchedEffect(hasLocationPerm, pairedDevice?.id) {
        val target = pairedDevice ?: return@LaunchedEffect
        if (!hasLocationPerm) return@LaunchedEffect
        gpsStatusText = "Live GPS streaming active (Hardware LocationManager)"
        RealDeviceTelemetry.observeRealGpsFixes(context, minTimeMs = 8_000L, minDistanceMeters = 8f)
            .catch { err ->
                gpsStatusText = "GPS sensor notice: ${err.localizedMessage ?: "Enable phone Location"}"
            }
            .collect { fix ->
                lastFix = fix
                syncCount++
                lastSyncTime = timeFmt.format(Date(System.currentTimeMillis()))
                gpsStatusText = "Live GPS via ${fix.provider.uppercase()} (±${fix.accuracyMeters}m)"
                val statusApp = if (focusRunning) "Focus Study (${focusRemainingSec / 60}m left)" else "Companion Sync Live"
                onSyncRealFix(target, fix, statusApp)
            }
    }

    // Periodic real Android UsageStatsManager app screen-time sync every 45 seconds
    LaunchedEffect(pairedDevice?.id) {
        val target = pairedDevice ?: return@LaunchedEffect
        while (true) {
            diagnostics = RealDeviceTelemetry.readSecurityDiagnostics(context)
            onSyncRealApps(target, false)
            delay(45_000L)
        }
    }

    // Real Focus Pomodoro Timer ticker
    LaunchedEffect(focusRunning) {
        while (focusRunning && focusRemainingSec > 0) {
            delay(1_000L)
            focusRemainingSec--
        }
        if (focusRunning && focusRemainingSec <= 0) {
            focusRunning = false
            completedSessions++
            alarmPlayer.pulseShort()
            focusRemainingSec = focusDurationMin * 60
        }
    }

    // Real Hardware Accelerometer High-G Impact / Crash Guard (Life360-style)
    val motionSample by remember(context) { RealDeviceTelemetry.observeAccelerometerGForce(context) }
        .collectAsStateWithLifecycle(initialValue = MotionSample(1.0f, false, "Still"))
    var impactCountdownSec by remember { mutableIntStateOf(0) }
    val crashGuardOn = pairedDevice?.restrictions?.crashDetectionEnabled != false

    LaunchedEffect(motionSample.isImpact, crashGuardOn) {
        if (motionSample.isImpact && crashGuardOn && impactCountdownSec <= 0 && pairedDevice != null) {
            impactCountdownSec = 10
            alarmPlayer.pulseShort()
        }
    }
    LaunchedEffect(impactCountdownSec, pairedDevice?.id) {
        if (impactCountdownSec > 0 && pairedDevice != null) {
            delay(1_000L)
            if (impactCountdownSec == 1) {
                impactCountdownSec = 0
                onSendDeviceSos(pairedDevice, "Automatic High-G Impact / Fall SOS (${String.format(Locale.US, "%.1f", motionSample.gForce)}g)")
            } else {
                impactCountdownSec--
            }
        }
    }

    Box(modifier = Modifier.fillMaxSize()) {
        WaterdropAmbientBackdrop(alertTint = pairedDevice?.screenLocked == true || isAlarmRinging || impactCountdownSec > 0)

        Column(
            modifier = Modifier
                .fillMaxSize()
                .safeDrawingPadding()
                .widthIn(max = 600.dp)
                .align(Alignment.TopCenter)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 18.dp, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // High-G Impact / Fall Detection 10-Second Auto-SOS Banner
            if (impactCountdownSec > 0 && pairedDevice != null) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(22.dp))
                        .background(Brush.linearGradient(listOf(Color(0xE8BE123C), Color(0xE0F97316))))
                        .border(2.dp, Color.White, RoundedCornerShape(22.dp))
                        .padding(16.dp)
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            text = "HIGH-G IMPACT DETECTED — AUTO-SOS IN ${impactCountdownSec}s",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.ExtraBold,
                            color = Color.White
                        )
                        Text(
                            text = "Sudden impact/drop detected by accelerometer. Tap below if you are safe, otherwise Emergency SOS + live GPS will be sent automatically.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = Color.White.copy(alpha = 0.94f)
                        )
                        CrystalShineButton(
                            text = "I'm Safe — Cancel Auto-SOS",
                            icon = Icons.Filled.CheckCircle,
                            topColor = Color.White,
                            bottomColor = CrystalColors.WaterDropIce,
                            contentColor = CrystalColors.InkPrimary,
                            onClick = { impactCountdownSec = 0 },
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }

            // Live Incoming Admin Check-In Banner (Bi-Directional Cloud Push)
            val incomingAdminNote = remember(alerts, pairedDevice?.id) {
                alerts.firstOrNull {
                    !it.acknowledged && it.appName == "Admin Note" && it.deviceId == pairedDevice?.id
                }
            }
            LaunchedEffect(incomingAdminNote?.id) {
                if (incomingAdminNote != null) {
                    alarmPlayer.pulseShort()
                    SafetyNotificationHelper.showAlertNotification(
                        context = context,
                        title = "Message from ${incomingAdminNote.sender}",
                        body = incomingAdminNote.snippet,
                        isAdminBanner = true,
                        notificationId = incomingAdminNote.id.hashCode()
                    )
                }
            }
            if (incomingAdminNote != null && pairedDevice != null) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(22.dp))
                        .background(Brush.linearGradient(listOf(Color(0xE0D97706), Color(0xD8EA580C))))
                        .border(1.8.dp, Color.White, RoundedCornerShape(22.dp))
                        .padding(16.dp)
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            text = "LIVE MESSAGE FROM ${incomingAdminNote.sender.uppercase()}",
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.ExtraBold,
                            color = Color.White
                        )
                        Text(
                            text = incomingAdminNote.snippet,
                            style = MaterialTheme.typography.titleMedium,
                            color = Color.White
                        )
                        CrystalShineButton(
                            text = "Confirm & Send Live GPS",
                            icon = Icons.Filled.CheckCircle,
                            topColor = Color.White,
                            bottomColor = CrystalColors.WaterDropIce,
                            contentColor = CrystalColors.InkPrimary,
                            onClick = {
                                onAcknowledgeAlert(incomingAdminNote.id)
                                onSendDeviceCheckIn(pairedDevice)
                            },
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }

            // Remote Audible + Vibrating Alarm Banner
            if (isAlarmRinging) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(22.dp))
                        .background(Brush.linearGradient(listOf(Color(0xD8F43F5E), Color(0xCCFB7185))))
                        .border(1.8.dp, Color.White, RoundedCornerShape(22.dp))
                        .padding(16.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.NotificationsActive, null, tint = Color.White, modifier = Modifier.size(30.dp))
                        Spacer(Modifier.width(12.dp))
                        Column {
                            Text(
                                text = "REMOTE ALARM ACTIVE",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.ExtraBold,
                                color = Color.White
                            )
                            Text(
                                text = "Audible alarm & vibration triggered by Admin Console. Stop remotely or enter Admin PIN.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = Color.White.copy(alpha = 0.94f)
                            )
                        }
                    }
                }
            }

            // Bedtime / Focus Active Schedule Indicator
            val currentHour = remember(syncCount) { Calendar.getInstance().get(Calendar.HOUR_OF_DAY) }
            val bedtimeNow = pairedDevice?.restrictions?.isBedtimeActiveAt(currentHour) == true
            val focusNow = pairedDevice?.restrictions?.isFocusActiveAt(currentHour) == true
            if (bedtimeNow || focusNow) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(20.dp))
                        .background(Brush.linearGradient(listOf(Color(0xD4A855F7), Color(0xCCDB2777))))
                        .border(1.5.dp, Color.White.copy(alpha = 0.85f), RoundedCornerShape(20.dp))
                        .padding(14.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Bedtime, null, tint = Color.White, modifier = Modifier.size(26.dp))
                        Spacer(Modifier.width(10.dp))
                        Column {
                            Text(
                                text = if (bedtimeNow) "BEDTIME DOWNTIME ACTIVE" else "FOCUS SCHEDULE ACTIVE",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.ExtraBold,
                                color = Color.White
                            )
                            val r = pairedDevice!!.restrictions
                            val windowStr = if (bedtimeNow) {
                                "${DeviceRestrictions.formatHour(r.bedtimeStartHour)} - ${DeviceRestrictions.formatHour(r.bedtimeEndHour)}"
                            } else {
                                "${DeviceRestrictions.formatHour(r.focusStartHour)} - ${DeviceRestrictions.formatHour(r.focusEndHour)}"
                            }
                            Text(
                                text = "Scheduled quiet window ($windowStr) • Emergency SOS & GPS remain active.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = Color.White.copy(alpha = 0.92f)
                            )
                        }
                    }
                }
            }

            // Full Remote Lock Shield Banner
            if (pairedDevice?.screenLocked == true) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(24.dp))
                        .background(Brush.linearGradient(listOf(Color(0xD4BE123C), Color(0xCC9A3412))))
                        .border(1.6.dp, Color.White.copy(alpha = 0.85f), RoundedCornerShape(24.dp))
                        .padding(18.dp)
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                        CrystalCircleThumbnail(
                            initials = "",
                            topColor = CrystalColors.RubyBright,
                            bottomColor = CrystalColors.RubyDeep,
                            icon = Icons.Filled.Lock,
                            size = 56.dp
                        )
                        Spacer(Modifier.height(10.dp))
                        Text(
                            text = "Device Locked Remotely",
                            style = MaterialTheme.typography.headlineSmall,
                            color = Color.White,
                            fontWeight = FontWeight.ExtraBold
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "Mode: ${pairedDevice.activeMode.label} • Emergency SOS, Admin Call & GPS telemetry remain active.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = Color.White.copy(alpha = 0.92f),
                            textAlign = TextAlign.Center
                        )
                    }
                }
            }

            // Companion Sync Liquid Waterdrop Hero Card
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
                        size = 52.dp
                    )
                    Spacer(Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Companion Sync Active",
                            style = MaterialTheme.typography.titleLarge,
                            color = Color.White
                        )
                        Text(
                            text = "Profile: ${pairedDevice?.profileName ?: syncState.pairedProfileName}",
                            style = MaterialTheme.typography.bodyMedium,
                            color = Color.White.copy(alpha = 0.94f)
                        )
                        Spacer(Modifier.height(6.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            CrystalSquareTag(
                                text = if (isCloudConnected) "FIREBASE LIVE" else "SYNCING",
                                bgColor = Color(0x66FBBF24),
                                textColor = Color.White
                            )
                            CrystalSquareTag(
                                text = RealDeviceTelemetry.movementModeLabel(lastFix?.speedKmh ?: pairedDevice?.speedKmh ?: 0.0).uppercase(),
                                bgColor = Color.White.copy(alpha = 0.24f),
                                textColor = Color.White
                            )
                            CrystalSquareTag(
                                text = "${String.format(Locale.US, "%.2f", motionSample.gForce)}G",
                                bgColor = if (motionSample.isImpact) CrystalColors.RubyPrimary else Color.White.copy(alpha = 0.25f),
                                textColor = Color.White
                            )
                        }
                    }
                }

                Spacer(Modifier.height(14.dp))

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(if (CrystalColors.isDark) Color(0x66583A0B) else Color.White.copy(alpha = 0.20f))
                        .border(1.1.dp, if (CrystalColors.isDark) CrystalColors.CardBorderRim else Color.White.copy(alpha = 0.45f), RoundedCornerShape(16.dp))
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
                        Icon(Icons.Filled.Wifi, null, tint = Color(0xFFFEF3C7), modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(5.dp))
                        Text(hwStatus.networkType, color = Color.White, fontFamily = JetBrainsMono, fontWeight = FontWeight.Bold)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.CloudDone, null, tint = Color(0xFFA7F3D0), modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(5.dp))
                        Text("$syncCount fixes", color = Color.White, fontFamily = JetBrainsMono, fontWeight = FontWeight.Bold)
                    }
                }
            }

            // ONE-TAP EMERGENCY SOS & SAFE CHECK-IN CARD (Works even when locked!)
            if (pairedDevice != null) {
                CrystalCard {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Warning, null, tint = CrystalColors.RubyPrimary, modifier = Modifier.size(20.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "Emergency SOS & Safe Check-In",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.ExtraBold,
                            color = CrystalColors.InkPrimary
                        )
                    }
                    Spacer(Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        listOf("Need Pickup Now", "Feeling Unsafe", "Call Me ASAP").forEach { reason ->
                            WaterdropPill(
                                text = reason.substringBefore(" ") + if (reason.startsWith("Call")) " Me" else "",
                                selected = sosReason == reason,
                                accentColor = CrystalColors.RubyPrimary,
                                onClick = { sosReason = reason },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                    Spacer(Modifier.height(10.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        CrystalShineButton(
                            text = "Send SOS",
                            icon = Icons.Filled.Warning,
                            topColor = CrystalColors.RubyBright,
                            bottomColor = CrystalColors.RubyDeep,
                            onClick = {
                                alarmPlayer.pulseShort()
                                onSendDeviceSos(pairedDevice, sosReason)
                                sosNotice = "SOS sent with live GPS ($sosReason)"
                            },
                            modifier = Modifier.weight(1f).testTag("device_sos_btn")
                        )
                        CrystalShineButton(
                            text = "I'm Safe",
                            icon = Icons.Filled.VerifiedUser,
                            topColor = CrystalColors.EmeraldBright,
                            bottomColor = CrystalColors.EmeraldDeep,
                            onClick = {
                                onSendDeviceCheckIn(pairedDevice)
                                sosNotice = "Safe Check-In sent to Admin"
                            },
                            modifier = Modifier.weight(1f).testTag("device_checkin_btn")
                        )
                    }
                    val trustedAdminPhone = pairedDevice.contacts.firstOrNull {
                        it.trustStatus.wireValue == "trusted" && it.phone.isNotBlank()
                    }?.phone ?: pairedDevice.phone
                    if (trustedAdminPhone.isNotBlank() && !trustedAdminPhone.equals("Not set", ignoreCase = true)) {
                        Spacer(Modifier.height(8.dp))
                        CrystalShineButton(
                            text = "Call Admin / Emergency ($trustedAdminPhone)",
                            icon = Icons.Filled.Call,
                            topColor = CrystalColors.WaterDropAqua,
                            bottomColor = CrystalColors.WaterDropSapphire,
                            onClick = { RealDeviceTelemetry.dialPhoneNumber(context, trustedAdminPhone) },
                            modifier = Modifier.fillMaxWidth().testTag("device_call_admin_btn")
                        )
                    }
                    if (!sosNotice.isNullOrBlank()) {
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = sosNotice.orEmpty(),
                            style = MaterialTheme.typography.labelMedium,
                            color = CrystalColors.TextEmerald
                        )
                    }
                }
            }

            // REAL HARDWARE GPS & APP USAGE SYNC CARD
            CrystalCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.GpsFixed, null, tint = CrystalColors.WaterDropAqua, modifier = Modifier.size(20.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "Live GPS & App Telemetry",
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

                Spacer(Modifier.height(8.dp))
                Text(gpsStatusText, style = MaterialTheme.typography.bodyMedium, color = CrystalColors.InkSecondary)

                val latShow = lastFix?.lat ?: pairedDevice?.lat?.takeIf { it != 0.0 }
                val lngShow = lastFix?.lng ?: pairedDevice?.lng?.takeIf { it != 0.0 }
                if (latShow != null && lngShow != null) {
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "LAT ${String.format(Locale.US, "%.5f", latShow)} • LNG ${String.format(Locale.US, "%.5f", lngShow)}",
                        style = MaterialTheme.typography.labelLarge,
                        fontFamily = JetBrainsMono,
                        color = CrystalColors.TextAccent
                    )
                    Text(
                        text = "${pairedDevice?.locationLabel ?: "Resolving street..."} • $lastSyncTime",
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
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        CrystalShineButton(
                            text = "Push GPS",
                            icon = Icons.Filled.Sync,
                            topColor = CrystalColors.WaterDropAqua,
                            bottomColor = CrystalColors.WaterDropSapphire,
                            onClick = {
                                val target = pairedDevice ?: return@CrystalShineButton
                                gpsStatusText = "Acquiring live satellite GPS fix..."
                                scope.launch {
                                    val fix = RealDeviceTelemetry.requestSingleRealFix(context)
                                    if (fix != null) {
                                        lastFix = fix
                                        syncCount++
                                        lastSyncTime = timeFmt.format(Date(System.currentTimeMillis()))
                                        gpsStatusText = "Synced fix via ${fix.provider.uppercase()} (±${fix.accuracyMeters}m)"
                                        onSyncRealFix(target, fix, "Companion Manual Sync")
                                    } else {
                                        gpsStatusText = "Turn ON phone GPS in Android Quick Settings, then retry."
                                    }
                                }
                            },
                            modifier = Modifier.weight(1f).testTag("sync_push_gps_now_btn")
                        )
                        CrystalShineButton(
                            text = "Sync Apps",
                            icon = Icons.Filled.Apps,
                            topColor = CrystalColors.EmeraldBright,
                            bottomColor = CrystalColors.EmeraldDeep,
                            onClick = {
                                val target = pairedDevice ?: return@CrystalShineButton
                                onSyncRealApps(target, true)
                            },
                            modifier = Modifier.weight(1f).testTag("device_sync_apps_btn")
                        )
                    }
                }
            }

            // REAL FOCUS / STUDY POMODORO TIMER CARD
            CrystalCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Timer, null, tint = CrystalColors.VioletPrimary, modifier = Modifier.size(20.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("Study Focus Timer", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                    }
                    CrystalSquareTag(
                        text = "$completedSessions DONE",
                        bgColor = CrystalColors.EmeraldSoftBg,
                        textColor = CrystalColors.EmeraldDeep
                    )
                }
                Spacer(Modifier.height(8.dp))
                val mm = focusRemainingSec / 60
                val ss = focusRemainingSec % 60
                Text(
                    text = String.format(Locale.US, "%02d:%02d", mm, ss),
                    fontFamily = JetBrainsMono,
                    fontSize = 32.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = CrystalColors.TextAccent,
                    modifier = Modifier.fillMaxWidth(),
                    textAlign = TextAlign.Center
                )
                Spacer(Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    listOf(15, 25, 45).forEach { mins ->
                        WaterdropPill(
                            text = "${mins}m",
                            selected = focusDurationMin == mins,
                            accentColor = CrystalColors.VioletPrimary,
                            onClick = {
                                focusRunning = false
                                focusDurationMin = mins
                                focusRemainingSec = mins * 60
                            },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    RainbowCrystalButton(
                        text = if (focusRunning) "Pause" else "Start Study",
                        icon = if (focusRunning) Icons.Filled.Pause else Icons.Filled.PlayArrow,
                        onClick = { focusRunning = !focusRunning },
                        modifier = Modifier.weight(1f).testTag("child_focus_toggle_btn")
                    )
                    CrystalShineButton(
                        text = "Reset",
                        icon = Icons.Filled.Refresh,
                        topColor = CrystalColors.QuartzBright,
                        bottomColor = CrystalColors.QuartzDeep,
                        onClick = {
                            focusRunning = false
                            focusRemainingSec = focusDurationMin * 60
                        },
                        modifier = Modifier.weight(0.7f)
                    )
                }
            }

            // REAL SAFE WEB / DNS FILTER CHECKER + SYNCED PARENT POLICIES
            if (pairedDevice != null) {
                val blockedApps = pairedDevice.apps.filter { it.blocked }
                val domainEval = remember(urlCheckInput, pairedDevice.webFilter) {
                    RealAppUsageScanner.evaluateDomainSafety(urlCheckInput, pairedDevice.webFilter)
                }
                CrystalCard {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Public, null, tint = CrystalColors.WaterDropAqua, modifier = Modifier.size(19.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("Safe Web & Synced Rules", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "Mode: ${pairedDevice.activeMode.label} • Daily Cap: ${pairedDevice.dailyScreenTimeLimitMin}m • Geofences: ${geofences.count { it.active }} • Blocked Apps: ${blockedApps.size}",
                        style = MaterialTheme.typography.bodyMedium,
                        color = CrystalColors.InkSecondary
                    )
                    if (blockedApps.isNotEmpty()) {
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "Blocked Apps: ${blockedApps.joinToString(", ") { it.appName }}",
                            style = MaterialTheme.typography.labelMedium,
                            color = CrystalColors.TextRuby
                        )
                    }
                    Spacer(Modifier.height(10.dp))
                    OutlinedTextField(
                        value = urlCheckInput,
                        onValueChange = { urlCheckInput = it },
                        placeholder = { Text("Check website safety (e.g. wikipedia.org)") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth().testTag("child_url_check_input")
                    )
                    if (urlCheckInput.isNotBlank()) {
                        Spacer(Modifier.height(6.dp))
                        CrystalSquareTag(
                            text = if (domainEval.allowed) "SAFE: ${domainEval.reason}" else "BLOCKED: ${domainEval.reason}",
                            bgColor = if (domainEval.allowed) CrystalColors.EmeraldSoftBg else CrystalColors.RubySoftBg,
                            textColor = if (domainEval.allowed) CrystalColors.EmeraldDeep else CrystalColors.RubyDeep
                        )
                    }
                }
            }

            // REAL ANDROID PERMISSIONS & HARDWARE DIAGNOSTICS
            CrystalCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Security, null, tint = CrystalColors.WaterDropSapphire, modifier = Modifier.size(19.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("Native Shield Diagnostics", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                    }
                    CrystalSquareTag(
                        text = diagnostics.androidVersionLabel.substringBefore(" ("),
                        bgColor = CrystalColors.MagentaSoftBg,
                        textColor = CrystalColors.WaterDropSapphire
                    )
                }
                Spacer(Modifier.height(8.dp))
                DiagnosticRow("GPS Hardware Provider", diagnostics.gpsProviderEnabled) {
                    RealDeviceTelemetry.openLocationSettings(context)
                }
                DiagnosticRow("Usage Stats (Screen Time)", diagnostics.usageAccessGranted) {
                    RealAppUsageScanner.openUsageAccessSettings(context)
                }
                Spacer(Modifier.height(8.dp))
                Text(
                    text = "Hardware: ${diagnostics.hardwareModel} • Temp ${String.format(Locale.US, "%.1f", hwStatus.batteryTempCelsius)}°C • Free Storage ${String.format(Locale.US, "%.1f", hwStatus.storageFreeGb)} GB • Ringer: ${hwStatus.ringerModeLabel}",
                    style = MaterialTheme.typography.bodyMedium,
                    color = CrystalColors.InkSecondary
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = "Only the Admin PIN can exit Companion Sync Mode.",
                    style = MaterialTheme.typography.labelMedium,
                    color = CrystalColors.TextAccent
                )
                Spacer(Modifier.height(12.dp))
                CrystalShineButton(
                    text = "Switch Back to Admin Console (Enter PIN)",
                    icon = Icons.Filled.Key,
                    topColor = CrystalColors.WaterDropAqua,
                    bottomColor = CrystalColors.WaterDropSapphire,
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
            containerColor = CrystalColors.DialogSurface,
            shape = RoundedCornerShape(26.dp),
            title = { Text("Enter Admin PIN", fontWeight = FontWeight.ExtraBold, color = CrystalColors.InkPrimary) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "Enter your Admin PIN to exit Companion Sync Mode and open the Admin Console.",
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
                        Text(pinError.orEmpty(), color = CrystalColors.TextRuby, style = MaterialTheme.typography.bodyMedium)
                    }
                }
            },
            confirmButton = {
                RainbowCrystalButton(
                    text = "Verify & Unlock",
                    icon = Icons.Filled.CheckCircle,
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

@Composable
private fun DiagnosticRow(
    label: String,
    active: Boolean,
    onOpenSettings: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(label, style = MaterialTheme.typography.bodyMedium, color = CrystalColors.InkPrimary, modifier = Modifier.weight(1f))
        if (active) {
            CrystalSquareTag(
                text = "ACTIVE",
                bgColor = CrystalColors.EmeraldSoftBg,
                textColor = CrystalColors.EmeraldDeep
            )
        } else {
            CrystalShineButton(
                text = "Enable",
                icon = Icons.Filled.Settings,
                topColor = CrystalColors.GoldBright,
                bottomColor = CrystalColors.GoldDeep,
                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                onClick = onOpenSettings
            )
        }
    }
}
