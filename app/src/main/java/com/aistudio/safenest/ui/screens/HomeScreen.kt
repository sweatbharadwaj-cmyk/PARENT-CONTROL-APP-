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
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.BatteryChargingFull
import androidx.compose.material.icons.filled.BatteryStd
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
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Smartphone
import androidx.compose.material.icons.filled.Speed
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material.icons.filled.Wifi
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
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
import com.aistudio.safenest.ui.theme.CrystalColors
import com.aistudio.safenest.ui.theme.JetBrainsMono

@Composable
fun HomeScreen(
    device: ManagedDevice?,
    devices: List<ManagedDevice>,
    alerts: List<SafetyAlert>,
    onSelectDevice: (String) -> Unit,
    onToggleLock: (ManagedDevice) -> Unit,
    onToggleAlarm: (ManagedDevice) -> Unit,
    onSyncRealGpsNow: (ManagedDevice) -> Unit,
    onApplyMode: (ManagedDevice, ControlMode) -> Unit,
    onPriorityAlert: (ManagedDevice) -> Unit,
    onAckAlert: (String) -> Unit,
    onNavigateTab: (ControlTab) -> Unit,
    onOpenLinkDevice: () -> Unit,
    onOpenDevicePicker: () -> Unit,
    onOpenPairSyncDialog: () -> Unit
) {
    val context = LocalContext.current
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

    val rainbowOrbPairs = listOf(
        CrystalColors.RubyBright to CrystalColors.RubyDeep,
        CrystalColors.OrangeBright to CrystalColors.OrangeDeep,
        CrystalColors.GoldBright to CrystalColors.GoldDeep,
        CrystalColors.EmeraldBright to CrystalColors.EmeraldDeep,
        CrystalColors.MagentaBright to CrystalColors.MagentaDeep,
        CrystalColors.VioletBright to CrystalColors.VioletDeep
    )

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Prominent Rainbow Profiles & Accounts Strip at TOP of Home
        item {
            CrystalCard(cornerRadius = 22.dp, contentPadding = PaddingValues(14.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Managed Profiles (${devices.size})",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.ExtraBold,
                            color = CrystalColors.InkPrimary
                        )
                        Text(
                            text = "Switch profiles or add new linked accounts",
                            style = MaterialTheme.typography.labelSmall,
                            color = CrystalColors.InkSecondary
                        )
                    }
                    Spacer(Modifier.width(8.dp))
                    CrystalShineButton(
                        text = "Add Profile",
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
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    itemsIndexed(devices, key = { _, p -> p.id }) { idx, prof ->
                        val isSelected = prof.id == device?.id
                        val (orbTop, orbBot) = rainbowOrbPairs[idx % rainbowOrbPairs.size]
                        val initials = prof.profileName.split(" ").take(2).joinToString("") { it.take(1) }.ifBlank { "P" }
                        Column(
                            modifier = Modifier
                                .width(76.dp)
                                .clip(RoundedCornerShape(16.dp))
                                .background(
                                    if (isSelected) CrystalColors.MagentaSoftBg else CrystalColors.PorcelainSoft
                                )
                                .border(
                                    width = if (isSelected) 2.dp else 1.dp,
                                    color = if (isSelected) CrystalColors.MagentaPrimary else CrystalColors.BorderLight,
                                    shape = RoundedCornerShape(16.dp)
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
                                color = if (isSelected) CrystalColors.MagentaDeep else CrystalColors.InkPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }

                    // 360-degree Crystal Circular "+ Add" Card
                    item {
                        Column(
                            modifier = Modifier
                                .width(76.dp)
                                .clip(RoundedCornerShape(16.dp))
                                .background(CrystalColors.EmeraldSoftBg)
                                .border(1.5.dp, CrystalColors.EmeraldBright.copy(alpha = 0.7f), RoundedCornerShape(16.dp))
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
                                color = CrystalColors.EmeraldDeep,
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
                            topColor = CrystalColors.GoldBright,
                            bottomColor = CrystalColors.OrangeDeep,
                            icon = Icons.Filled.PersonAdd,
                            size = 54.dp
                        )
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Add Your First Profile",
                                style = MaterialTheme.typography.headlineSmall,
                                color = Color.White
                            )
                            Text(
                                text = "Zero fake data — add a real profile to get a 6-digit pairing code and stream real hardware GPS over Firebase.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = Color.White.copy(alpha = 0.90f)
                            )
                        }
                    }
                    Spacer(Modifier.height(14.dp))
                    CrystalShineButton(
                        text = "Add First Profile & Get 6-Digit Code",
                        icon = Icons.Filled.PersonAdd,
                        topColor = CrystalColors.EmeraldBright,
                        bottomColor = CrystalColors.EmeraldDeep,
                        onClick = onOpenLinkDevice,
                        modifier = Modifier.fillMaxWidth().testTag("empty_link_device_btn")
                    )
                }
            }
            return@LazyColumn
        }

        // Flagship Prismatic Rainbow Hero Card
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
                        topColor = CrystalColors.GoldBright,
                        bottomColor = CrystalColors.OrangeDeep,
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
                            color = Color.White.copy(alpha = 0.90f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        if (device.groupName.isNotBlank()) {
                            Text(
                                text = device.groupName,
                                style = MaterialTheme.typography.labelSmall,
                                color = CrystalColors.GoldBright,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Spacer(Modifier.height(6.dp))
                        val pairCodeFormatted = RealDeviceTelemetry.formatPairingCode(
                            RealDeviceTelemetry.pairingCodeFor(device)
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            CrystalSquareTag(
                                text = if (device.online) "LIVE ONLINE" else "READY TO PAIR",
                                bgColor = if (device.online) CrystalColors.EmeraldBright.copy(alpha = 0.34f) else Color.White.copy(alpha = 0.22f),
                                textColor = Color.White
                            )
                            CrystalSquareTag(
                                text = "CODE $pairCodeFormatted",
                                bgColor = Color.White.copy(alpha = 0.24f),
                                textColor = Color.White
                            )
                        }
                    }
                    CrystalCircularGauge(
                        progress = if (device.battery > 0) (device.battery / 100f).coerceIn(0.08f, 1f) else (1f - usageRatio * 0.5f),
                        centerValue = if (device.battery > 0) "${device.battery}%" else "--",
                        centerSubtitle = device.networkType,
                        ringColor = if (device.battery > 25 || device.battery == 0) CrystalColors.GoldBright else CrystalColors.RubyBright,
                        size = 72.dp
                    )
                }

                Spacer(Modifier.height(14.dp))

                // Live Telemetry Readout Bar
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(15.dp))
                        .background(Color.White.copy(alpha = 0.16f))
                        .border(1.1.dp, Color.White.copy(alpha = 0.34f), RoundedCornerShape(15.dp))
                        .padding(12.dp)
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                                Icon(Icons.Filled.GridView, null, tint = CrystalColors.GoldBright, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(6.dp))
                                Text(
                                    text = "Status: ${device.activeApp}",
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
                            Icon(Icons.Filled.LocationOn, null, tint = CrystalColors.EmeraldBright, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text(
                                text = "${device.locationLabel} • ${device.routeHistory.size} GPS fixes",
                                style = MaterialTheme.typography.bodyMedium,
                                color = Color.White.copy(alpha = 0.94f),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }

                Spacer(Modifier.height(14.dp))

                // 2x2 Real Crystal Remote Control Buttons (100% REAL actions — zero fake toggles!)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    CrystalShineButton(
                        text = if (device.screenLocked) "Unlock" else "Lock Screen",
                        icon = if (device.screenLocked) Icons.Filled.LockOpen else Icons.Filled.Lock,
                        topColor = if (device.screenLocked) CrystalColors.EmeraldBright else CrystalColors.RubyBright,
                        bottomColor = if (device.screenLocked) CrystalColors.EmeraldDeep else CrystalColors.RubyDeep,
                        onClick = { onToggleLock(device) },
                        modifier = Modifier.weight(1f).testTag("home_lock_button")
                    )
                    CrystalShineButton(
                        text = if (device.alarmRinging) "Stop Alarm" else "Ring Alarm",
                        icon = if (device.alarmRinging) Icons.Filled.NotificationsOff else Icons.Filled.NotificationsActive,
                        topColor = if (device.alarmRinging) CrystalColors.GoldBright else CrystalColors.OrangeBright,
                        bottomColor = if (device.alarmRinging) CrystalColors.GoldDeep else CrystalColors.OrangeDeep,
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
                        text = "Sync Real GPS",
                        icon = Icons.Filled.GpsFixed,
                        topColor = CrystalColors.EmeraldBright,
                        bottomColor = CrystalColors.EmeraldDeep,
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
                        text = "Priority Ping",
                        icon = Icons.Filled.Warning,
                        topColor = CrystalColors.GoldBright,
                        bottomColor = CrystalColors.GoldDeep,
                        onClick = { onPriorityAlert(device) },
                        modifier = Modifier.weight(1f).testTag("home_ping_button")
                    )
                }

                Spacer(Modifier.height(10.dp))

                RainbowCrystalButton(
                    text = "6-Digit Pair & PIN-Locked Sync Mode",
                    icon = Icons.Filled.QrCode2,
                    onClick = onOpenPairSyncDialog,
                    modifier = Modifier.fillMaxWidth().testTag("home_pair_sync_button")
                )
            }
        }

        // Rainbow Control Mode Switcher (Normal / Restricted / Lockdown)
        item {
            CrystalCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Shield, null, tint = CrystalColors.MagentaPrimary, modifier = Modifier.size(20.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "Device Control Mode",
                            style = MaterialTheme.typography.titleMedium,
                            color = CrystalColors.InkPrimary
                        )
                    }
                    CrystalSquareTag(
                        text = "${devices.size} LINKED",
                        bgColor = CrystalColors.VioletSoftBg,
                        textColor = CrystalColors.VioletDeep
                    )
                }
                Spacer(Modifier.height(12.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    ControlMode.entries.forEach { mode ->
                        val active = device.activeMode == mode
                        val (topCol, botCol) = when (mode) {
                            ControlMode.NORMAL -> CrystalColors.EmeraldBright to CrystalColors.EmeraldDeep
                            ControlMode.RESTRICTED -> CrystalColors.OrangeBright to CrystalColors.OrangeDeep
                            ControlMode.LOCKDOWN -> CrystalColors.RubyBright to CrystalColors.RubyDeep
                        }
                        CrystalShineButton(
                            text = mode.label,
                            icon = when (mode) {
                                ControlMode.NORMAL -> Icons.Filled.CheckCircle
                                ControlMode.RESTRICTED -> Icons.Filled.Shield
                                ControlMode.LOCKDOWN -> Icons.Filled.Security
                            },
                            topColor = if (active) topCol else CrystalColors.QuartzBright,
                            bottomColor = if (active) botCol else CrystalColors.QuartzDeep,
                            onClick = { onApplyMode(device, mode) },
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 12.dp),
                            modifier = Modifier.weight(1f).testTag("mode_${mode.name.lowercase()}_btn")
                        )
                    }
                }
            }
        }

        // Rainbow Quick Module Tiles (Real Expressive Icons!)
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                QuickCrystalModuleTile(
                    title = "App Policies",
                    value = "${device.apps.size} Rules",
                    subtitle = "${device.dailyScreenTimeLimitMin}m daily cap",
                    icon = Icons.Filled.GridView,
                    topColor = CrystalColors.MagentaBright,
                    bottomColor = CrystalColors.MagentaDeep,
                    onClick = { onNavigateTab(ControlTab.APPS) },
                    modifier = Modifier.weight(1f).testTag("tile_apps")
                )
                QuickCrystalModuleTile(
                    title = "Contacts & .DB",
                    value = "${device.contacts.size} Saved",
                    subtitle = ".CSV & .DB export",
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
                    topColor = CrystalColors.OrangeBright,
                    bottomColor = CrystalColors.OrangeDeep,
                    onClick = { onNavigateTab(ControlTab.MOVEMENT) },
                    modifier = Modifier.weight(1f).testTag("tile_movement")
                )
                QuickCrystalModuleTile(
                    title = "Monitor Wall",
                    value = "${devices.size} Devices",
                    subtitle = "Tap to inspect all",
                    icon = Icons.Filled.DevicesOther,
                    topColor = CrystalColors.VioletBright,
                    bottomColor = CrystalColors.VioletDeep,
                    onClick = { onNavigateTab(ControlTab.MIRROR) },
                    modifier = Modifier.weight(1f).testTag("tile_switch_device")
                )
            }
        }

        // Recent Live Alerts
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.NotificationsActive, null, tint = CrystalColors.RubyPrimary, modifier = Modifier.size(19.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = "Live Activity Alerts",
                        style = MaterialTheme.typography.titleMedium,
                        color = CrystalColors.InkPrimary
                    )
                }
                CrystalShineButton(
                    text = "Manage All",
                    icon = Icons.Filled.Smartphone,
                    topColor = CrystalColors.OrangeBright,
                    bottomColor = CrystalColors.OrangeDeep,
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                    onClick = onOpenDevicePicker,
                    modifier = Modifier.testTag("home_link_device_button")
                )
            }
        }

        val visibleAlerts = alerts.take(5)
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
                                color = CrystalColors.EmeraldDeep
                            )
                            Spacer(Modifier.height(2.dp))
                            Text(
                                text = "Real-time geofence alerts and priority pings appear here automatically.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = CrystalColors.InkSecondary
                            )
                        }
                    }
                }
            }
        } else {
            items(visibleAlerts, key = { it.id }) { alert ->
                CrystalCard(cornerRadius = 20.dp, contentPadding = PaddingValues(14.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        val isCritical = alert.severity == "CRITICAL" || alert.severity == "HIGH"
                        CrystalCircleThumbnail(
                            initials = "",
                            topColor = if (isCritical) CrystalColors.RubyBright else CrystalColors.OrangeBright,
                            bottomColor = if (isCritical) CrystalColors.RubyDeep else CrystalColors.OrangeDeep,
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
                                    bgColor = if (isCritical) CrystalColors.RubySoftBg else CrystalColors.GoldSoftBg,
                                    textColor = if (isCritical) CrystalColors.RubyDeep else CrystalColors.GoldDeep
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
    val shape = RoundedCornerShape(20.dp)
    Column(
        modifier = modifier
            .shadow(10.dp, shape, ambientColor = bottomColor.copy(alpha = 0.24f), spotColor = bottomColor.copy(alpha = 0.26f))
            .clip(shape)
            .background(Brush.linearGradient(listOf(Color.White, Color(0xFFFFF8FC), topColor.copy(alpha = 0.08f))))
            .border(1.3.dp, topColor.copy(alpha = 0.35f), shape)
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
            Text(
                text = value,
                style = MaterialTheme.typography.labelLarge,
                fontFamily = JetBrainsMono,
                color = bottomColor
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
