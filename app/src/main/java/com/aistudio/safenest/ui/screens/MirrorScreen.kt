package com.aistudio.safenest.ui.screens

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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Apps
import androidx.compose.material.icons.filled.BatteryStd
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.LockOpen
import androidx.compose.material.icons.filled.Monitor
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.ui.components.CrystalCard
import com.aistudio.safenest.ui.components.CrystalCircleThumbnail
import com.aistudio.safenest.ui.components.CrystalHeroCard
import com.aistudio.safenest.ui.components.CrystalShineButton
import com.aistudio.safenest.ui.components.CrystalSquareTag
import com.aistudio.safenest.ui.theme.CrystalColors
import com.aistudio.safenest.ui.theme.JetBrainsMono

@Composable
fun MirrorScreen(
    devices: List<ManagedDevice>,
    quadSlots: List<String>,
    onToggleLock: (ManagedDevice) -> Unit,
    onToggleAlarm: (ManagedDevice) -> Unit,
    onSelectDevice: (String) -> Unit,
    onUpdateQuadSlots: (List<String>) -> Unit
) {
    val activeSlotDevices = if (quadSlots.isNotEmpty()) {
        quadSlots.mapNotNull { id -> devices.firstOrNull { it.id == id } }.ifEmpty { devices.take(4) }
    } else {
        devices.take(4)
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 112.dp),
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
                            text = "Live Screen Monitor Wall",
                            style = MaterialTheme.typography.titleLarge,
                            color = Color.White
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "Observe active apps, screen lock states, and trigger instant remote controls across up to 4 devices.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = Color.White.copy(alpha = 0.88f)
                        )
                    }
                    Spacer(Modifier.width(10.dp))
                    CrystalCircleThumbnail(
                        initials = "",
                        topColor = CrystalColors.CyanBright,
                        bottomColor = CrystalColors.IndigoDeep,
                        icon = Icons.Filled.Monitor,
                        size = 48.dp
                    )
                }
            }
        }

        if (activeSlotDevices.isEmpty()) {
            item {
                CrystalCard {
                    Text("No linked devices available for live mirror.", color = CrystalColors.InkSecondary)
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
                    rowItems.forEach { dev ->
                        MirrorDeviceTile(
                            device = dev,
                            onFocus = { onSelectDevice(dev.id) },
                            onToggleLock = { onToggleLock(dev) },
                            onToggleAlarm = { onToggleAlarm(dev) },
                            modifier = Modifier.weight(1f)
                        )
                    }
                    if (rowItems.size == 1) {
                        Spacer(Modifier.weight(1f))
                    }
                }
            }
        }

        // Slot pin controls
        if (devices.size > 1) {
            item {
                CrystalCard {
                    Text(
                        text = "Pin Devices to Monitor Wall",
                        style = MaterialTheme.typography.titleMedium,
                        color = CrystalColors.InkPrimary
                    )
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
                            CrystalShineButton(
                                text = if (pinned) "Pinned" else "Pin",
                                topColor = if (pinned) CrystalColors.EmeraldBright else CrystalColors.CobaltBright,
                                bottomColor = if (pinned) CrystalColors.EmeraldDeep else CrystalColors.CobaltDeep,
                                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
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
    }
}

@Composable
private fun MirrorDeviceTile(
    device: ManagedDevice,
    onFocus: () -> Unit,
    onToggleLock: () -> Unit,
    onToggleAlarm: () -> Unit,
    modifier: Modifier = Modifier
) {
    CrystalCard(modifier = modifier, cornerRadius = 18.dp, contentPadding = PaddingValues(12.dp)) {
        // Dark screen mirror viewport simulation of live active state
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(144.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(
                    Brush.verticalGradient(
                        if (device.screenLocked) {
                            listOf(Color(0xFF3F0D1D), Color(0xFF1F0710))
                        } else {
                            listOf(Color(0xFF0E2148), Color(0xFF0A1530))
                        }
                    )
                )
                .border(
                    1.dp,
                    if (device.screenLocked) CrystalColors.CrimsonBright.copy(alpha = 0.6f)
                    else CrystalColors.CyanBright.copy(alpha = 0.45f),
                    RoundedCornerShape(14.dp)
                )
                .padding(10.dp)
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
                        text = if (device.screenLocked) "LOCKED" else "LIVE",
                        bgColor = if (device.screenLocked) CrystalColors.CrimsonBright else CrystalColors.EmeraldBright,
                        textColor = Color.White
                    )
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.BatteryStd, null, tint = Color.White, modifier = Modifier.size(13.dp))
                        Text(
                            text = "${device.battery}%",
                            style = MaterialTheme.typography.labelSmall,
                            fontFamily = JetBrainsMono,
                            color = Color.White
                        )
                    }
                }

                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                    CrystalCircleThumbnail(
                        initials = device.activeApp.take(2),
                        topColor = if (device.screenLocked) CrystalColors.CrimsonBright else CrystalColors.CyanBright,
                        bottomColor = if (device.screenLocked) CrystalColors.CrimsonDeep else CrystalColors.CobaltDeep,
                        icon = if (device.screenLocked) Icons.Filled.Lock else Icons.Filled.Apps,
                        size = 42.dp
                    )
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = if (device.screenLocked) "Screen Locked" else device.activeApp,
                        style = MaterialTheme.typography.labelLarge,
                        color = Color.White,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Text(
                    text = device.locationLabel,
                    style = MaterialTheme.typography.labelSmall,
                    color = Color.White.copy(alpha = 0.72f),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }

        Spacer(Modifier.height(10.dp))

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

        Spacer(Modifier.height(10.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            CrystalShineButton(
                text = if (device.screenLocked) "Open" else "Lock",
                icon = if (device.screenLocked) Icons.Filled.LockOpen else Icons.Filled.Lock,
                topColor = if (device.screenLocked) CrystalColors.EmeraldBright else CrystalColors.CrimsonBright,
                bottomColor = if (device.screenLocked) CrystalColors.EmeraldDeep else CrystalColors.CrimsonDeep,
                contentPadding = PaddingValues(horizontal = 6.dp, vertical = 8.dp),
                onClick = onToggleLock,
                modifier = Modifier.weight(1f)
            )
            CrystalShineButton(
                text = "Ring",
                icon = Icons.Filled.NotificationsActive,
                topColor = CrystalColors.CobaltBright,
                bottomColor = CrystalColors.CobaltDeep,
                contentPadding = PaddingValues(horizontal = 6.dp, vertical = 8.dp),
                onClick = onToggleAlarm,
                modifier = Modifier.weight(1f)
            )
        }
    }
}
