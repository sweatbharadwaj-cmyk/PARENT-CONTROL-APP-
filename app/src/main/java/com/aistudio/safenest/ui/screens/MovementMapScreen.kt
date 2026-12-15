package com.aistudio.safenest.ui.screens

import android.Manifest
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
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
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddLocationAlt
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.GpsFixed
import androidx.compose.material.icons.filled.Layers
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.Route
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.aistudio.safenest.data.model.GeofenceZone
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.data.telemetry.RealDeviceTelemetry
import com.aistudio.safenest.ui.components.CrystalCard
import com.aistudio.safenest.ui.components.CrystalCircleThumbnail
import com.aistudio.safenest.ui.components.CrystalShineButton
import com.aistudio.safenest.ui.components.CrystalSquareTag
import com.aistudio.safenest.ui.components.InteractiveLayeredMap
import com.aistudio.safenest.ui.components.MapDetailsConfig
import com.aistudio.safenest.ui.components.MapLayerType
import com.aistudio.safenest.ui.components.RainbowCrystalButton
import com.aistudio.safenest.ui.theme.CrystalColors
import com.aistudio.safenest.ui.theme.JetBrainsMono
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun MovementMapScreen(
    device: ManagedDevice?,
    geofences: List<GeofenceZone>,
    onSyncRealGpsNow: (ManagedDevice) -> Unit,
    onOpenPairSyncDialog: () -> Unit,
    onAddGeofence: (String, Double, Double, Int, String) -> Unit,
    onToggleGeofence: (GeofenceZone) -> Unit,
    onDeleteGeofence: (String) -> Unit
) {
    val context = LocalContext.current
    var showAddZoneDialog by remember { mutableStateOf(false) }
    var activeLayer by remember { mutableStateOf(MapLayerType.DEFAULT) }
    var detailsConfig by remember { mutableStateOf(MapDetailsConfig()) }
    var isFullscreenMap by remember { mutableStateOf(false) }
    var permissionNotice by remember { mutableStateOf<String?>(null) }

    val locationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        val granted = grants[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            grants[Manifest.permission.ACCESS_COARSE_LOCATION] == true ||
            RealDeviceTelemetry.hasLocationPermission(context)
        if (granted) {
            permissionNotice = null
            device?.let { onSyncRealGpsNow(it) }
        } else {
            permissionNotice = "Location permission is required to read real hardware GPS."
        }
    }

    if (device == null) {
        Column(
            modifier = Modifier.fillMaxSize().padding(20.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            CrystalCircleThumbnail(
                initials = "",
                topColor = CrystalColors.OrangeBright,
                bottomColor = CrystalColors.OrangeDeep,
                icon = Icons.Filled.Explore,
                size = 56.dp
            )
            Spacer(Modifier.height(10.dp))
            Text("Add a profile first to track real-time satellite GPS.", color = CrystalColors.InkSecondary)
        }
        return
    }

    val pulseTransition = rememberInfiniteTransition(label = "radarPulse")
    val pulseRadius by pulseTransition.animateFloat(
        initialValue = 12f,
        targetValue = 52f,
        animationSpec = infiniteRepeatable(tween(1700), RepeatMode.Restart),
        label = "pulseRadius"
    )
    val pulseAlpha by pulseTransition.animateFloat(
        initialValue = 0.65f,
        targetValue = 0f,
        animationSpec = infiniteRepeatable(tween(1700), RepeatMode.Restart),
        label = "pulseAlpha"
    )

    val timeFmt = remember { SimpleDateFormat("hh:mm a", Locale.getDefault()) }
    val hasValidGps = !(device.lat == 0.0 && device.lng == 0.0)
    val timelineOrbs = listOf(
        CrystalColors.EmeraldBright to CrystalColors.EmeraldDeep,
        CrystalColors.OrangeBright to CrystalColors.OrangeDeep,
        CrystalColors.MagentaBright to CrystalColors.MagentaDeep,
        CrystalColors.GoldBright to CrystalColors.GoldDeep,
        CrystalColors.VioletBright to CrystalColors.VioletDeep
    )

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Live Interactive 3-Layer Google Maps-Style View
        item {
            CrystalCard(cornerRadius = 24.dp, contentPadding = PaddingValues(14.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Layers, null, tint = CrystalColors.MagentaPrimary, modifier = Modifier.size(20.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "Live 3-Layer Real GPS Map",
                            style = MaterialTheme.typography.titleMedium,
                            color = CrystalColors.InkPrimary
                        )
                    }
                    CrystalSquareTag(
                        text = "${String.format("%.1f", device.speedKmh)} KM/H",
                        bgColor = CrystalColors.OrangeSoftBg,
                        textColor = CrystalColors.OrangeDeep
                    )
                }

                Spacer(Modifier.height(10.dp))

                InteractiveLayeredMap(
                    device = device,
                    geofences = geofences,
                    activeLayer = activeLayer,
                    onSelectLayer = { activeLayer = it },
                    detailsConfig = detailsConfig,
                    onUpdateDetails = { detailsConfig = it },
                    pulseRadius = pulseRadius,
                    pulseAlpha = pulseAlpha,
                    isFullscreen = false,
                    onToggleFullscreen = { isFullscreenMap = true },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(340.dp)
                )

                Spacer(Modifier.height(12.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = device.locationLabel,
                            style = MaterialTheme.typography.titleMedium,
                            color = CrystalColors.InkPrimary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = if (hasValidGps) {
                                "LAT ${String.format("%.5f", device.lat)}  •  LNG ${String.format("%.5f", device.lng)}  •  ±${device.accuracy}m"
                            } else {
                                "No fake coordinates — tap Sync Real GPS below"
                            },
                            style = MaterialTheme.typography.labelSmall,
                            fontFamily = JetBrainsMono,
                            color = CrystalColors.InkSecondary
                        )
                    }
                    Spacer(Modifier.width(8.dp))
                    CrystalSquareTag(
                        text = if (!hasValidGps) "AWAITING GPS" else if (device.insideSafeZone) "SAFE ZONE" else "ALERT ZONE",
                        bgColor = if (!hasValidGps) CrystalColors.GoldSoftBg else if (device.insideSafeZone) CrystalColors.EmeraldSoftBg else CrystalColors.RubySoftBg,
                        textColor = if (!hasValidGps) CrystalColors.GoldDeep else if (device.insideSafeZone) CrystalColors.EmeraldDeep else CrystalColors.RubyDeep
                    )
                }

                Spacer(Modifier.height(12.dp))

                if (!permissionNotice.isNullOrBlank()) {
                    Text(
                        text = permissionNotice.orEmpty(),
                        style = MaterialTheme.typography.labelMedium,
                        color = CrystalColors.RubyDeep,
                        fontWeight = FontWeight.SemiBold
                    )
                    Spacer(Modifier.height(8.dp))
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    RainbowCrystalButton(
                        text = "Sync Real GPS",
                        icon = Icons.Filled.GpsFixed,
                        onClick = {
                            if (RealDeviceTelemetry.hasLocationPermission(context)) {
                                permissionNotice = null
                                onSyncRealGpsNow(device)
                            } else {
                                locationPermissionLauncher.launch(
                                    arrayOf(
                                        Manifest.permission.ACCESS_FINE_LOCATION,
                                        Manifest.permission.ACCESS_COARSE_LOCATION
                                    )
                                )
                            }
                        },
                        modifier = Modifier.weight(1f).testTag("sync_real_gps_btn")
                    )
                    CrystalShineButton(
                        text = "Pair Phone",
                        icon = Icons.Filled.QrCode2,
                        topColor = CrystalColors.EmeraldBright,
                        bottomColor = CrystalColors.EmeraldDeep,
                        onClick = onOpenPairSyncDialog,
                        modifier = Modifier.weight(1f).testTag("map_pair_phone_btn")
                    )
                }
            }
        }

        // Chronological Real GPS Timeline
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Route, null, tint = CrystalColors.OrangePrimary, modifier = Modifier.size(19.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = "Real GPS Timeline (${device.routeHistory.size} fixes)",
                        style = MaterialTheme.typography.titleMedium,
                        color = CrystalColors.InkPrimary
                    )
                }
            }
        }

        val reversedRoute = device.routeHistory.reversed()
        if (reversedRoute.isEmpty()) {
            item {
                CrystalCard {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        CrystalCircleThumbnail(
                            initials = "",
                            topColor = CrystalColors.GoldBright,
                            bottomColor = CrystalColors.OrangeDeep,
                            icon = Icons.Filled.LocationOn,
                            size = 42.dp
                        )
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Waiting for Real Satellite Fixes", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                            Text(
                                "Tap 'Sync Real GPS' or activate PIN-Locked Device Sync Mode on the second phone to stream genuine live coordinates.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = CrystalColors.InkSecondary
                            )
                        }
                    }
                }
            }
        } else {
            itemsIndexed(reversedRoute, key = { idx, pt -> "${pt.timestampMs}_$idx" }) { idx, pt ->
                val isLatest = idx == 0
                val (orbTop, orbBot) = timelineOrbs[idx % timelineOrbs.size]
                CrystalCard(cornerRadius = 18.dp, contentPadding = PaddingValues(12.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        CrystalCircleThumbnail(
                            initials = if (isLatest) "NOW" else "${reversedRoute.size - idx}",
                            topColor = orbTop,
                            bottomColor = orbBot,
                            size = 42.dp
                        )
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = pt.label,
                                style = MaterialTheme.typography.titleMedium,
                                color = CrystalColors.InkPrimary
                            )
                            Text(
                                text = "${String.format("%.5f", pt.lat)}, ${String.format("%.5f", pt.lng)} • ${String.format("%.1f", pt.speedKmh)} km/h",
                                style = MaterialTheme.typography.labelSmall,
                                fontFamily = JetBrainsMono,
                                color = CrystalColors.InkSecondary
                            )
                        }
                        Text(
                            text = timeFmt.format(Date(pt.timestampMs.takeIf { it > 0 } ?: System.currentTimeMillis())),
                            style = MaterialTheme.typography.labelMedium,
                            color = CrystalColors.MagentaDeep
                        )
                    }
                }
            }
        }

        // Geofence Zones Header + Add Button
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Shield, null, tint = CrystalColors.EmeraldPrimary, modifier = Modifier.size(19.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = "Geofence Zones (${geofences.size})",
                        style = MaterialTheme.typography.titleMedium,
                        color = CrystalColors.InkPrimary
                    )
                }
                CrystalShineButton(
                    text = "Add Zone",
                    icon = Icons.Filled.AddLocationAlt,
                    topColor = CrystalColors.VioletBright,
                    bottomColor = CrystalColors.VioletDeep,
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                    onClick = { showAddZoneDialog = true },
                    modifier = Modifier.testTag("add_geofence_btn")
                )
            }
        }

        items(geofences, key = { it.id }) { zone ->
            val isRestricted = zone.type == "RESTRICTED"
            CrystalCard(cornerRadius = 18.dp, contentPadding = PaddingValues(14.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    CrystalCircleThumbnail(
                        initials = "",
                        topColor = if (isRestricted) CrystalColors.RubyBright else CrystalColors.EmeraldBright,
                        bottomColor = if (isRestricted) CrystalColors.RubyDeep else CrystalColors.EmeraldDeep,
                        icon = if (isRestricted) Icons.Filled.Warning else Icons.Filled.GpsFixed,
                        size = 44.dp
                    )
                    Spacer(Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = zone.name,
                            style = MaterialTheme.typography.titleMedium,
                            color = CrystalColors.InkPrimary
                        )
                        Text(
                            text = "${zone.type} • Radius ${zone.radiusMeters}m",
                            style = MaterialTheme.typography.labelMedium,
                            color = CrystalColors.InkSecondary
                        )
                    }
                    Switch(
                        checked = zone.active,
                        onCheckedChange = { onToggleGeofence(zone) },
                        colors = SwitchDefaults.colors(
                            checkedThumbColor = Color.White,
                            checkedTrackColor = CrystalColors.EmeraldPrimary,
                            uncheckedThumbColor = Color.White,
                            uncheckedTrackColor = CrystalColors.QuartzBright.copy(alpha = 0.45f)
                        )
                    )
                    IconButton(onClick = { onDeleteGeofence(zone.id) }) {
                        Icon(Icons.Filled.Delete, contentDescription = "Delete zone", tint = CrystalColors.RubyDeep)
                    }
                }
            }
        }
    }

    if (showAddZoneDialog) {
        var name by remember { mutableStateOf("") }
        var radiusText by remember { mutableStateOf("600") }
        var zoneType by remember { mutableStateOf("SAFE") }

        AlertDialog(
            onDismissRequest = { showAddZoneDialog = false },
            title = { Text("Create Geofence Zone", fontWeight = FontWeight.Bold, color = CrystalColors.InkPrimary) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = name,
                        onValueChange = { name = it },
                        label = { Text("Zone Name (e.g. Home, School)") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = radiusText,
                        onValueChange = { radiusText = it.filter { ch -> ch.isDigit() } },
                        label = { Text("Radius (meters)") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        CrystalShineButton(
                            text = "Safe Zone",
                            topColor = if (zoneType == "SAFE") CrystalColors.EmeraldBright else CrystalColors.QuartzBright,
                            bottomColor = if (zoneType == "SAFE") CrystalColors.EmeraldDeep else CrystalColors.QuartzDeep,
                            onClick = { zoneType = "SAFE" },
                            modifier = Modifier.weight(1f)
                        )
                        CrystalShineButton(
                            text = "Restricted",
                            topColor = if (zoneType == "RESTRICTED") CrystalColors.RubyBright else CrystalColors.QuartzBright,
                            bottomColor = if (zoneType == "RESTRICTED") CrystalColors.RubyDeep else CrystalColors.QuartzDeep,
                            onClick = { zoneType = "RESTRICTED" },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            },
            confirmButton = {
                CrystalShineButton(
                    text = "Save Zone",
                    icon = Icons.Filled.CheckCircle,
                    topColor = CrystalColors.EmeraldBright,
                    bottomColor = CrystalColors.EmeraldDeep,
                    onClick = {
                        val r = radiusText.toIntOrNull()?.coerceIn(25, 50000) ?: 500
                        val targetLat = if (hasValidGps) device.lat else 20.5937
                        val targetLng = if (hasValidGps) device.lng else 78.9629
                        onAddGeofence(name, targetLat, targetLng, r, zoneType)
                        showAddZoneDialog = false
                    }
                )
            },
            dismissButton = {
                CrystalShineButton(
                    text = "Cancel",
                    topColor = CrystalColors.QuartzBright,
                    bottomColor = CrystalColors.QuartzDeep,
                    onClick = { showAddZoneDialog = false }
                )
            }
        )
    }

    if (isFullscreenMap) {
        Dialog(
            onDismissRequest = { isFullscreenMap = false },
            properties = DialogProperties(usePlatformDefaultWidth = false)
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .statusBarsPadding()
            ) {
                InteractiveLayeredMap(
                    device = device,
                    geofences = geofences,
                    activeLayer = activeLayer,
                    onSelectLayer = { activeLayer = it },
                    detailsConfig = detailsConfig,
                    onUpdateDetails = { detailsConfig = it },
                    pulseRadius = pulseRadius,
                    pulseAlpha = pulseAlpha,
                    isFullscreen = true,
                    onToggleFullscreen = { isFullscreenMap = false },
                    modifier = Modifier.fillMaxSize()
                )
            }
        }
    }
}
