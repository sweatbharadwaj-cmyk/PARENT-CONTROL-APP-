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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.BatteryStd
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.DevicesOther
import androidx.compose.material.icons.filled.GridView
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.LockOpen
import androidx.compose.material.icons.filled.Memory
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.OpenInNew
import androidx.compose.material.icons.filled.PushPin
import androidx.compose.material.icons.filled.Radar
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.data.telemetry.RealDeviceTelemetry
import com.aistudio.safenest.ui.components.CrystalCard
import com.aistudio.safenest.ui.components.CrystalCircleThumbnail
import com.aistudio.safenest.ui.components.CrystalHeroCard
import com.aistudio.safenest.ui.components.CrystalShineButton
import com.aistudio.safenest.ui.components.CrystalSquareTag
import com.aistudio.safenest.ui.components.WaterdropPill
import com.aistudio.safenest.ui.theme.CrystalColors
import com.aistudio.safenest.ui.theme.JetBrainsMono
import java.util.Locale

@Composable
fun MirrorScreen(
    devices: List<ManagedDevice>,
    quadSlots: List<String>,
    onToggleLock: (ManagedDevice) -> Unit,
    onToggleAlarm: (ManagedDevice) -> Unit,
    onRequestRemoteLocatePing: (ManagedDevice) -> Unit,
    onSelectDevice: (String) -> Unit,
    onUpdateQuadSlots: (List<String>) -> Unit
) {
    val activeSlotDevices = if (quadSlots.isNotEmpty()) {
        quadSlots.mapNotNull { id -> devices.firstOrNull { it.id == id } }.ifEmpty { devices.take(4) }
    } else {
        devices.take(4)
    }

    val waterViewportGradients = listOf(
        listOf(Color(0x9E0284C7), Color(0x9E06B6D4)),
        listOf(Color(0x9E0891B2), Color(0x9E10B981)),
        listOf(Color(0x9E0EA5E9), Color(0x9E0369A1)),
        listOf(Color(0x9E0D9488), Color(0x9E0284C7))
    )

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            CrystalHeroCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Live Telemetry Monitor Wall",
                            style = MaterialTheme.typography.titleLarge,
                            color = Color.White
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "Monitor real-time status, battery, foreground app, speed, and trigger remote Lock, Alarm, or Locate Ping across up to 4 phones.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = Color.White.copy(alpha = 0.90f)
                        )
                    }
                    Spacer(Modifier.width(10.dp))
                    CrystalCircleThumbnail(
                        initials = "",
                        topColor = CrystalColors.WaterDropIce,
                        bottomColor = CrystalColors.WaterDropSapphire,
                        icon = Icons.Filled.DevicesOther,
                        size = 48.dp
                    )
                }
            }
        }

        if (activeSlotDevices.isEmpty()) {
            item {
                CrystalCard {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        CrystalCircleThumbnail(
                            initials = "",
                            topColor = CrystalColors.WaterDropAqua,
                            bottomColor = CrystalColors.WaterDropSapphire,
                            icon = Icons.Filled.DevicesOther,
                            size = 44.dp
                        )
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text("No Linked Devices Yet", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                            Text(
                                "Add a profile from Home to monitor live device telemetry on this wall.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = CrystalColors.InkSecondary
                            )
                        }
                    }
                }
            }
        } else {
            val rows = activeSlotDevices.chunked(2)
            items(rows.size) { rowIdx ->
                val rowItems = rows[rowIdx]
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    rowItems.forEachIndexed { colIdx, dev ->
                        val gradientIdx = (rowIdx * 2 + colIdx) % waterViewportGradients.size
                        MirrorDeviceTile(
                            device = dev,
                            liveGradient = waterViewportGradients[gradientIdx],
                            onFocus = { onSelectDevice(dev.id) },
                            onToggleLock = { onToggleLock(dev) },
                            onToggleAlarm = { onToggleAlarm(dev) },
                            onRequestLocatePing = { onRequestRemoteLocatePing(dev) },
                            modifier = Modifier.weight(1f)
                        )
                    }
                    if (rowItems.size == 1) {
                        Spacer(Modifier.weight(1f))
                    }
                }
            }
        }

        if (devices.size > 1) {
            item {
                CrystalCard {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.PushPin, null, tint = CrystalColors.WaterDropAqua, modifier = Modifier.size(19.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "Pin Devices to Monitor Wall",
                            style = MaterialTheme.typography.titleMedium,
                            color = CrystalColors.InkPrimary
                        )
                    }
                    Spacer(Modifier.height(10.dp))
                    devices.forEach { dev ->
                        val pinned = activeSlotDevices.any { it.id == dev.id }
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 4.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(dev.profileName, style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                                Text(dev.deviceModel, style = MaterialTheme.typography.bodyMedium, color = CrystalColors.InkSecondary)
                            }
                            WaterdropPill(
                                text = if (pinned) "Pinned" else "Pin",
                                icon = if (pinned) Icons.Filled.CheckCircle else Icons.Filled.PushPin,
                                selected = pinned,
                                accentColor = if (pinned) CrystalColors.EmeraldPrimary else CrystalColors.WaterDropAqua,
                                onClick = {
                                    val currentIds = activeSlotDevices.map { it.id }
                                    val next = if (pinned && currentIds.size > 1) {
                                        currentIds - dev.id
                                    } else if (!pinned) {
                                        (currentIds + dev.id).take(4)
                                    } else currentIds
                                    onUpdateQuadSlots(next)
                                }
                            )
                        }
                    }
                }
            }
        }
        // Real Android Hardware & Sensor Telemetry Card (Battery Temp, RAM, Storage, Ringer)
        item {
            val context = LocalContext.current
            var refreshTick by remember { mutableIntStateOf(0) }
            val hw = remember(refreshTick) { RealDeviceTelemetry.readHardwareStatus(context) }

            CrystalCard(cornerRadius = 22.dp) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Memory, null, tint = CrystalColors.WaterDropAqua, modifier = Modifier.size(19.dp))
                        Spacer(Modifier.width(8.dp))
                        Column {
                            Text("This Phone Hardware Sensors", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                            Text(hw.deviceModel, style = MaterialTheme.typography.labelSmall, color = CrystalColors.InkSecondary)
                        }
                    }
                    CrystalShineButton(
                        text = "Scan",
                        icon = Icons.Filled.Refresh,
                        topColor = CrystalColors.WaterDropAqua,
                        bottomColor = CrystalColors.WaterDropSapphire,
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                        onClick = { refreshTick++ }
                    )
                }
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    SensorStatChip("Battery", "${hw.batteryPercent}% (${String.format(Locale.US, "%.1f", hw.batteryTempCelsius)}°C)", Modifier.weight(1f))
                    SensorStatChip("Ringer", "${hw.ringerModeLabel} • ${hw.networkType}", Modifier.weight(1f))
                }
                Spacer(Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    SensorStatChip("Free RAM", "${String.format(Locale.US, "%.1f", hw.ramFreeGb)} / ${String.format(Locale.US, "%.1f", hw.ramTotalGb)} GB", Modifier.weight(1f))
                    SensorStatChip("Storage", "${String.format(Locale.US, "%.1f", hw.storageFreeGb)} / ${String.format(Locale.US, "%.0f", hw.storageTotalGb)} GB", Modifier.weight(1f))
                }
            }
        }
    }
}

@Composable
private fun SensorStatChip(label: String, value: String, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .background(Color.White.copy(alpha = 0.56f))
            .border(1.dp, CrystalColors.WaterDropIce.copy(alpha = 0.72f), RoundedCornerShape(14.dp))
            .padding(horizontal = 10.dp, vertical = 8.dp)
    ) {
        Text(label, style = MaterialTheme.typography.labelSmall, color = CrystalColors.InkSecondary)
        Text(
            text = value,
            style = MaterialTheme.typography.labelLarge,
            fontFamily = JetBrainsMono,
            fontWeight = FontWeight.Bold,
            color = CrystalColors.InkPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun MirrorDeviceTile(
    device: ManagedDevice,
    liveGradient: List<Color>,
    onFocus: () -> Unit,
    onToggleLock: () -> Unit,
    onToggleAlarm: () -> Unit,
    onRequestLocatePing: () -> Unit,
    modifier: Modifier = Modifier
) {
    val totalMinToday = device.apps.sumOf { it.minutesUsedToday }
    val topApp = device.apps.maxByOrNull { it.minutesUsedToday }

    CrystalCard(modifier = modifier, cornerRadius = 22.dp, contentPadding = PaddingValues(12.dp)) {
        // Translucent Waterdrop Crystal Telemetry Viewport (clickable to focus device)
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(160.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(
                    Brush.linearGradient(
                        if (device.screenLocked) {
                            listOf(Color(0xB8F43F5E), Color(0xB8BE123C))
                        } else {
                            liveGradient
                        }
                    )
                )
                .drawWithContent {
                    drawRect(
                        brush = Brush.verticalGradient(
                            colors = listOf(Color.White.copy(alpha = 0.36f), Color.Transparent),
                            startY = 0f,
                            endY = size.height * 0.40f
                        )
                    )
                    drawContent()
                }
                .border(
                    1.4.dp,
                    Color.White.copy(alpha = 0.78f),
                    RoundedCornerShape(16.dp)
                )
                .clickable(onClick = onFocus)
                .padding(10.dp)
                .testTag("mirror_tile_${device.id}")
        ) {
            Column(
                modifier = Modifier.fillMaxSize(),
                verticalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    CrystalSquareTag(
                        text = if (device.screenLocked) "LOCKED" else if (device.online) "LIVE" else "IDLE",
                        bgColor = if (device.screenLocked) Color.White.copy(alpha = 0.28f) else CrystalColors.EmeraldBright.copy(alpha = 0.65f),
                        textColor = Color.White
                    )
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.BatteryStd, null, tint = Color.White, modifier = Modifier.size(13.dp))
                        Text(
                            text = if (device.battery > 0) "${device.battery}%" else "--",
                            style = MaterialTheme.typography.labelSmall,
                            fontFamily = JetBrainsMono,
                            color = Color.White
                        )
                    }
                }

                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                    CrystalCircleThumbnail(
                        initials = "",
                        topColor = if (device.screenLocked) CrystalColors.RubyBright else CrystalColors.WaterDropIce,
                        bottomColor = if (device.screenLocked) CrystalColors.RubyDeep else CrystalColors.WaterDropSapphire,
                        icon = if (device.screenLocked) Icons.Filled.Lock else Icons.Filled.GridView,
                        size = 40.dp
                    )
                    Spacer(Modifier.height(5.dp))
                    Text(
                        text = if (device.screenLocked) "Screen Locked" else device.activeApp,
                        style = MaterialTheme.typography.labelLarge,
                        color = Color.White,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = if (topApp != null && totalMinToday > 0) {
                            "${totalMinToday}m • ${topApp.appName}"
                        } else {
                            "${String.format(Locale.US, "%.1f", device.speedKmh)} km/h • ${device.activeMode.label}"
                        },
                        style = MaterialTheme.typography.labelSmall,
                        color = Color.White.copy(alpha = 0.86f),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.LocationOn, null, tint = Color(0xFFBAE6FD), modifier = Modifier.size(12.dp))
                    Spacer(Modifier.width(3.dp))
                    Text(
                        text = device.locationLabel,
                        style = MaterialTheme.typography.labelSmall,
                        color = Color.White.copy(alpha = 0.92f),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }

        Spacer(Modifier.height(10.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = device.profileName,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    color = CrystalColors.InkPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = "${device.deviceModel} • ${device.networkType}",
                    style = MaterialTheme.typography.labelSmall,
                    color = CrystalColors.InkSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Icon(
                imageVector = Icons.Filled.OpenInNew,
                contentDescription = "Open device",
                tint = CrystalColors.WaterDropAqua,
                modifier = Modifier
                    .size(20.dp)
                    .clickable(onClick = onFocus)
            )
        }

        Spacer(Modifier.height(10.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            CrystalShineButton(
                text = if (device.screenLocked) "Open" else "Lock",
                icon = if (device.screenLocked) Icons.Filled.LockOpen else Icons.Filled.Lock,
                topColor = if (device.screenLocked) CrystalColors.EmeraldBright else CrystalColors.RubyBright,
                bottomColor = if (device.screenLocked) CrystalColors.EmeraldDeep else CrystalColors.RubyDeep,
                contentPadding = PaddingValues(horizontal = 6.dp, vertical = 8.dp),
                onClick = onToggleLock,
                modifier = Modifier.weight(1f)
            )
            CrystalShineButton(
                text = "Ring",
                icon = Icons.Filled.NotificationsActive,
                topColor = CrystalColors.GoldBright,
                bottomColor = CrystalColors.GoldDeep,
                contentPadding = PaddingValues(horizontal = 6.dp, vertical = 8.dp),
                onClick = onToggleAlarm,
                modifier = Modifier.weight(1f)
            )
        }

        Spacer(Modifier.height(6.dp))

        CrystalShineButton(
            text = if (device.ambientAudioActive) "Pinging GPS..." else "Locate Ping",
            icon = Icons.Filled.Radar,
            topColor = CrystalColors.WaterDropAqua,
            bottomColor = CrystalColors.WaterDropSapphire,
            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
            onClick = onRequestLocatePing,
            modifier = Modifier.fillMaxWidth()
        )
    }
}
