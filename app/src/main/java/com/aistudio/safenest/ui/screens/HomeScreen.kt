package com.aistudio.safenest.ui.screens

import android.Manifest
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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Apps
import androidx.compose.material.icons.filled.BatteryChargingFull
import androidx.compose.material.icons.filled.BatteryStd
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ContactPhone
import androidx.compose.material.icons.filled.DevicesOther
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.GpsFixed
import androidx.compose.material.icons.filled.GridView
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.LockOpen
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.NotificationsOff
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material.icons.filled.PhonelinkLock
import androidx.compose.material.icons.filled.Radar
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Smartphone
import androidx.compose.material.icons.filled.Timer
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material.icons.filled.Wifi
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.aistudio.safenest.data.model.ControlMode
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.data.model.SafetyAlert
import com.aistudio.safenest.data.telemetry.RealDeviceTelemetry
import com.aistudio.safenest.ui.ControlTab
import com.aistudio.safenest.ui.components.CrystalCard
import com.aistudio.safenest.ui.components.CrystalCircleButton
import com.aistudio.safenest.ui.components.CrystalCircleThumbnail
import com.aistudio.safenest.ui.components.CrystalCircularGauge
import com.aistudio.safenest.ui.components.CrystalHeroCard
import com.aistudio.safenest.ui.components.CrystalShineButton
import com.aistudio.safenest.ui.components.CrystalSquareTag
import com.aistudio.safenest.ui.components.RainbowCrystalButton
import com.aistudio.safenest.ui.components.SmartPresetsAndShareCard
import com.aistudio.safenest.ui.components.WaterdropPill
import com.aistudio.safenest.ui.theme.CrystalColors
import com.aistudio.safenest.ui.theme.JetBrainsMono
import java.util.Calendar

@Composable
fun HomeScreen(
    device: ManagedDevice?,
    devices: List<ManagedDevice>,
    alerts: List<SafetyAlert>,
    onSelectDevice: (String) -> Unit,
    onToggleLock: (ManagedDevice) -> Unit,
    onToggleAlarm: (ManagedDevice) -> Unit,
    onSyncRealGpsNow: (ManagedDevice) -> Unit,
    onSyncRealAppsNow: (ManagedDevice) -> Unit,
    onRequestRemoteLocatePing: (ManagedDevice) -> Unit,
    onDialDevice: (ManagedDevice) -> Unit,
    onApplyMode: (ManagedDevice, ControlMode) -> Unit,
    onApplySafetyPreset: (ManagedDevice, String) -> Unit,
    onGrantBonusTime: (ManagedDevice, Int) -> Unit,
    onSendAdminMessage: (ManagedDevice, String) -> Unit,
    onPriorityAlert: (ManagedDevice) -> Unit,
    onAckAlert: (String) -> Unit,
    onAckAllAlerts: () -> Unit,
    onNavigateTab: (ControlTab) -> Unit,
    onOpenLinkDevice: () -> Unit,
    onOpenDevicePicker: () -> Unit,
    onOpenPairSyncDialog: () -> Unit
) {
    val context = LocalContext.current
    var directMessageDraft by remember { mutableStateOf("") }
    var alertFilter by remember { mutableStateOf("All") }
    val gpsPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        val granted = grants[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            grants[Manifest.permission.ACCESS_COARSE_LOCATION] == true ||
            RealDeviceTelemetry.hasLocationPermission(context)
        if (granted && device != null) {
            onSyncRealGpsNow(device)
        }
    }

    val waterOrbPairs = listOf(
        CrystalColors.WaterDropAqua to CrystalColors.WaterDropSapphire,
        CrystalColors.VioletBright to CrystalColors.VioletDeep,
        CrystalColors.EmeraldBright to CrystalColors.EmeraldDeep,
        CrystalColors.GoldBright to CrystalColors.GoldDeep,
        CrystalColors.RubyBright to CrystalColors.RubyDeep
    )

    val onlineCount = devices.count { it.online }
    val lockedCount = devices.count { it.screenLocked }
    val unreadCount = alerts.count { !it.acknowledged }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Real-Time Fleet Status Waterdrop Pills + Profile Strip
        item {
            CrystalCard(cornerRadius = 24.dp, contentPadding = PaddingValues(14.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Family & Fleet Profiles (${devices.size})",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.ExtraBold,
                            color = CrystalColors.InkPrimary
                        )
                        Spacer(Modifier.height(4.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            CrystalSquareTag(
                                text = "$onlineCount ONLINE",
                                bgColor = CrystalColors.EmeraldSoftBg,
                                textColor = CrystalColors.EmeraldDeep
                            )
                            if (lockedCount > 0) {
                                CrystalSquareTag(
                                    text = "$lockedCount LOCKED",
                                    bgColor = CrystalColors.RubySoftBg,
                                    textColor = CrystalColors.RubyDeep
                                )
                            }
                            if (unreadCount > 0) {
                                CrystalSquareTag(
                                    text = "$unreadCount ALERTS",
                                    bgColor = CrystalColors.GoldSoftBg,
                                    textColor = CrystalColors.GoldDeep
                                )
                            }
                        }
                    }
                    Spacer(Modifier.width(8.dp))
                    CrystalShineButton(
                        text = "Add",
                        icon = Icons.Filled.PersonAdd,
                        topColor = CrystalColors.EmeraldBright,
                        bottomColor = CrystalColors.EmeraldDeep,
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                        onClick = onOpenLinkDevice,
                        modifier = Modifier.testTag("top_add_profile_button")
                    )
                }

                Spacer(Modifier.height(12.dp))

                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    itemsIndexed(devices, key = { _, p -> p.id }) { idx, prof ->
                        val isSelected = prof.id == device?.id
                        val (orbTop, orbBot) = waterOrbPairs[idx % waterOrbPairs.size]
                        val initials = prof.profileName.split(" ").take(2).joinToString("") { it.take(1) }.ifBlank { "P" }
                        val isDark = CrystalColors.isDark
                        Column(
                            modifier = Modifier
                                .width(78.dp)
                                .clip(RoundedCornerShape(20.dp))
                                .background(
                                    Brush.verticalGradient(
                                        if (isDark) {
                                            if (isSelected) listOf(Color(0xE08C5E14), Color(0xE863420C))
                                            else listOf(Color(0xC8734E12), Color(0xD854370A))
                                        } else {
                                            if (isSelected) listOf(Color.White.copy(alpha = 0.85f), CrystalColors.WaterDropAqua.copy(alpha = 0.24f))
                                            else listOf(Color.White.copy(alpha = 0.52f), Color(0xFFFCE7F3).copy(alpha = 0.30f))
                                        }
                                    )
                                )
                                .border(
                                    width = if (isSelected) 1.6.dp else 1.1.dp,
                                    color = if (isSelected) CrystalColors.WaterDropAqua else CrystalColors.CardBorderRim,
                                    shape = RoundedCornerShape(20.dp)
                                )
                                .clickable { onSelectDevice(prof.id) }
                                .padding(vertical = 8.dp, horizontal = 4.dp)
                                .testTag("profile_strip_${prof.id}"),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Box {
                                CrystalCircleThumbnail(
                                    initials = initials,
                                    topColor = orbTop,
                                    bottomColor = orbBot,
                                    size = 46.dp
                                )
                                Box(
                                    modifier = Modifier
                                        .align(Alignment.BottomEnd)
                                        .size(13.dp)
                                        .clip(CircleShape)
                                        .background(if (prof.online) CrystalColors.EmeraldBright else CrystalColors.QuartzBright)
                                        .border(2.dp, Color.White, CircleShape)
                                )
                            }
                            Spacer(Modifier.height(5.dp))
                            Text(
                                text = prof.profileName.substringBefore(" "),
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = if (isSelected) FontWeight.ExtraBold else FontWeight.SemiBold,
                                color = if (isSelected) CrystalColors.TextAccent else CrystalColors.InkPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }

                    item {
                        val isDark = CrystalColors.isDark
                        Column(
                            modifier = Modifier
                                .width(78.dp)
                                .clip(RoundedCornerShape(20.dp))
                                .background(
                                    Brush.verticalGradient(
                                        if (isDark) listOf(Color(0xCC7B5416), Color(0xDD583A0B))
                                        else listOf(Color.White.copy(alpha = 0.65f), CrystalColors.GoldSoftBg)
                                    )
                                )
                                .border(1.3.dp, CrystalColors.CardBorderRim, RoundedCornerShape(20.dp))
                                .clickable(onClick = onOpenLinkDevice)
                                .padding(vertical = 8.dp, horizontal = 4.dp)
                                .testTag("carousel_add_profile_btn"),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            CrystalCircleButton(
                                onClick = onOpenLinkDevice,
                                contentDescriptionText = "Add new profile",
                                size = 46.dp,
                                topColor = CrystalColors.EmeraldBright,
                                bottomColor = CrystalColors.EmeraldDeep
                            ) {
                                Icon(Icons.Filled.Add, null, tint = Color.White, modifier = Modifier.size(22.dp))
                            }
                            Spacer(Modifier.height(5.dp))
                            Text(
                                text = "Add New",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.ExtraBold,
                                color = CrystalColors.TextEmerald,
                                maxLines = 1
                            )
                        }
                    }
                }
            }
        }

        if (device == null) {
            item {
                CrystalHeroCard {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        CrystalCircleThumbnail(
                            initials = "",
                            topColor = Color(0xFFFDE68A),
                            bottomColor = CrystalColors.WaterDropSapphire,
                            icon = Icons.Filled.PersonAdd,
                            size = 54.dp
                        )
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Add Your First Device Profile",
                                style = MaterialTheme.typography.headlineSmall,
                                color = Color.White
                            )
                            Text(
                                text = "Zero fake data — add a real managed device profile to pair via 6-digit code and stream live GPS, app screen-time, SOS, and remote locks.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = Color.White.copy(alpha = 0.92f)
                            )
                        }
                    }
                    Spacer(Modifier.height(14.dp))
                    CrystalShineButton(
                        text = "Add First Profile & Get 6-Digit Code",
                        icon = Icons.Filled.PersonAdd,
                        topColor = Color.White,
                        bottomColor = CrystalColors.WaterDropIce,
                        contentColor = CrystalColors.InkPrimary,
                        onClick = onOpenLinkDevice,
                        modifier = Modifier.fillMaxWidth().testTag("empty_link_device_btn")
                    )
                }
            }
            return@LazyColumn
        }

        // Liquid Waterdrop Glass Hero Card
        item {
            val usageRatio = if (device.dailyScreenTimeLimitMin > 0) {
                (device.totalMinutesUsedToday.toFloat() / device.dailyScreenTimeLimitMin.toFloat()).coerceIn(0f, 1f)
            } else 0f

            CrystalHeroCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    CrystalCircleThumbnail(
                        initials = device.profileName.split(" ").take(2).joinToString("") { it.take(1) }.ifBlank { "D" },
                        topColor = Color(0xFFFDE68A),
                        bottomColor = CrystalColors.WaterDropSapphire,
                        size = 54.dp
                    )
                    Spacer(Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = device.profileName,
                            style = MaterialTheme.typography.headlineSmall,
                            color = Color.White,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "${device.deviceModel} • ${device.phone}",
                            style = MaterialTheme.typography.labelMedium,
                            color = Color.White.copy(alpha = 0.92f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Spacer(Modifier.height(6.dp))
                        val pairCodeFormatted = RealDeviceTelemetry.formatPairingCode(
                            RealDeviceTelemetry.pairingCodeFor(device)
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            CrystalSquareTag(
                                text = if (device.online) "LIVE ONLINE" else "READY TO PAIR",
                                bgColor = if (device.online) Color(0x66FBBF24) else Color.White.copy(alpha = 0.24f),
                                textColor = Color.White
                            )
                            CrystalSquareTag(
                                text = "CODE $pairCodeFormatted",
                                bgColor = Color.White.copy(alpha = 0.26f),
                                textColor = Color.White
                            )
                        }
                    }
                    CrystalCircularGauge(
                        progress = if (device.battery > 0) (device.battery / 100f).coerceIn(0.08f, 1f) else (1f - usageRatio * 0.5f),
                        centerValue = if (device.battery > 0) "${device.battery}%" else "--",
                        centerSubtitle = device.networkType,
                        ringColor = if (device.battery > 20 || device.battery == 0) Color(0xFFFDE047) else CrystalColors.RubyBright,
                        size = 72.dp
                    )
                }

                Spacer(Modifier.height(14.dp))

                // Translucent Waterdrop Telemetry Bar
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(if (CrystalColors.isDark) Color(0x66583A0B) else Color.White.copy(alpha = 0.20f))
                        .border(1.2.dp, CrystalColors.CardBorderRim, RoundedCornerShape(18.dp))
                        .padding(12.dp)
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                                Icon(Icons.Filled.GridView, null, tint = Color(0xFFFEF3C7), modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(6.dp))
                                Text(
                                    text = "Now: ${device.activeApp} (${device.totalMinutesUsedToday}m used)",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = Color.White,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    if (device.charging) Icons.Filled.BatteryChargingFull else Icons.Filled.BatteryStd,
                                    null,
                                    tint = Color.White,
                                    modifier = Modifier.size(15.dp)
                                )
                                Spacer(Modifier.width(4.dp))
                                Icon(Icons.Filled.Wifi, null, tint = Color.White, modifier = Modifier.size(15.dp))
                                Spacer(Modifier.width(4.dp))
                                Text(
                                    text = "${String.format("%.1f", device.speedKmh)} km/h",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = Color.White
                                )
                            }
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Filled.LocationOn, null, tint = Color(0xFFA7F3D0), modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text(
                                text = "${device.locationLabel} • ${device.routeHistory.size} GPS fixes",
                                style = MaterialTheme.typography.bodyMedium,
                                color = Color.White.copy(alpha = 0.96f),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }

                Spacer(Modifier.height(14.dp))

                // Real Waterdrop Remote Control Pills (2x3 Grid — 100% Real Native Actions!)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    CrystalShineButton(
                        text = if (device.screenLocked) "Unlock" else "Lock Screen",
                        icon = if (device.screenLocked) Icons.Filled.LockOpen else Icons.Filled.Lock,
                        topColor = if (device.screenLocked) Color(0xFFA7F3D0) else Color(0xFFFECDD3),
                        bottomColor = if (device.screenLocked) CrystalColors.EmeraldPrimary else CrystalColors.RubyPrimary,
                        contentColor = Color.White,
                        onClick = { onToggleLock(device) },
                        modifier = Modifier.weight(1f).testTag("home_lock_button")
                    )
                    CrystalShineButton(
                        text = if (device.alarmRinging) "Stop Alarm" else "Ring Alarm",
                        icon = if (device.alarmRinging) Icons.Filled.NotificationsOff else Icons.Filled.NotificationsActive,
                        topColor = Color(0xFFFDE68A),
                        bottomColor = CrystalColors.GoldPrimary,
                        contentColor = Color.White,
                        onClick = { onToggleAlarm(device) },
                        modifier = Modifier.weight(1f).testTag("home_alarm_button")
                    )
                }

                Spacer(Modifier.height(10.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    CrystalShineButton(
                        text = "Sync GPS",
                        icon = Icons.Filled.GpsFixed,
                        topColor = Color(0xFFBAE6FD),
                        bottomColor = CrystalColors.WaterDropAqua,
                        contentColor = Color.White,
                        onClick = {
                            if (RealDeviceTelemetry.hasLocationPermission(context)) {
                                onSyncRealGpsNow(device)
                            } else {
                                gpsPermissionLauncher.launch(
                                    arrayOf(
                                        Manifest.permission.ACCESS_FINE_LOCATION,
                                        Manifest.permission.ACCESS_COARSE_LOCATION
                                    )
                                )
                            }
                        },
                        modifier = Modifier.weight(1f).testTag("home_sync_gps_button")
                    )
                    CrystalShineButton(
                        text = "Locate Ping",
                        icon = Icons.Filled.Radar,
                        topColor = Color(0xFFA5F3FC),
                        bottomColor = CrystalColors.WaterDropCyan,
                        contentColor = Color.White,
                        onClick = { onRequestRemoteLocatePing(device) },
                        modifier = Modifier.weight(1f).testTag("home_locate_ping_button")
                    )
                }

                Spacer(Modifier.height(10.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    CrystalShineButton(
                        text = "Scan Apps",
                        icon = Icons.Filled.Apps,
                        topColor = Color(0xFFA7F3D0),
                        bottomColor = CrystalColors.EmeraldPrimary,
                        contentColor = Color.White,
                        onClick = { onSyncRealAppsNow(device) },
                        modifier = Modifier.weight(1f).testTag("home_scan_apps_button")
                    )
                    CrystalShineButton(
                        text = "Call Device",
                        icon = Icons.Filled.Call,
                        topColor = Color.White,
                        bottomColor = CrystalColors.WaterDropIce,
                        contentColor = CrystalColors.InkPrimary,
                        onClick = { onDialDevice(device) },
                        modifier = Modifier.weight(1f).testTag("home_call_device_button")
                    )
                }

                Spacer(Modifier.height(10.dp))

                CrystalShineButton(
                    text = "Pair Second Phone / Companion Sync Mode",
                    icon = Icons.Filled.PhonelinkLock,
                    topColor = Color.White,
                    bottomColor = Color(0xFFBAE6FD),
                    contentColor = CrystalColors.InkPrimary,
                    onClick = onOpenPairSyncDialog,
                    modifier = Modifier.fillMaxWidth().testTag("home_pair_sync_button")
                )
            }
        }

        // Real Digital Wellness Score, Active Schedule & Bonus Time Card
        item {
            val deviceUnread = alerts.count { !it.acknowledged && it.deviceId == device.id }
            val wellness = remember(device, deviceUnread) {
                RealDeviceTelemetry.computeWellnessScore(device, deviceUnread)
            }
            val currentHour = remember { Calendar.getInstance().get(Calendar.HOUR_OF_DAY) }
            val bedtimeNow = device.restrictions.isBedtimeActiveAt(currentHour)
            val focusNow = device.restrictions.isFocusActiveAt(currentHour)

            CrystalCard(cornerRadius = 24.dp) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    CrystalCircularGauge(
                        progress = (wellness.safetyScore / 100f).coerceIn(0.1f, 1f),
                        centerValue = "${wellness.safetyScore}",
                        centerSubtitle = "SCORE",
                        ringColor = when {
                            wellness.safetyScore >= 80 -> CrystalColors.EmeraldPrimary
                            wellness.safetyScore >= 60 -> CrystalColors.GoldPrimary
                            else -> CrystalColors.RubyPrimary
                        },
                        size = 74.dp
                    )
                    Spacer(Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Digital Safety & Wellness",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.ExtraBold,
                            color = CrystalColors.InkPrimary
                        )
                        Text(
                            text = "Screen: ${wellness.screenUsagePercent}% of cap • Top: ${wellness.topCategory}",
                            style = MaterialTheme.typography.bodyMedium,
                            color = CrystalColors.InkSecondary
                        )
                        Spacer(Modifier.height(6.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            CrystalSquareTag(
                                text = "${wellness.activeShieldCount} SHIELDS",
                                bgColor = CrystalColors.EmeraldSoftBg,
                                textColor = CrystalColors.EmeraldDeep
                            )
                            if (device.webFilter.internetPaused) {
                                CrystalSquareTag("WEB PAUSED", CrystalColors.RubySoftBg, CrystalColors.RubyDeep)
                            } else if (bedtimeNow) {
                                CrystalSquareTag("BEDTIME ON", CrystalColors.VioletSoftBg, CrystalColors.VioletDeep)
                            } else if (focusNow) {
                                CrystalSquareTag("FOCUS ON", CrystalColors.GoldSoftBg, CrystalColors.GoldDeep)
                            }
                        }
                    }
                }
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    CrystalShineButton(
                        text = "+15m Bonus",
                        icon = Icons.Filled.Timer,
                        topColor = CrystalColors.EmeraldBright,
                        bottomColor = CrystalColors.EmeraldDeep,
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 9.dp),
                        onClick = { onGrantBonusTime(device, 15) },
                        modifier = Modifier.weight(1f).testTag("home_bonus_15_btn")
                    )
                    CrystalShineButton(
                        text = "+30m Bonus",
                        icon = Icons.Filled.Timer,
                        topColor = CrystalColors.WaterDropAqua,
                        bottomColor = CrystalColors.WaterDropSapphire,
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 9.dp),
                        onClick = { onGrantBonusTime(device, 30) },
                        modifier = Modifier.weight(1f).testTag("home_bonus_30_btn")
                    )
                }
            }
        }

        // One-Tap Smart Safety Presets + Heartbeat Freshness + Native Daily Safety Report Share
        item {
            SmartPresetsAndShareCard(
                device = device,
                alerts = alerts,
                onApplyPreset = onApplySafetyPreset
            )
        }

        // Instant On-Screen Check-In Banner Sender (Live Cloud Push to Paired Phone)
        item {
            CrystalCard(cornerRadius = 24.dp) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Send, null, tint = CrystalColors.WaterDropAqua, modifier = Modifier.size(19.dp))
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = "Send Live Check-In Banner",
                        style = MaterialTheme.typography.titleMedium,
                        color = CrystalColors.InkPrimary
                    )
                }
                Spacer(Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    listOf("Call me now", "Head home", "Check-in GPS").forEach { quick ->
                        WaterdropPill(
                            text = quick,
                            selected = directMessageDraft == quick,
                            accentColor = CrystalColors.WaterDropAqua,
                            onClick = { directMessageDraft = quick },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
                Spacer(Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    OutlinedTextField(
                        value = directMessageDraft,
                        onValueChange = { directMessageDraft = it },
                        placeholder = { Text("Type instant banner note...") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.weight(1f).testTag("home_direct_msg_input")
                    )
                    RainbowCrystalButton(
                        text = "Send",
                        icon = Icons.Filled.Send,
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp),
                        onClick = {
                            if (directMessageDraft.isNotBlank()) {
                                onSendAdminMessage(device, directMessageDraft)
                                directMessageDraft = ""
                            }
                        },
                        modifier = Modifier.testTag("home_send_direct_msg_btn")
                    )
                }
            }
        }

        // Liquid Waterdrop Control Mode Switcher Pills
        item {
            CrystalCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Shield, null, tint = CrystalColors.WaterDropAqua, modifier = Modifier.size(20.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "Device Control Mode",
                            style = MaterialTheme.typography.titleMedium,
                            color = CrystalColors.InkPrimary
                        )
                    }
                    CrystalSquareTag(
                        text = device.activeMode.label.uppercase(),
                        bgColor = CrystalColors.MagentaSoftBg,
                        textColor = CrystalColors.WaterDropSapphire
                    )
                }
                Spacer(Modifier.height(12.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    ControlMode.entries.forEach { mode ->
                        val active = device.activeMode == mode
                        val accent = when (mode) {
                            ControlMode.NORMAL -> CrystalColors.EmeraldPrimary
                            ControlMode.RESTRICTED -> CrystalColors.GoldPrimary
                            ControlMode.LOCKDOWN -> CrystalColors.RubyPrimary
                        }
                        WaterdropPill(
                            text = if (mode == ControlMode.RESTRICTED) "Study" else mode.label,
                            selected = active,
                            icon = when (mode) {
                                ControlMode.NORMAL -> Icons.Filled.CheckCircle
                                ControlMode.RESTRICTED -> Icons.Filled.Shield
                                ControlMode.LOCKDOWN -> Icons.Filled.Security
                            },
                            accentColor = accent,
                            onClick = { onApplyMode(device, mode) },
                            modifier = Modifier.weight(1f).testTag("mode_${mode.name.lowercase()}_btn")
                        )
                    }
                }
            }
        }

        // Translucent Waterdrop Module Tiles
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                QuickCrystalModuleTile(
                    title = "Real App Usage",
                    value = "${device.apps.size} Apps",
                    subtitle = "${device.totalMinutesUsedToday}m / ${device.dailyScreenTimeLimitMin}m cap",
                    icon = Icons.Filled.GridView,
                    topColor = CrystalColors.WaterDropAqua,
                    bottomColor = CrystalColors.WaterDropSapphire,
                    onClick = { onNavigateTab(ControlTab.APPS) },
                    modifier = Modifier.weight(1f).testTag("tile_apps")
                )
                QuickCrystalModuleTile(
                    title = "Contacts & .DB",
                    value = "${device.contacts.size} Saved",
                    subtitle = "Import, Call & .DB",
                    icon = Icons.Filled.ContactPhone,
                    topColor = CrystalColors.EmeraldBright,
                    bottomColor = CrystalColors.EmeraldDeep,
                    onClick = { onNavigateTab(ControlTab.CONTACTS) },
                    modifier = Modifier.weight(1f).testTag("tile_contacts")
                )
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                QuickCrystalModuleTile(
                    title = "3-Layer Map",
                    value = "${device.routeHistory.size} Fixes",
                    subtitle = if (device.insideSafeZone) "Safe Perimeter" else "Zone Alert",
                    icon = Icons.Filled.Explore,
                    topColor = CrystalColors.VioletBright,
                    bottomColor = CrystalColors.VioletDeep,
                    onClick = { onNavigateTab(ControlTab.MOVEMENT) },
                    modifier = Modifier.weight(1f).testTag("tile_movement")
                )
                QuickCrystalModuleTile(
                    title = "Live Monitor",
                    value = "${devices.size} Devices",
                    subtitle = "Quad Fleet Control",
                    icon = Icons.Filled.DevicesOther,
                    topColor = CrystalColors.GoldBright,
                    bottomColor = CrystalColors.GoldDeep,
                    onClick = { onNavigateTab(ControlTab.MIRROR) },
                    modifier = Modifier.weight(1f).testTag("tile_switch_device")
                )
            }
        }

        // Live Alerts Header + Filter Pills + Actions
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.NotificationsActive, null, tint = CrystalColors.TextAccent, modifier = Modifier.size(19.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = "Live Safety Timeline (${alerts.size})",
                            style = MaterialTheme.typography.titleMedium,
                            color = CrystalColors.InkPrimary
                        )
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        if (unreadCount > 0) {
                            CrystalShineButton(
                                text = "Ack All",
                                icon = Icons.Filled.CheckCircle,
                                topColor = CrystalColors.EmeraldBright,
                                bottomColor = CrystalColors.EmeraldDeep,
                                contentPadding = PaddingValues(horizontal = 9.dp, vertical = 7.dp),
                                onClick = onAckAllAlerts,
                                modifier = Modifier.testTag("home_ack_all_btn")
                            )
                        }
                        CrystalShineButton(
                            text = "Ping",
                            icon = Icons.Filled.Warning,
                            topColor = CrystalColors.GoldBright,
                            bottomColor = CrystalColors.GoldDeep,
                            contentPadding = PaddingValues(horizontal = 9.dp, vertical = 7.dp),
                            onClick = { onPriorityAlert(device) },
                            modifier = Modifier.testTag("home_ping_button")
                        )
                    }
                }
                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    items(listOf("All", "SOS", "Location", "Apps", "Battery", "Notes")) { cat ->
                        WaterdropPill(
                            text = cat,
                            selected = alertFilter == cat,
                            accentColor = if (cat == "SOS") CrystalColors.RubyPrimary else CrystalColors.WaterDropAqua,
                            onClick = { alertFilter = cat }
                        )
                    }
                }
            }
        }

        val visibleAlerts = alerts.filter { alert ->
            when (alertFilter) {
                "SOS" -> alert.category == "SOS"
                "Location" -> alert.category == "GEOFENCE"
                "Apps" -> alert.category == "APP_BLOCK" || alert.category == "KEYWORD"
                "Battery" -> alert.category == "BATTERY"
                "Notes" -> alert.category == "COMMAND"
                else -> true
            }
        }.take(10)
        if (visibleAlerts.isEmpty()) {
            item {
                CrystalCard {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        CrystalCircleThumbnail(
                            initials = "",
                            topColor = CrystalColors.EmeraldBright,
                            bottomColor = CrystalColors.EmeraldDeep,
                            icon = Icons.Filled.VerifiedUser,
                            size = 42.dp
                        )
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "All Clear — No Unresolved Alerts",
                                style = MaterialTheme.typography.titleMedium,
                                color = CrystalColors.TextEmerald
                            )
                            Spacer(Modifier.height(2.dp))
                            Text(
                                text = "Real geofence alerts, Device SOS signals, overspeed warnings, low-battery alerts, and blocked-app violations stream here live.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = CrystalColors.InkSecondary
                            )
                        }
                    }
                }
            }
        } else {
            items(visibleAlerts, key = { it.id }) { alert ->
                CrystalCard(cornerRadius = 22.dp, contentPadding = PaddingValues(14.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        val isCritical = alert.severity == "CRITICAL" || alert.severity == "HIGH"
                        CrystalCircleThumbnail(
                            initials = "",
                            topColor = if (isCritical) CrystalColors.RubyBright else CrystalColors.WaterDropAqua,
                            bottomColor = if (isCritical) CrystalColors.RubyDeep else CrystalColors.WaterDropSapphire,
                            size = 44.dp,
                            icon = if (isCritical) Icons.Filled.Warning else Icons.Filled.NotificationsActive
                        )
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(
                                    text = "${alert.profileName} • ${alert.appName}",
                                    style = MaterialTheme.typography.titleMedium,
                                    color = CrystalColors.InkPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f, fill = false)
                                )
                                CrystalSquareTag(
                                    text = alert.severity,
                                    bgColor = if (isCritical) CrystalColors.RubySoftBg else CrystalColors.MagentaSoftBg,
                                    textColor = if (isCritical) CrystalColors.RubyDeep else CrystalColors.WaterDropSapphire
                                )
                            }
                            Spacer(Modifier.height(3.dp))
                            Text(
                                text = alert.snippet,
                                style = MaterialTheme.typography.bodyMedium,
                                color = CrystalColors.InkSecondary
                            )
                        }
                    }
                    if (!alert.acknowledged) {
                        Spacer(Modifier.height(10.dp))
                        CrystalShineButton(
                            text = "Acknowledge Alert",
                            icon = Icons.Filled.CheckCircle,
                            topColor = CrystalColors.EmeraldBright,
                            bottomColor = CrystalColors.EmeraldDeep,
                            onClick = { onAckAlert(alert.id) },
                            modifier = Modifier.fillMaxWidth().testTag("ack_alert_${alert.id}")
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun QuickCrystalModuleTile(
    title: String,
    value: String,
    subtitle: String,
    icon: ImageVector,
    topColor: Color,
    bottomColor: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val isDark = CrystalColors.isDark
    val shape = RoundedCornerShape(22.dp)
    Column(
        modifier = modifier
            .shadow(8.dp, shape, ambientColor = if (isDark) Color(0x66000000) else topColor.copy(alpha = 0.16f), spotColor = bottomColor.copy(alpha = 0.18f))
            .clip(shape)
            .background(
                Brush.linearGradient(
                    if (isDark) {
                        listOf(
                            Color(0xD8875E18),
                            Color(0xD46E4A11),
                            topColor.copy(alpha = 0.20f)
                        )
                    } else {
                        listOf(
                            Color.White.copy(alpha = 0.72f),
                            Color(0xFFFFF5FA).copy(alpha = 0.54f),
                            topColor.copy(alpha = 0.14f)
                        )
                    }
                )
            )
            .border(1.3.dp, CrystalColors.CardBorderRim, shape)
            .clickable(onClick = onClick)
            .padding(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            CrystalCircleThumbnail(
                initials = "",
                topColor = topColor,
                bottomColor = bottomColor,
                icon = icon,
                size = 42.dp
            )
            CrystalSquareTag(
                text = value,
                bgColor = topColor.copy(alpha = 0.18f),
                textColor = bottomColor
            )
        }
        Spacer(Modifier.height(10.dp))
        Text(
            text = title,
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold,
            color = CrystalColors.InkPrimary
        )
        Text(
            text = subtitle,
            style = MaterialTheme.typography.bodyMedium,
            color = CrystalColors.InkSecondary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}
