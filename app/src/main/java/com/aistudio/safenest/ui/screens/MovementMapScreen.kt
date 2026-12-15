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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddLocationAlt
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.GpsFixed
import androidx.compose.material.icons.filled.Layers
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.Route
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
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
            Text("Link a device to track live location movement.", color = CrystalColors.InkSecondary)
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

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 112.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Live Interactive 3-Layer Google Maps-Style View (Default | Satellite | Terrain)
        item {
            CrystalCard(cornerRadius = 22.dp, contentPadding = PaddingValues(14.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Layers, null, tint = CrystalColors.CobaltPrimary, modifier = Modifier.size(20.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "Live 3-Layer Map",
                            style = MaterialTheme.typography.titleMedium,
                            color = CrystalColors.InkPrimary
                        )
                    }
                    CrystalSquareTag(
                        text = "${String.format("%.1f", device.speedKmh)} KM/H",
                        bgColor = Color(0xFFDBEAFE),
                        textColor = CrystalColors.CobaltDeep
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
                            text = "LAT ${String.format("%.5f", device.lat)}  •  LNG ${String.format("%.5f", device.lng)}  •  ±${device.accuracy}m",
                            style = MaterialTheme.typography.labelSmall,
                            fontFamily = JetBrainsMono,
                            color = CrystalColors.InkSecondary
                        )
                    }
                    CrystalSquareTag(
                        text = if (device.insideSafeZone) "SAFE ZONE" else "ALERT ZONE",
                        bgColor = if (device.insideSafeZone) Color(0xFFD1FAE5) else Color(0xFFFFE4E6),
                        textColor = if (device.insideSafeZone) CrystalColors.EmeraldDeep else CrystalColors.CrimsonDeep
                    )
                }

                Spacer(Modifier.height(12.dp))

                if (!permissionNotice.isNullOrBlank()) {
                    Text(
                        text = permissionNotice.orEmpty(),
                        style = MaterialTheme.typography.labelMedium,
                        color = CrystalColors.CrimsonDeep,
                        fontWeight = FontWeight.SemiBold
                    )
                    Spacer(Modifier.height(8.dp))
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    CrystalShineButton(
                        text = "Sync Real GPS",
                        icon = Icons.Filled.GpsFixed,
                        topColor = CrystalColors.CobaltBright,
                        bottomColor = CrystalColors.CobaltDeep,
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

        // Chronological Movement Trail ("Where Device Traveled")
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Route, null, tint = CrystalColors.CobaltPrimary, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = "Movement Timeline (${device.routeHistory.size} stops)",
                        style = MaterialTheme.typography.titleMedium,
                        color = CrystalColors.InkPrimary
                    )
                }
            }
        }

        val reversedRoute = device.routeHistory.reversed()
        itemsIndexed(reversedRoute, key = { idx, pt -> "${pt.timestampMs}_$idx" }) { idx, pt ->
            val isLatest = idx == 0
            CrystalCard(cornerRadius = 16.dp, contentPadding = PaddingValues(12.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    CrystalCircleThumbnail(
                        initials = if (isLatest) "NOW" else "${reversedRoute.size - idx}",
                        topColor = if (isLatest) CrystalColors.EmeraldBright else CrystalColors.CobaltBright,
                        bottomColor = if (isLatest) CrystalColors.EmeraldDeep else CrystalColors.CobaltDeep,
                        size = 40.dp
                    )
                    Spacer(Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = pt.label,
                            style = MaterialTheme.typography.titleMedium,
                            color = CrystalColors.InkPrimary
                        )
                        Text(
                            text = "${String.format("%.4f", pt.lat)}, ${String.format("%.4f", pt.lng)} • ${String.format("%.1f", pt.speedKmh)} km/h",
                            style = MaterialTheme.typography.labelSmall,
                            fontFamily = JetBrainsMono,
                            color = CrystalColors.InkSecondary
                        )
                    }
                    Text(
                        text = timeFmt.format(Date(pt.timestampMs.takeIf { it > 0 } ?: System.currentTimeMillis())),
                        style = MaterialTheme.typography.labelMedium,
                        color = CrystalColors.CobaltDeep
                    )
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
                Text(
                    text = "Geofence Zones (${geofences.size})",
                    style = MaterialTheme.typography.titleMedium,
                    color = CrystalColors.InkPrimary
                )
                CrystalShineButton(
                    text = "Add Zone",
                    icon = Icons.Filled.AddLocationAlt,
                    topColor = CrystalColors.EmeraldBright,
                    bottomColor = CrystalColors.EmeraldDeep,
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                    onClick = { showAddZoneDialog = true },
                    modifier = Modifier.testTag("add_geofence_btn")
                )
            }
        }

        items(geofences, key = { it.id }) { zone ->
            val isRestricted = zone.type == "RESTRICTED"
            CrystalCard(cornerRadius = 16.dp, contentPadding = PaddingValues(14.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    CrystalCircleThumbnail(
                        initials = if (isRestricted) "R" else "S",
                        topColor = if (isRestricted) CrystalColors.CrimsonBright else CrystalColors.EmeraldBright,
                        bottomColor = if (isRestricted) CrystalColors.CrimsonDeep else CrystalColors.EmeraldDeep,
                        icon = if (isRestricted) Icons.Filled.Warning else Icons.Filled.GpsFixed,
                        size = 42.dp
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
                        onCheckedChange = { onToggleGeofence(zone) }
                    )
                    IconButton(onClick = { onDeleteGeofence(zone.id) }) {
                        Icon(Icons.Filled.Delete, contentDescription = "Delete zone", tint = CrystalColors.CrimsonDeep)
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
            title = { Text("Create Geofence Zone", fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = name,
                        onValueChange = { name = it },
                        label = { Text("Zone Name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = radiusText,
                        onValueChange = { radiusText = it.filter { ch -> ch.isDigit() } },
                        label = { Text("Radius (meters)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        CrystalShineButton(
                            text = "Safe Zone",
                            topColor = if (zoneType == "SAFE") CrystalColors.EmeraldBright else Color(0xFF94A3B8),
                            bottomColor = if (zoneType == "SAFE") CrystalColors.EmeraldDeep else Color(0xFF475569),
                            onClick = { zoneType = "SAFE" },
                            modifier = Modifier.weight(1f)
                        )
                        CrystalShineButton(
                            text = "Restricted",
                            topColor = if (zoneType == "RESTRICTED") CrystalColors.CrimsonBright else Color(0xFF94A3B8),
                            bottomColor = if (zoneType == "RESTRICTED") CrystalColors.CrimsonDeep else Color(0xFF475569),
                            onClick = { zoneType = "RESTRICTED" },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            },
            confirmButton = {
                CrystalShineButton(
                    text = "Save Zone",
                    onClick = {
                        val r = radiusText.toIntOrNull()?.coerceIn(25, 50000) ?: 500
                        onAddGeofence(name, device.lat, device.lng, r, zoneType)
                        showAddZoneDialog = false
                    }
                )
            },
            dismissButton = {
                CrystalShineButton(
                    text = "Cancel",
                    topColor = Color(0xFF64748B),
                    bottomColor = Color(0xFF334155),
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
