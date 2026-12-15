package com.aistudio.safenest.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.Bedtime
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.DirectionsCar
import androidx.compose.material.icons.filled.DirectionsWalk
import androidx.compose.material.icons.filled.Memory
import androidx.compose.material.icons.filled.NewReleases
import androidx.compose.material.icons.filled.Place
import androidx.compose.material.icons.filled.Radar
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.School
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Speed
import androidx.compose.material.icons.filled.Timeline
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.aistudio.safenest.data.model.DeviceRestrictions
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.data.model.SafetyAlert
import com.aistudio.safenest.data.telemetry.MotionSample
import com.aistudio.safenest.data.telemetry.RealAppUsageScanner
import com.aistudio.safenest.data.telemetry.RealDeviceTelemetry
import com.aistudio.safenest.data.telemetry.SafetyNotificationHelper
import com.aistudio.safenest.data.telemetry.ScreenTimeWeeklyReport
import com.aistudio.safenest.ui.theme.CrystalColors
import com.aistudio.safenest.ui.theme.JetBrainsMono
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Qustodio / Family Link style 7-Day Real Screen-Time Bar Chart, Screen Pickups, App Launches,
 * Peak Hour, and Newly Installed Apps detector (100% real Android UsageStatsManager & PackageManager).
 */
@Composable
fun WeeklyScreenTimeAnalyticsCard(
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    var refreshTick by remember { mutableIntStateOf(0) }
    var report by remember { mutableStateOf<ScreenTimeWeeklyReport?>(null) }

    LaunchedEffect(refreshTick) {
        report = RealAppUsageScanner.readWeeklyAnalytics(context)
    }

    CrystalCard(modifier = modifier, cornerRadius = 24.dp) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                Icon(Icons.Filled.BarChart, null, tint = CrystalColors.WaterDropAqua, modifier = Modifier.size(20.dp))
                Spacer(Modifier.width(8.dp))
                Column {
                    Text("7-Day Real Activity Trends", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                    Text(
                        text = if (report?.usageAccessGranted == true) {
                            "Daily avg ${report?.dailyAverageMinutes ?: 0}m • Peak ${report?.peakHourLabel ?: "--"}"
                        } else {
                            "Grant Usage Access for 7-day history & pickups"
                        },
                        style = MaterialTheme.typography.labelSmall,
                        color = CrystalColors.InkSecondary
                    )
                }
            }
            CrystalShineButton(
                text = "Refresh",
                icon = Icons.Filled.Refresh,
                topColor = CrystalColors.WaterDropAqua,
                bottomColor = CrystalColors.WaterDropSapphire,
                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                onClick = { refreshTick++ }
            )
        }

        val r = report
        if (r != null) {
            Spacer(Modifier.height(12.dp))
            // 3 Real Daily Behavior KPIs: Pickups, App Launches, Weekly Total
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                AnalyticsMetricBox("Pickups Today", "${r.screenPickupsToday}", Modifier.weight(1f))
                AnalyticsMetricBox("App Opens", "${r.appLaunchesToday}", Modifier.weight(1f))
                AnalyticsMetricBox("7-Day Total", "${r.weeklyTotalMinutes / 60}h ${r.weeklyTotalMinutes % 60}m", Modifier.weight(1f))
            }

            Spacer(Modifier.height(14.dp))

            // 7-Day Translucent Waterdrop Vertical Bar Chart
            val maxMin = (r.dailyPoints.maxOfOrNull { it.minutes } ?: 1).coerceAtLeast(30)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(112.dp)
                    .clip(RoundedCornerShape(18.dp))
                    .background(Color.White.copy(alpha = 0.50f))
                    .border(1.dp, CrystalColors.WaterDropIce.copy(alpha = 0.65f), RoundedCornerShape(18.dp))
                    .padding(horizontal = 10.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.SpaceEvenly,
                verticalAlignment = Alignment.Bottom
            ) {
                r.dailyPoints.forEach { pt ->
                    val frac = (pt.minutes.toFloat() / maxMin.toFloat()).coerceIn(0.08f, 1f)
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Bottom,
                        modifier = Modifier.weight(1f)
                    ) {
                        Text(
                            text = "${pt.minutes}m",
                            style = MaterialTheme.typography.labelSmall,
                            fontFamily = JetBrainsMono,
                            color = if (pt.isToday) CrystalColors.WaterDropSapphire else CrystalColors.InkMuted,
                            maxLines = 1
                        )
                        Spacer(Modifier.height(3.dp))
                        Box(
                            modifier = Modifier
                                .width(20.dp)
                                .height((54f * frac).dp)
                                .clip(RoundedCornerShape(topStart = 8.dp, topEnd = 8.dp, bottomStart = 4.dp, bottomEnd = 4.dp))
                                .background(
                                    Brush.verticalGradient(
                                        if (pt.isToday) {
                                            listOf(CrystalColors.WaterDropAqua, CrystalColors.WaterDropSapphire)
                                        } else {
                                            listOf(CrystalColors.VioletBright.copy(alpha = 0.72f), CrystalColors.WaterDropCyan.copy(alpha = 0.58f))
                                        }
                                    )
                                )
                                .border(1.dp, Color.White.copy(alpha = 0.85f), RoundedCornerShape(topStart = 8.dp, topEnd = 8.dp, bottomStart = 4.dp, bottomEnd = 4.dp))
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = pt.dayLabel.take(3),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = if (pt.isToday) FontWeight.ExtraBold else FontWeight.Medium,
                            color = if (pt.isToday) CrystalColors.InkPrimary else CrystalColors.InkSecondary
                        )
                    }
                }
            }

            if (r.newlyInstalledApps.isNotEmpty()) {
                Spacer(Modifier.height(12.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.NewReleases, null, tint = CrystalColors.GoldDeep, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = "Newly Installed (Last 7 Days: ${r.newlyInstalledApps.size})",
                        style = MaterialTheme.typography.labelLarge,
                        color = CrystalColors.InkPrimary
                    )
                }
                Spacer(Modifier.height(6.dp))
                Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                    r.newlyInstalledApps.take(4).forEach { app ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(CrystalColors.GoldSoftBg)
                                .border(1.dp, Color.White.copy(alpha = 0.8f), RoundedCornerShape(12.dp))
                                .padding(horizontal = 10.dp, vertical = 6.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(app.appName, style = MaterialTheme.typography.labelLarge, color = CrystalColors.InkPrimary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text("${app.category} • ${app.packageName}", style = MaterialTheme.typography.labelSmall, color = CrystalColors.InkSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            CrystalSquareTag(app.installedAgoLabel, Color.White.copy(alpha = 0.72f), CrystalColors.GoldDeep)
                        }
                    }
                }
            }
        }
    }
}

/**
 * Life360-Style Trip & Place-Stop Segmentation Card + Place Arrival/Departure & Impact Guard Toggles.
 */
@Composable
fun TripsAndPlaceStopsCard(
    device: ManagedDevice,
    onUpdateRestrictions: (ManagedDevice, DeviceRestrictions) -> Unit,
    modifier: Modifier = Modifier
) {
    val segments = remember(device.routeHistory) {
        RealDeviceTelemetry.computeTripsAndStops(device)
    }
    val timeFmt = remember { SimpleDateFormat("hh:mm a", Locale.getDefault()) }
    val moveMode = RealDeviceTelemetry.movementModeLabel(device.speedKmh)

    CrystalCard(modifier = modifier, cornerRadius = 24.dp) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.Timeline, null, tint = CrystalColors.WaterDropAqua, modifier = Modifier.size(20.dp))
                Spacer(Modifier.width(8.dp))
                Text("Trips, Stops & Place Alerts", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
            }
            CrystalSquareTag(
                text = moveMode.uppercase(),
                bgColor = if (moveMode == "Stationary") CrystalColors.EmeraldSoftBg else CrystalColors.GoldSoftBg,
                textColor = if (moveMode == "Stationary") CrystalColors.EmeraldDeep else CrystalColors.GoldDeep
            )
        }

        Spacer(Modifier.height(8.dp))

        // Arrival Alerts & Impact Detection Cloud Toggles
        CompactSwitchRow(
            title = "Arrival & Departure Place Alerts",
            subtitle = "Auto-alert when entering or leaving Safe Zones",
            checked = device.restrictions.arrivalAlertsEnabled,
            onCheckedChange = {
                onUpdateRestrictions(device, device.restrictions.copy(arrivalAlertsEnabled = it))
            }
        )
        CompactSwitchRow(
            title = "High-G Impact / Crash Guard",
            subtitle = "Monitors accelerometer (>3.8g) in Companion Sync Mode",
            checked = device.restrictions.crashDetectionEnabled,
            onCheckedChange = {
                onUpdateRestrictions(device, device.restrictions.copy(crashDetectionEnabled = it))
            }
        )

        Spacer(Modifier.height(8.dp))

        if (segments.isEmpty()) {
            Text(
                text = "Record 2+ real GPS fixes to see automatic Trip vs Place-Stop dwell breakdown.",
                style = MaterialTheme.typography.bodyMedium,
                color = CrystalColors.InkSecondary
            )
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                segments.take(5).forEach { seg ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(Color.White.copy(alpha = 0.56f))
                            .border(1.dp, CrystalColors.WaterDropIce.copy(alpha = 0.65f), RoundedCornerShape(16.dp))
                            .padding(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        CrystalCircleThumbnail(
                            initials = "",
                            topColor = if (seg.isTrip) CrystalColors.GoldBright else CrystalColors.EmeraldBright,
                            bottomColor = if (seg.isTrip) CrystalColors.GoldDeep else CrystalColors.EmeraldDeep,
                            icon = if (seg.isTrip) {
                                if (seg.maxSpeedKmh >= 20.0) Icons.Filled.DirectionsCar else Icons.Filled.DirectionsWalk
                            } else Icons.Filled.Place,
                            size = 38.dp
                        )
                        Spacer(Modifier.width(10.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "${seg.kindLabel} • ${seg.durationMinutes}m",
                                style = MaterialTheme.typography.labelLarge,
                                color = CrystalColors.InkPrimary
                            )
                            Text(
                                text = seg.locationSummary,
                                style = MaterialTheme.typography.bodyMedium,
                                color = CrystalColors.InkSecondary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "${timeFmt.format(Date(seg.startMs))} - ${timeFmt.format(Date(seg.endMs))} • ${String.format(Locale.US, "%.2f", seg.distanceKm)} km",
                                style = MaterialTheme.typography.labelSmall,
                                fontFamily = JetBrainsMono,
                                color = CrystalColors.InkMuted
                            )
                        }
                    }
                }
            }
        }
    }
}

/**
 * One-Tap Smart Supervision Presets (Study Focus, Bedtime Shield, Safe Travel, Open Balanced)
 * + One-Tap Native Share Daily Safety Report.
 */
@Composable
fun SmartPresetsAndShareCard(
    device: ManagedDevice,
    alerts: List<SafetyAlert>,
    onApplyPreset: (ManagedDevice, String) -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val lastSeenLabel = remember(device.updatedAt) {
        RealDeviceTelemetry.formatLastSeenAgo(device.updatedAt)
    }
    val stale = remember(device.updatedAt) {
        RealDeviceTelemetry.isHeartbeatStale(device.updatedAt)
    }

    CrystalCard(modifier = modifier, cornerRadius = 24.dp) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.Shield, null, tint = CrystalColors.WaterDropAqua, modifier = Modifier.size(19.dp))
                Spacer(Modifier.width(8.dp))
                Column {
                    Text("One-Tap Safety Presets", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                    Text("Last heartbeat: $lastSeenLabel", style = MaterialTheme.typography.labelSmall, color = if (stale) CrystalColors.GoldDeep else CrystalColors.EmeraldDeep)
                }
            }
            CrystalShineButton(
                text = "Share Report",
                icon = Icons.Filled.Share,
                topColor = CrystalColors.VioletBright,
                bottomColor = CrystalColors.VioletDeep,
                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 7.dp),
                onClick = { SafetyNotificationHelper.shareDailyReport(context, device, alerts) },
                modifier = Modifier.testTag("home_share_report_btn")
            )
        }
        Spacer(Modifier.height(10.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            CrystalShineButton(
                text = "Study Focus",
                icon = Icons.Filled.School,
                topColor = CrystalColors.WaterDropAqua,
                bottomColor = CrystalColors.WaterDropSapphire,
                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 9.dp),
                onClick = { onApplyPreset(device, "STUDY") },
                modifier = Modifier.weight(1f).testTag("preset_study_btn")
            )
            CrystalShineButton(
                text = "Bedtime Lock",
                icon = Icons.Filled.Bedtime,
                topColor = CrystalColors.VioletBright,
                bottomColor = CrystalColors.VioletDeep,
                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 9.dp),
                onClick = { onApplyPreset(device, "BEDTIME") },
                modifier = Modifier.weight(1f).testTag("preset_bedtime_btn")
            )
        }
        Spacer(Modifier.height(8.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            CrystalShineButton(
                text = "Safe Travel",
                icon = Icons.Filled.Speed,
                topColor = CrystalColors.GoldBright,
                bottomColor = CrystalColors.GoldDeep,
                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 9.dp),
                onClick = { onApplyPreset(device, "TRAVEL") },
                modifier = Modifier.weight(1f).testTag("preset_travel_btn")
            )
            CrystalShineButton(
                text = "Open All",
                icon = Icons.Filled.CheckCircle,
                topColor = CrystalColors.EmeraldBright,
                bottomColor = CrystalColors.EmeraldDeep,
                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 9.dp),
                onClick = { onApplyPreset(device, "OPEN") },
                modifier = Modifier.weight(1f).testTag("preset_open_btn")
            )
        }
    }
}

/**
 * Extended Live Hardware & Accelerometer Motion Sensor Deck for Monitor Screen.
 */
@Composable
fun LiveMotionAndSensorDeckCard(
    deviceCount: Int,
    onPingAllDevices: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    var refreshTick by remember { mutableIntStateOf(0) }
    val hw = remember(refreshTick) { RealDeviceTelemetry.readHardwareStatus(context) }
    val motion by remember(context) { RealDeviceTelemetry.observeAccelerometerGForce(context) }
        .collectAsStateWithLifecycle(initialValue = MotionSample(1.0f, false, "Still"))

    CrystalCard(modifier = modifier, cornerRadius = 24.dp) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                Icon(Icons.Filled.Memory, null, tint = CrystalColors.WaterDropAqua, modifier = Modifier.size(20.dp))
                Spacer(Modifier.width(8.dp))
                Column {
                    Text("Live Hardware & Motion Sensors", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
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
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            AnalyticsMetricBox("Battery", "${hw.batteryPercent}% • ${String.format(Locale.US, "%.1f", hw.batteryTempCelsius)}°C", Modifier.weight(1f))
            AnalyticsMetricBox("Health / Volt", "${hw.batteryHealthLabel} • ${hw.batteryVoltageMv}mV", Modifier.weight(1f))
        }
        Spacer(Modifier.height(8.dp))
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            AnalyticsMetricBox("Audio / Net", "${hw.ringerModeLabel} (${hw.mediaVolumePercent}%) • ${hw.networkType}", Modifier.weight(1f))
            AnalyticsMetricBox("Motion Sensor", "${motion.motionLabel} (${String.format(Locale.US, "%.2f", motion.gForce)}g)", Modifier.weight(1f))
        }
        Spacer(Modifier.height(8.dp))
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            AnalyticsMetricBox("Free RAM", "${String.format(Locale.US, "%.1f", hw.ramFreeGb)} / ${String.format(Locale.US, "%.1f", hw.ramTotalGb)} GB", Modifier.weight(1f))
            AnalyticsMetricBox("Storage / Power", "${String.format(Locale.US, "%.1f", hw.storageFreeGb)}GB • ${if (hw.powerSaveMode) "Saver ON" else "Normal"}", Modifier.weight(1f))
        }
        if (deviceCount > 0) {
            Spacer(Modifier.height(10.dp))
            RainbowCrystalButton(
                text = "Locate Ping All $deviceCount Linked Devices",
                icon = Icons.Filled.Radar,
                onClick = onPingAllDevices,
                modifier = Modifier.fillMaxWidth().testTag("monitor_ping_all_btn")
            )
        }
    }
}

@Composable
private fun AnalyticsMetricBox(label: String, value: String, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .background(Color.White.copy(alpha = 0.56f))
            .border(1.dp, CrystalColors.WaterDropIce.copy(alpha = 0.72f), RoundedCornerShape(14.dp))
            .padding(horizontal = 10.dp, vertical = 8.dp)
    ) {
        Text(label, style = MaterialTheme.typography.labelSmall, color = CrystalColors.InkSecondary, maxLines = 1)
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
private fun CompactSwitchRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.labelLarge, color = CrystalColors.InkPrimary)
            Text(subtitle, style = MaterialTheme.typography.bodyMedium, color = CrystalColors.InkSecondary)
        }
        Spacer(Modifier.width(8.dp))
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = Color.White,
                checkedTrackColor = CrystalColors.WaterDropAqua,
                uncheckedThumbColor = Color.White,
                uncheckedTrackColor = CrystalColors.QuartzBright.copy(alpha = 0.45f)
            )
        )
    }
}
