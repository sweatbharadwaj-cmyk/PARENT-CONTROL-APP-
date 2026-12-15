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
import androidx.compose.material.icons.filled.Directions
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.GpsFixed
import androidx.compose.material.icons.filled.Layers
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.Radar
import androidx.compose.material.icons.filled.Route
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Speed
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
import com.aistudio.safenest.data.model.DeviceRestrictions
import com.aistudio.safenest.data.model.GeofenceZone
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.data.repository.ControlPlusRepository
import com.aistudio.safenest.data.telemetry.RealDeviceTelemetry
import com.aistudio.safenest.ui.components.CrystalCard
import com.aistudio.safenest.ui.components.CrystalCircleThumbnail
import com.aistudio.safenest.ui.components.CrystalShineButton
import com.aistudio.safenest.ui.components.CrystalSquareTag
import com.aistudio.safenest.ui.components.InteractiveLayeredMap
import com.aistudio.safenest.ui.components.MapDetailsConfig
import com.aistudio.safenest.ui.components.MapLayerType
import com.aistudio.safenest.ui.components.RainbowCrystalButton
import com.aistudio.safenest.ui.components.TripsAndPlaceStopsCard
import com.aistudio.safenest.ui.components.WaterdropPill
import com.aistudio.safenest.ui.theme.CrystalColors
import com.aistudio.safenest.ui.theme.JetBrainsMono
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.roundToInt

@Composable
fun MovementMapScreen(
    device: ManagedDevice?,
    geofences: List<GeofenceZone>,
    onSyncRealGpsNow: (ManagedDevice) -> Unit,
    onRequestRemoteLocatePing: (ManagedDevice) -> Unit,
    onUpdateSpeedLimit: (ManagedDevice, Int) -> Unit,
    onUpdateRestrictions: (ManagedDevice, DeviceRestrictions) -> Unit,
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
                topColor = CrystalColors.WaterDropAqua,
                bottomColor = CrystalColors.WaterDropSapphire,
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
        CrystalColors.WaterDropAqua to CrystalColors.WaterDropSapphire,
        CrystalColors.EmeraldBright to CrystalColors.EmeraldDeep,
        CrystalColors.VioletBright to CrystalColors.VioletDeep,
        CrystalColors.GoldBright to CrystalColors.GoldDeep
    )

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Live Interactive 3-Layer Real GPS Map Card
        item {
            CrystalCard(cornerRadius = 26.dp, contentPadding = PaddingValues(14.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Layers, null, tint = CrystalColors.WaterDropAqua, modifier = Modifier.size(20.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "Live 3-Layer Real GPS Map",
                            style = MaterialTheme.typography.titleMedium,
                            color = CrystalColors.InkPrimary
                        )
                    }
                    CrystalSquareTag(
                        text = "${String.format(Locale.US, "%.1f", device.speedKmh)} KM/H",
                        bgColor = CrystalColors.OrangeSoftBg,
                        textColor = CrystalColors.WaterDropSapphire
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
                                "LAT ${String.format(Locale.US, "%.5f", device.lat)}  •  LNG ${String.format(Locale.US, "%.5f", device.lng)}  •  ±${device.accuracy}m"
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
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    RainbowCrystalButton(
                        text = "Sync Real GPS",
                        icon = Icons.Filled.GpsFixed,
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 11.dp),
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
                        text = "Ping Device GPS",
                        icon = Icons.Filled.Radar,
                        topColor = CrystalColors.VioletBright,
                        bottomColor = CrystalColors.VioletDeep,
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 11.dp),
                        onClick = { onRequestRemoteLocatePing(device) },
                        modifier = Modifier.weight(1f).testTag("map_ping_device_gps_btn")
                    )
                }

                Spacer(Modifier.height(8.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    CrystalShineButton(
                        text = "Navigate in Maps",
                        icon = Icons.Filled.Directions,
                        topColor = CrystalColors.EmeraldBright,
                        bottomColor = CrystalColors.EmeraldDeep,
                        enabled = hasValidGps,
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 10.dp),
                        onClick = {
                            RealDeviceTelemetry.openInGoogleMaps(
                                context = context,
                                lat = device.lat,
                                lng = device.lng,
                                label = "${device.profileName} • ${device.locationLabel}"
                            )
                        },
                        modifier = Modifier.weight(1f).testTag("open_google_maps_btn")
                    )
                    CrystalShineButton(
                        text = "Sync Mode",
                        icon = Icons.Filled.QrCode2,
                        topColor = CrystalColors.WaterDropAqua,
                        bottomColor = CrystalColors.WaterDropSapphire,
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 10.dp),
                        onClick = onOpenPairSyncDialog,
                        modifier = Modifier.weight(1f).testTag("map_pair_phone_btn")
                    )
                }
            }
        }

        // Real Driving & Speed Safety Telemetry Card (FamiSafe Style — 100% Real GPS Calculation)
        item {
            val stats = remember(device.routeHistory, device.speedKmh, device.restrictions.speedLimitAlertKmh, device.insideSafeZone) {
                RealDeviceTelemetry.computeMovementSafetyStats(device)
            }
            CrystalCard(cornerRadius = 22.dp) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Speed, null, tint = CrystalColors.WaterDropAqua, modifier = Modifier.size(20.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("Driving & Speed Safety", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                    }
                    CrystalSquareTag(
                        text = "SCORE ${stats.drivingScore}/100",
                        bgColor = if (stats.drivingScore >= 80) CrystalColors.EmeraldSoftBg else CrystalColors.RubySoftBg,
                        textColor = if (stats.drivingScore >= 80) CrystalColors.EmeraldDeep else CrystalColors.RubyDeep
                    )
                }
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    SpeedMetricChip("Distance", "${String.format(Locale.US, "%.2f", stats.totalDistanceKm)} km", Modifier.weight(1f))
                    SpeedMetricChip("Top Speed", "${String.format(Locale.US, "%.1f", stats.maxSpeedKmh)} km/h", Modifier.weight(1f))
                    SpeedMetricChip("Overspeed", "${stats.overspeedEvents} alerts", Modifier.weight(1f))
                }
                Spacer(Modifier.height(10.dp))
                Text(
                    text = "Overspeed Alert Limit: ${stats.speedLimitKmh} km/h",
                    style = MaterialTheme.typography.labelLarge,
                    color = CrystalColors.InkPrimary
                )
                Spacer(Modifier.height(6.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    listOf(40, 60, 80, 100).forEach { kmh ->
                        WaterdropPill(
                            text = "${kmh}km/h",
                            selected = stats.speedLimitKmh == kmh,
                            accentColor = if (kmh >= 80) CrystalColors.RubyPrimary else CrystalColors.WaterDropAqua,
                            onClick = { onUpdateSpeedLimit(device, kmh) },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        }

        // Life360-Style Trips, Place Stops, Arrival/Departure Alerts & High-G Impact Guard
        item {
            TripsAndPlaceStopsCard(
                device = device,
                onUpdateRestrictions = onUpdateRestrictions
            )
        }

        // Chronological Real GPS Timeline
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Route, null, tint = CrystalColors.WaterDropAqua, modifier = Modifier.size(19.dp))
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
                            topColor = CrystalColors.WaterDropIce,
                            bottomColor = CrystalColors.WaterDropSapphire,
                            icon = Icons.Filled.LocationOn,
                            size = 42.dp
                        )
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Waiting for Real Satellite Fixes", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                            Text(
                                "Tap 'Sync Real GPS' or activate Companion Sync Mode on the paired phone to stream genuine live coordinates.",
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
                CrystalCard(cornerRadius = 20.dp, contentPadding = PaddingValues(12.dp)) {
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
                                color = CrystalColors.InkPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "${String.format(Locale.US, "%.5f", pt.lat)}, ${String.format(Locale.US, "%.5f", pt.lng)} • ${String.format(Locale.US, "%.1f", pt.speedKmh)} km/h",
                                style = MaterialTheme.typography.labelSmall,
                                fontFamily = JetBrainsMono,
                                color = CrystalColors.InkSecondary
                            )
                        }
                        Text(
                            text = timeFmt.format(Date(pt.timestampMs.takeIf { it > 0 } ?: System.currentTimeMillis())),
                            style = MaterialTheme.typography.labelMedium,
                            color = CrystalColors.WaterDropSapphire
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
                    topColor = CrystalColors.WaterDropAqua,
                    bottomColor = CrystalColors.WaterDropSapphire,
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                    onClick = { showAddZoneDialog = true },
                    modifier = Modifier.testTag("add_geofence_btn")
                )
            }
        }

        items(geofences, key = { it.id }) { zone ->
            val isRestricted = zone.type == "RESTRICTED"
            val distMeters = if (hasValidGps) {
                ControlPlusRepository.haversineMeters(device.lat, device.lng, zone.lat, zone.lng)
            } else null
            val insideZone = distMeters != null && distMeters <= zone.radiusMeters
            val distLabel = when {
                distMeters == null -> "Radius ${zone.radiusMeters}m"
                distMeters < 1000.0 -> "${distMeters.roundToInt()}m away • ${if (insideZone) "INSIDE" else "OUTSIDE"}"
                else -> "${String.format(Locale.US, "%.1f", distMeters / 1000.0)} km away • ${if (insideZone) "INSIDE" else "OUTSIDE"}"
            }

            CrystalCard(cornerRadius = 20.dp, contentPadding = PaddingValues(14.dp)) {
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
                        if (distMeters != null) {
                            Text(
                                text = distLabel,
                                style = MaterialTheme.typography.labelSmall,
                                fontFamily = JetBrainsMono,
                                color = if (insideZone && !isRestricted) CrystalColors.EmeraldDeep
                                else if (insideZone && isRestricted) CrystalColors.RubyDeep
                                else CrystalColors.WaterDropSapphire
                            )
                        }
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
            containerColor = Color(0xF5F4FBFF),
            shape = RoundedCornerShape(26.dp),
            title = { Text("Create Geofence Zone", fontWeight = FontWeight.Bold, color = CrystalColors.InkPrimary) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = name,
                        onValueChange = { name = it },
                        label = { Text("Zone Name (e.g. Home, School)") },
                        singleLine = true,
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = radiusText,
                        onValueChange = { radiusText = it.filter { ch -> ch.isDigit() } },
                        label = { Text("Radius (meters)") },
                        singleLine = true,
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        WaterdropPill(
                            text = "Safe Zone",
                            selected = zoneType == "SAFE",
                            accentColor = CrystalColors.EmeraldPrimary,
                            onClick = { zoneType = "SAFE" },
                            modifier = Modifier.weight(1f)
                        )
                        WaterdropPill(
                            text = "Restricted",
                            selected = zoneType == "RESTRICTED",
                            accentColor = CrystalColors.RubyPrimary,
                            onClick = { zoneType = "RESTRICTED" },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            },
            confirmButton = {
                RainbowCrystalButton(
                    text = "Save Zone",
                    icon = Icons.Filled.CheckCircle,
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

@Composable
private fun SpeedMetricChip(label: String, value: String, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .padding(vertical = 2.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(
            text = value,
            style = MaterialTheme.typography.titleMedium,
            fontFamily = JetBrainsMono,
            fontWeight = FontWeight.ExtraBold,
            color = CrystalColors.WaterDropSapphire,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = CrystalColors.InkSecondary,
            maxLines = 1
        )
    }
}
