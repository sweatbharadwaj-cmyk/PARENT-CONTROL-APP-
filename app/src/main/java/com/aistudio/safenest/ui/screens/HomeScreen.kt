package com.aistudio.safenest.ui.screens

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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Apps
import androidx.compose.material.icons.filled.BatteryChargingFull
import androidx.compose.material.icons.filled.BatteryStd
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Contacts
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material.icons.filled.Headphones
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.LockOpen
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.NotificationsOff
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Smartphone
import androidx.compose.material.icons.filled.Speed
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
    onToggleAudio: (ManagedDevice) -> Unit,
    onApplyMode: (ManagedDevice, ControlMode) -> Unit,
    onPriorityAlert: (ManagedDevice) -> Unit,
    onAckAlert: (String) -> Unit,
    onNavigateTab: (ControlTab) -> Unit,
    onOpenLinkDevice: () -> Unit,
    onOpenDevicePicker: () -> Unit,
    onOpenPairSyncDialog: () -> Unit
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 112.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Prominent All Profiles & Accounts Strip right at the TOP of Home
        item {
            CrystalCard(cornerRadius = 20.dp, contentPadding = PaddingValues(14.dp)) {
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
                            text = "Tap any profile to switch or add new accounts",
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
                    items(devices, key = { it.id }) { prof ->
                        val isSelected = prof.id == device?.id
                        val initials = prof.profileName.split(" ").take(2).joinToString("") { it.take(1) }.ifBlank { "P" }
                        Column(
                            modifier = Modifier
                                .width(72.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(if (isSelected) Color(0xFFE6F0FF) else Color(0xFFF6F9FE))
                                .border(
                                    width = if (isSelected) 2.dp else 1.dp,
                                    color = if (isSelected) CrystalColors.CobaltPrimary else CrystalColors.BorderLight,
                                    shape = RoundedCornerShape(14.dp)
                                )
                                .clickable { onSelectDevice(prof.id) }
                                .padding(vertical = 8.dp, horizontal = 4.dp)
                                .testTag("profile_strip_${prof.id}"),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Box {
                                CrystalCircleThumbnail(
                                    initials = initials,
                                    topColor = if (isSelected) CrystalColors.CobaltBright else CrystalColors.IndigoBright,
                                    bottomColor = if (isSelected) CrystalColors.CobaltDeep else CrystalColors.IndigoDeep,
                                    size = 46.dp
                                )
                                Box(
                                    modifier = Modifier
                                        .align(Alignment.BottomEnd)
                                        .size(13.dp)
                                        .clip(CircleShape)
                                        .background(if (prof.online) CrystalColors.EmeraldBright else Color(0xFF94A3B8))
                                        .border(2.dp, Color.White, CircleShape)
                                )
                            }
                            Spacer(Modifier.height(5.dp))
                            Text(
                                text = prof.profileName.substringBefore(" "),
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = if (isSelected) FontWeight.ExtraBold else FontWeight.SemiBold,
                                color = if (isSelected) CrystalColors.CobaltDeep else CrystalColors.InkPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }

                    // 360-degree Crystal Circular "+ Add" Card right in the Profiles Carousel
                    item {
                        Column(
                            modifier = Modifier
                                .width(72.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(Color(0xFFECFDF5))
                                .border(1.5.dp, CrystalColors.EmeraldBright.copy(alpha = 0.65f), RoundedCornerShape(14.dp))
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
                CrystalCard {
                    Text(
                        text = "No Profiles Linked Yet",
                        style = MaterialTheme.typography.titleLarge,
                        color = CrystalColors.InkPrimary
                    )
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "Add your first profile to monitor live 3-layer location movement, installed apps, contacts, and .CSV / .DB exports.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = CrystalColors.InkSecondary
                    )
                    Spacer(Modifier.height(14.dp))
                    CrystalShineButton(
                        text = "Add First Profile",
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

        // Flagship Luminous Hero Card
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
                        topColor = CrystalColors.CyanBright,
                        bottomColor = CrystalColors.IndigoDeep,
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
                            color = Color.White.copy(alpha = 0.88f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        if (device.groupName.isNotBlank()) {
                            Text(
                                text = device.groupName,
                                style = MaterialTheme.typography.labelSmall,
                                color = CrystalColors.CyanBright,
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
                                text = if (device.online) "LIVE ONLINE" else "OFFLINE",
                                bgColor = if (device.online) CrystalColors.EmeraldBright.copy(alpha = 0.28f) else Color.Black.copy(alpha = 0.25f),
                                textColor = Color.White
                            )
                            CrystalSquareTag(
                                text = "CODE $pairCodeFormatted",
                                bgColor = Color.White.copy(alpha = 0.22f),
                                textColor = Color.White
                            )
                        }
                    }
                    CrystalCircularGauge(
                        progress = 1f - (usageRatio * 0.6f),
                        centerValue = "${device.battery}%",
                        centerSubtitle = device.networkType,
                        ringColor = if (device.battery > 25) CrystalColors.CyanBright else CrystalColors.AmberBright,
                        size = 72.dp
                    )
                }

                Spacer(Modifier.height(14.dp))

                // Live Active App & Real-Time Location Movement Bar
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(Color.White.copy(alpha = 0.14f))
                        .border(1.dp, Color.White.copy(alpha = 0.26f), RoundedCornerShape(14.dp))
                        .padding(12.dp)
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Filled.Apps, null, tint = CrystalColors.CyanBright, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(6.dp))
                                Text(
                                    text = "Active App: ${device.activeApp}",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = Color.White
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
                                text = "${device.locationLabel} • ${device.routeHistory.size} route stops",
                                style = MaterialTheme.typography.bodyMedium,
                                color = Color.White.copy(alpha = 0.92f),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }

                Spacer(Modifier.height(14.dp))

                // 2x2 Crystal Polished Remote Control Buttons
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    CrystalShineButton(
                        text = if (device.screenLocked) "Unlock" else "Lock Screen",
                        icon = if (device.screenLocked) Icons.Filled.LockOpen else Icons.Filled.Lock,
                        topColor = if (device.screenLocked) CrystalColors.EmeraldBright else CrystalColors.CrimsonBright,
                        bottomColor = if (device.screenLocked) CrystalColors.EmeraldDeep else CrystalColors.CrimsonDeep,
                        onClick = { onToggleLock(device) },
                        modifier = Modifier.weight(1f).testTag("home_lock_button")
                    )
                    CrystalShineButton(
                        text = if (device.alarmRinging) "Stop Alarm" else "Ring Alarm",
                        icon = if (device.alarmRinging) Icons.Filled.NotificationsOff else Icons.Filled.NotificationsActive,
                        topColor = if (device.alarmRinging) CrystalColors.AmberBright else Color(0xFF38BDF8),
                        bottomColor = if (device.alarmRinging) CrystalColors.AmberDeep else Color(0xFF0284C7),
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
                        text = if (device.ambientAudioActive) "Stop Audio" else "Live Audio",
                        icon = Icons.Filled.Headphones,
                        topColor = if (device.ambientAudioActive) CrystalColors.EmeraldBright else CrystalColors.IndigoBright,
                        bottomColor = if (device.ambientAudioActive) CrystalColors.EmeraldDeep else CrystalColors.IndigoDeep,
                        onClick = { onToggleAudio(device) },
                        modifier = Modifier.weight(1f).testTag("home_audio_button")
                    )
                    CrystalShineButton(
                        text = "Priority Ping",
                        icon = Icons.Filled.Warning,
                        topColor = CrystalColors.AmberBright,
                        bottomColor = CrystalColors.AmberDeep,
                        onClick = { onPriorityAlert(device) },
                        modifier = Modifier.weight(1f).testTag("home_ping_button")
                    )
                }

                Spacer(Modifier.height(10.dp))

                CrystalShineButton(
                    text = "6-Digit Pair & PIN-Locked Sync Mode",
                    icon = Icons.Filled.QrCode2,
                    topColor = CrystalColors.CyanBright,
                    bottomColor = Color(0xFF0369A1),
                    onClick = onOpenPairSyncDialog,
                    modifier = Modifier.fillMaxWidth().testTag("home_pair_sync_button")
                )
            }
        }

        // Control Mode Switcher (Normal / Restricted / Lockdown — NO Study Mode, NO Bedtime)
        item {
            CrystalCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Device Control Mode",
                        style = MaterialTheme.typography.titleMedium,
                        color = CrystalColors.InkPrimary
                    )
                    CrystalSquareTag(
                        text = "${devices.size} LINKED",
                        bgColor = Color(0xFFDBEAFE),
                        textColor = CrystalColors.CobaltDeep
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
                            ControlMode.RESTRICTED -> CrystalColors.CobaltBright to CrystalColors.CobaltDeep
                            ControlMode.LOCKDOWN -> CrystalColors.CrimsonBright to CrystalColors.CrimsonDeep
                        }
                        CrystalShineButton(
                            text = mode.label,
                            icon = when (mode) {
                                ControlMode.NORMAL -> Icons.Filled.CheckCircle
                                ControlMode.RESTRICTED -> Icons.Filled.Shield
                                ControlMode.LOCKDOWN -> Icons.Filled.Security
                            },
                            topColor = if (active) topCol else Color(0xFF64748B),
                            bottomColor = if (active) botCol else Color(0xFF334155),
                            onClick = { onApplyMode(device, mode) },
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 12.dp),
                            modifier = Modifier.weight(1f).testTag("mode_${mode.name.lowercase()}_btn")
                        )
                    }
                }
            }
        }

        // Quick Module Tiles (Apps, Contacts+.CSV/.DB, Movement, Link Device)
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                QuickCrystalModuleTile(
                    title = "Installed Apps",
                    value = "${device.apps.size} Apps",
                    subtitle = "${device.totalMinutesUsedToday}m today",
                    icon = Icons.Filled.Apps,
                    topColor = CrystalColors.CobaltBright,
                    bottomColor = CrystalColors.CobaltDeep,
                    onClick = { onNavigateTab(ControlTab.APPS) },
                    modifier = Modifier.weight(1f).testTag("tile_apps")
                )
                QuickCrystalModuleTile(
                    title = "Contacts & .DB",
                    value = "${device.contacts.size} Numbers",
                    subtitle = ".CSV & .DB ready",
                    icon = Icons.Filled.Contacts,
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
                    title = "Live Movement",
                    value = "${device.routeHistory.size} Stops",
                    subtitle = if (device.insideSafeZone) "Inside Safe Zone" else "Outside Zone",
                    icon = Icons.Filled.Speed,
                    topColor = CrystalColors.CyanBright,
                    bottomColor = Color(0xFF0284C7),
                    onClick = { onNavigateTab(ControlTab.MOVEMENT) },
                    modifier = Modifier.weight(1f).testTag("tile_movement")
                )
                QuickCrystalModuleTile(
                    title = "Add / Manage",
                    value = "${devices.size} Profiles",
                    subtitle = "Tap to switch or add",
                    icon = Icons.Filled.Smartphone,
                    topColor = CrystalColors.IndigoBright,
                    bottomColor = CrystalColors.IndigoDeep,
                    onClick = onOpenDevicePicker,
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
                Text(
                    text = "Live Activity Alerts",
                    style = MaterialTheme.typography.titleMedium,
                    color = CrystalColors.InkPrimary
                )
                CrystalShineButton(
                    text = "Add Profile",
                    icon = Icons.Filled.PersonAdd,
                    topColor = CrystalColors.EmeraldBright,
                    bottomColor = CrystalColors.EmeraldDeep,
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                    onClick = onOpenLinkDevice,
                    modifier = Modifier.testTag("home_link_device_button")
                )
            }
        }

        val visibleAlerts = alerts.take(5)
        if (visibleAlerts.isEmpty()) {
            item {
                CrystalCard {
                    Text(
                        text = "All Clear — No Unresolved Alerts",
                        style = MaterialTheme.typography.titleMedium,
                        color = CrystalColors.EmeraldDeep
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "Real-time geofence, contact, and keyword alerts appear here instantly.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = CrystalColors.InkSecondary
                    )
                }
            }
        } else {
            items(visibleAlerts, key = { it.id }) { alert ->
                CrystalCard(cornerRadius = 18.dp, contentPadding = PaddingValues(14.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        val isCritical = alert.severity == "CRITICAL" || alert.severity == "HIGH"
                        CrystalCircleThumbnail(
                            initials = alert.category.take(2),
                            topColor = if (isCritical) CrystalColors.CrimsonBright else CrystalColors.CobaltBright,
                            bottomColor = if (isCritical) CrystalColors.CrimsonDeep else CrystalColors.CobaltDeep,
                            size = 42.dp,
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
                                    bgColor = if (isCritical) Color(0xFFFFE4E6) else Color(0xFFDBEAFE),
                                    textColor = if (isCritical) CrystalColors.CrimsonDeep else CrystalColors.CobaltDeep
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
    val shape = RoundedCornerShape(18.dp)
    Column(
        modifier = modifier
            .shadow(8.dp, shape, ambientColor = bottomColor.copy(alpha = 0.18f))
            .clip(shape)
            .background(Brush.verticalGradient(listOf(Color.White, Color(0xFFF6FAFF))))
            .border(1.dp, CrystalColors.BorderLight, shape)
            .clickable(onClick = onClick)
            .padding(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(40.dp)
                    .shadow(6.dp, CircleShape, ambientColor = bottomColor.copy(alpha = 0.4f))
                    .clip(CircleShape)
                    .background(Brush.linearGradient(listOf(topColor, bottomColor)))
                    .border(1.5.dp, Color.White.copy(alpha = 0.85f), CircleShape),
                contentAlignment = Alignment.Center
            ) {
                Icon(icon, contentDescription = null, tint = Color.White, modifier = Modifier.size(20.dp))
            }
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
