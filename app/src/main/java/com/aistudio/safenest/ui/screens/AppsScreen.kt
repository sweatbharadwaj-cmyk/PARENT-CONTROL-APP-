package com.aistudio.safenest.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Apps
import androidx.compose.material.icons.filled.Bedtime
import androidx.compose.material.icons.filled.Block
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.Chat
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Forum
import androidx.compose.material.icons.filled.GridView
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Key
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.MusicNote
import androidx.compose.material.icons.filled.OndemandVideo
import androidx.compose.material.icons.filled.PhotoCamera
import androidx.compose.material.icons.filled.PlayCircle
import androidx.compose.material.icons.filled.Public
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.SportsEsports
import androidx.compose.material.icons.filled.Timer
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.aistudio.safenest.data.model.ControlSettings
import com.aistudio.safenest.data.model.DeviceRestrictions
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.data.model.WebFilterPolicy
import com.aistudio.safenest.data.telemetry.RealAppUsageScanner
import com.aistudio.safenest.ui.components.CrystalCard
import com.aistudio.safenest.ui.components.CrystalCircleThumbnail
import com.aistudio.safenest.ui.components.CrystalHeroCard
import com.aistudio.safenest.ui.components.CrystalShineButton
import com.aistudio.safenest.ui.components.CrystalSquareTag
import com.aistudio.safenest.ui.components.RainbowCrystalButton
import com.aistudio.safenest.ui.components.WaterdropPill
import com.aistudio.safenest.ui.components.WeeklyScreenTimeAnalyticsCard
import com.aistudio.safenest.ui.theme.CrystalColors
import com.aistudio.safenest.ui.theme.JetBrainsMono
import java.util.Calendar

private fun realAppIconFor(appName: String, category: String): ImageVector {
    val lower = appName.lowercase()
    return when {
        lower.contains("whatsapp") -> Icons.Filled.Forum
        lower.contains("instagram") -> Icons.Filled.PhotoCamera
        lower.contains("youtube") -> Icons.Filled.PlayCircle
        lower.contains("snapchat") -> Icons.Filled.Bolt
        lower.contains("telegram") -> Icons.Filled.Send
        lower.contains("chrome") || lower.contains("browser") -> Icons.Filled.Public
        lower.contains("map") -> Icons.Filled.Map
        lower.contains("spotify") || lower.contains("music") -> Icons.Filled.MusicNote
        category.equals("Gaming", ignoreCase = true) || lower.contains("bgmi") || lower.contains("game") -> Icons.Filled.SportsEsports
        category.equals("Messaging", ignoreCase = true) -> Icons.Filled.Chat
        category.equals("Social", ignoreCase = true) -> Icons.Filled.Groups
        category.equals("Video", ignoreCase = true) -> Icons.Filled.OndemandVideo
        category.equals("Browser", ignoreCase = true) -> Icons.Filled.Public
        category.equals("Audio", ignoreCase = true) -> Icons.Filled.MusicNote
        else -> Icons.Filled.Apps
    }
}

@Composable
fun AppsScreen(
    device: ManagedDevice?,
    settings: ControlSettings,
    onSyncRealAppUsage: (ManagedDevice) -> Unit,
    onToggleAppBlocked: (ManagedDevice, String) -> Unit,
    onAdjustAppLimit: (ManagedDevice, String, Int) -> Unit,
    onAddMonitoredApp: (ManagedDevice, String, String, Int) -> Unit,
    onUpdateDailyLimit: (ManagedDevice, Int) -> Unit,
    onGrantBonusTime: (ManagedDevice, Int) -> Unit,
    onSetCategoryBlocked: (ManagedDevice, String, Boolean) -> Unit,
    onUpdateRestrictions: (ManagedDevice, DeviceRestrictions) -> Unit,
    onUpdateWebFilter: (ManagedDevice, WebFilterPolicy) -> Unit,
    onAddBlockedDomain: (ManagedDevice, String) -> Unit,
    onRemoveBlockedDomain: (ManagedDevice, String) -> Unit,
    onAddKeyword: (String) -> Unit,
    onRemoveKeyword: (String) -> Unit,
    onTestKeywordGuard: (ManagedDevice, String) -> Unit
) {
    val context = LocalContext.current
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
                icon = Icons.Filled.GridView,
                size = 56.dp
            )
            Spacer(Modifier.height(10.dp))
            Text("Add a profile to manage real screen-time and app rules.", color = CrystalColors.InkSecondary)
        }
        return
    }

    var searchQuery by remember { mutableStateOf("") }
    var selectedFilter by remember { mutableStateOf("All") }
    var showAddAppDialog by remember { mutableStateOf(false) }
    var domainDraft by remember { mutableStateOf("") }
    var domainTestInput by remember { mutableStateOf("") }
    var keywordDraft by remember { mutableStateOf("") }
    var keywordTestDraft by remember { mutableStateOf("") }
    var sliderMinutes by remember(device.id, device.dailyScreenTimeLimitMin) {
        mutableFloatStateOf(device.dailyScreenTimeLimitMin.toFloat())
    }
    val hasUsagePerm = remember(device.apps.size, device.updatedAt) {
        RealAppUsageScanner.hasUsageAccessPermission(context)
    }

    val filteredApps = remember(device.apps, searchQuery, selectedFilter) {
        val q = searchQuery.trim().lowercase()
        device.apps
            .filter { app ->
                val matchesSearch = q.isBlank() ||
                    app.appName.lowercase().contains(q) ||
                    app.category.lowercase().contains(q) ||
                    app.packageName.lowercase().contains(q)
                val matchesFilter = when (selectedFilter) {
                    "All" -> true
                    "Blocked" -> app.blocked
                    else -> app.category.equals(selectedFilter, ignoreCase = true)
                }
                matchesSearch && matchesFilter
            }
            .sortedByDescending { (if (it.runningNow) 10_000 else 0) + it.minutesUsedToday }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Liquid Waterdrop Real Screen-Time Hero Card
        item {
            CrystalHeroCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        CrystalCircleThumbnail(
                            initials = "",
                            topColor = Color(0xFFBAE6FD),
                            bottomColor = CrystalColors.WaterDropSapphire,
                            icon = Icons.Filled.GridView,
                            size = 46.dp
                        )
                        Spacer(Modifier.width(10.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Real Screen Time & Apps",
                                style = MaterialTheme.typography.titleLarge,
                                color = Color.White
                            )
                            Text(
                                text = "${device.totalMinutesUsedToday}m today • ${device.apps.size} real apps synced",
                                style = MaterialTheme.typography.bodyMedium,
                                color = Color.White.copy(alpha = 0.92f)
                            )
                        }
                    }
                    Spacer(Modifier.width(6.dp))
                    CrystalSquareTag(
                        text = "${device.apps.count { it.blocked }} BLOCKED",
                        bgColor = Color(0x66FB7185),
                        textColor = Color.White
                    )
                }

                Spacer(Modifier.height(12.dp))

                Text(
                    text = "Daily Screen Time Cap: ${sliderMinutes.toInt()} minutes",
                    style = MaterialTheme.typography.labelLarge,
                    fontFamily = JetBrainsMono,
                    color = Color.White
                )
                Slider(
                    value = sliderMinutes,
                    onValueChange = { sliderMinutes = it },
                    onValueChangeFinished = { onUpdateDailyLimit(device, sliderMinutes.toInt()) },
                    valueRange = 30f..480f,
                    colors = SliderDefaults.colors(
                        thumbColor = Color.White,
                        activeTrackColor = Color(0xFF67E8F9),
                        inactiveTrackColor = Color.White.copy(alpha = 0.28f)
                    )
                )

                Spacer(Modifier.height(6.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    CrystalShineButton(
                        text = "Scan Real Apps",
                        icon = Icons.Filled.Refresh,
                        topColor = Color.White,
                        bottomColor = CrystalColors.WaterDropIce,
                        contentColor = CrystalColors.InkPrimary,
                        onClick = { onSyncRealAppUsage(device) },
                        modifier = Modifier.weight(1f).testTag("scan_real_apps_btn")
                    )
                    if (!hasUsagePerm) {
                        CrystalShineButton(
                            text = "Grant Usage",
                            icon = Icons.Filled.Settings,
                            topColor = Color(0xFFFDE68A),
                            bottomColor = CrystalColors.GoldPrimary,
                            contentColor = Color.White,
                            onClick = { RealAppUsageScanner.openUsageAccessSettings(context) },
                            modifier = Modifier.weight(1f).testTag("grant_usage_access_btn")
                        )
                    } else {
                        CrystalShineButton(
                            text = "+15m Bonus",
                            icon = Icons.Filled.Timer,
                            topColor = CrystalColors.EmeraldBright,
                            bottomColor = CrystalColors.EmeraldDeep,
                            contentColor = Color.White,
                            onClick = { onGrantBonusTime(device, 15) },
                            modifier = Modifier.weight(1f).testTag("apps_bonus_15_btn")
                        )
                    }
                }
            }
        }

        // Real 7-Day Screen-Time Bar Chart, Pickups, Launches & Newly Installed Apps (Qustodio / Family Link)
        item {
            WeeklyScreenTimeAnalyticsCard()
        }

        // Real Category Usage Breakdown & One-Tap Category Locks (Qustodio / Family Link)
        item {
            val categoryTotals = remember(device.apps) {
                device.apps
                    .groupBy { it.category }
                    .mapValues { (_, list) -> list.sumOf { it.minutesUsedToday } }
                    .entries
                    .sortedByDescending { it.value }
                    .take(5)
            }
            val grandTotal = device.totalMinutesUsedToday.coerceAtLeast(1)

            CrystalCard(cornerRadius = 22.dp) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.GridView, null, tint = CrystalColors.WaterDropAqua, modifier = Modifier.size(19.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("Category Breakdown & Quick Locks", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                    }
                }
                if (categoryTotals.isNotEmpty()) {
                    Spacer(Modifier.height(10.dp))
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        categoryTotals.forEach { (cat, mins) ->
                            val pct = ((mins * 100) / grandTotal).coerceIn(0, 100)
                            val barColor = when (cat) {
                                "Gaming" -> CrystalColors.GoldPrimary
                                "Social" -> CrystalColors.WaterDropAqua
                                "Video" -> CrystalColors.RubyPrimary
                                "Messaging" -> CrystalColors.EmeraldPrimary
                                else -> CrystalColors.VioletPrimary
                            }
                            Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(cat, style = MaterialTheme.typography.labelLarge, color = CrystalColors.InkPrimary)
                                    Text("${mins}m ($pct%)", style = MaterialTheme.typography.labelMedium, fontFamily = JetBrainsMono, color = CrystalColors.InkSecondary)
                                }
                                LinearProgressIndicator(
                                    progress = { (mins.toFloat() / grandTotal.toFloat()).coerceIn(0.04f, 1f) },
                                    modifier = Modifier.fillMaxWidth().height(7.dp).clip(RoundedCornerShape(4.dp)),
                                    color = barColor,
                                    trackColor = CrystalColors.MagentaSoftBg
                                )
                            }
                        }
                    }
                }
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    CrystalShineButton(
                        text = "Block Games",
                        icon = Icons.Filled.SportsEsports,
                        topColor = CrystalColors.GoldBright,
                        bottomColor = CrystalColors.GoldDeep,
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
                        onClick = { onSetCategoryBlocked(device, "Gaming", true) },
                        modifier = Modifier.weight(1f)
                    )
                    CrystalShineButton(
                        text = "Block Social",
                        icon = Icons.Filled.Groups,
                        topColor = CrystalColors.RubyBright,
                        bottomColor = CrystalColors.RubyDeep,
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
                        onClick = { onSetCategoryBlocked(device, "Social", true) },
                        modifier = Modifier.weight(1f)
                    )
                    CrystalShineButton(
                        text = "Allow All",
                        icon = Icons.Filled.CheckCircle,
                        topColor = CrystalColors.EmeraldBright,
                        bottomColor = CrystalColors.EmeraldDeep,
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
                        onClick = { onSetCategoryBlocked(device, "ALL", false) },
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }

        // Bedtime & Focus Downtime Schedules (Family Link & FamiSafe Style — Cloud Synced)
        item {
            val currentHour = remember { Calendar.getInstance().get(Calendar.HOUR_OF_DAY) }
            val r = device.restrictions
            val bedtimeActiveNow = r.isBedtimeActiveAt(currentHour)
            val focusActiveNow = r.isFocusActiveAt(currentHour)

            CrystalCard(cornerRadius = 22.dp) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Bedtime, null, tint = CrystalColors.VioletPrimary, modifier = Modifier.size(20.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("Bedtime & Focus Downtime", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                    }
                    if (bedtimeActiveNow || focusActiveNow) {
                        CrystalSquareTag(
                            text = if (bedtimeActiveNow) "BEDTIME NOW" else "FOCUS NOW",
                            bgColor = CrystalColors.VioletSoftBg,
                            textColor = CrystalColors.VioletDeep
                        )
                    }
                }
                Spacer(Modifier.height(6.dp))
                RestrictionSwitchRow(
                    title = "Bedtime Lock (${DeviceRestrictions.formatHour(r.bedtimeStartHour)} - ${DeviceRestrictions.formatHour(r.bedtimeEndHour)})",
                    subtitle = "Automatically locks entertainment during sleep hours",
                    checked = r.bedtimeEnabled,
                    onCheckedChange = {
                        onUpdateRestrictions(device, r.copy(bedtimeEnabled = it))
                    }
                )
                if (r.bedtimeEnabled) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        listOf(21 to 6, 22 to 7, 23 to 7).forEach { (startH, endH) ->
                            val sel = r.bedtimeStartHour == startH && r.bedtimeEndHour == endH
                            WaterdropPill(
                                text = "${startH - 12}PM-${endH}AM",
                                selected = sel,
                                accentColor = CrystalColors.VioletPrimary,
                                onClick = {
                                    onUpdateRestrictions(device, r.copy(bedtimeStartHour = startH, bedtimeEndHour = endH))
                                },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                    Spacer(Modifier.height(6.dp))
                }

                RestrictionSwitchRow(
                    title = "Focus Window (${DeviceRestrictions.formatHour(r.focusStartHour)} - ${DeviceRestrictions.formatHour(r.focusEndHour)})",
                    subtitle = "Quiet schedule for study or work hours",
                    checked = r.focusScheduleEnabled,
                    onCheckedChange = {
                        onUpdateRestrictions(device, r.copy(focusScheduleEnabled = it))
                    }
                )
                if (r.focusScheduleEnabled) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        listOf(8 to 14, 9 to 15, 10 to 16).forEach { (startH, endH) ->
                            val sel = r.focusStartHour == startH && r.focusEndHour == endH
                            WaterdropPill(
                                text = "${startH}AM-${endH - 12}PM",
                                selected = sel,
                                accentColor = CrystalColors.WaterDropAqua,
                                onClick = {
                                    onUpdateRestrictions(device, r.copy(focusStartHour = startH, focusEndHour = endH))
                                },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            }
        }

        // Category Filter Waterdrop Pills
        item {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(listOf("All", "Blocked", "Social", "Messaging", "Video", "Gaming", "Browser", "Study")) { cat ->
                    WaterdropPill(
                        text = cat,
                        selected = selectedFilter == cat,
                        accentColor = if (cat == "Blocked") CrystalColors.RubyPrimary else CrystalColors.WaterDropAqua,
                        onClick = { selectedFilter = cat }
                    )
                }
            }
        }

        // Search + Add Rule Bar
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    placeholder = { Text("Search installed apps...") },
                    leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null, tint = CrystalColors.WaterDropAqua) },
                    singleLine = true,
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier.weight(1f).testTag("apps_search_input")
                )
                CrystalShineButton(
                    text = "Add",
                    icon = Icons.Filled.Add,
                    topColor = CrystalColors.WaterDropAqua,
                    bottomColor = CrystalColors.WaterDropSapphire,
                    onClick = { showAddAppDialog = true },
                    modifier = Modifier.testTag("add_app_btn")
                )
            }
        }

        if (filteredApps.isEmpty()) {
            item {
                CrystalCard {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        CrystalCircleThumbnail(
                            initials = "",
                            topColor = CrystalColors.WaterDropAqua,
                            bottomColor = CrystalColors.WaterDropSapphire,
                            icon = Icons.Filled.Apps,
                            size = 44.dp
                        )
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text("No Apps Synced Yet", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                            Text(
                                "Tap 'Scan Real Apps' above to read genuine installed Android apps & today's screen-time minutes directly from UsageStatsManager.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = CrystalColors.InkSecondary
                            )
                        }
                    }
                    Spacer(Modifier.height(12.dp))
                    RainbowCrystalButton(
                        text = "Scan Real Installed Apps Now",
                        icon = Icons.Filled.Refresh,
                        onClick = { onSyncRealAppUsage(device) },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        } else {
            items(filteredApps, key = { it.id }) { app ->
                val ratio = if (app.dailyLimitMinutes > 0) {
                    (app.minutesUsedToday.toFloat() / app.dailyLimitMinutes.toFloat()).coerceIn(0f, 1f)
                } else 0f

                val (topCol, botCol) = when (app.category) {
                    "Messaging" -> CrystalColors.EmeraldBright to CrystalColors.EmeraldDeep
                    "Social" -> CrystalColors.WaterDropAqua to CrystalColors.WaterDropSapphire
                    "Video" -> CrystalColors.RubyBright to CrystalColors.RubyDeep
                    "Gaming" -> CrystalColors.GoldBright to CrystalColors.GoldDeep
                    "Audio", "Study" -> CrystalColors.VioletBright to CrystalColors.VioletDeep
                    else -> CrystalColors.WaterDropAqua to CrystalColors.WaterDropSapphire
                }

                CrystalCard(cornerRadius = 22.dp, contentPadding = PaddingValues(14.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        CrystalCircleThumbnail(
                            initials = "",
                            topColor = if (app.blocked) CrystalColors.QuartzBright else topCol,
                            bottomColor = if (app.blocked) CrystalColors.QuartzDeep else botCol,
                            icon = realAppIconFor(app.appName, app.category),
                            size = 46.dp
                        )
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(
                                    text = app.appName,
                                    style = MaterialTheme.typography.titleMedium,
                                    color = CrystalColors.InkPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f, fill = false)
                                )
                                if (app.runningNow && !app.blocked) {
                                    CrystalSquareTag("ACTIVE", CrystalColors.EmeraldSoftBg, CrystalColors.EmeraldDeep)
                                }
                                if (app.blocked) {
                                    CrystalSquareTag("BLOCKED", CrystalColors.RubySoftBg, CrystalColors.RubyDeep)
                                }
                            }
                            Text(
                                text = "${app.category} • ${app.lastActiveLabel} • ${app.minutesUsedToday}m / ${app.dailyLimitMinutes}m",
                                style = MaterialTheme.typography.labelSmall,
                                fontFamily = JetBrainsMono,
                                color = CrystalColors.InkSecondary
                            )
                            Spacer(Modifier.height(6.dp))
                            LinearProgressIndicator(
                                progress = { ratio },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(7.dp)
                                    .clip(RoundedCornerShape(4.dp)),
                                color = if (app.blocked) CrystalColors.RubyBright else if (ratio > 0.85f) CrystalColors.GoldPrimary else topCol,
                                trackColor = CrystalColors.MagentaSoftBg
                            )
                        }
                        Spacer(Modifier.width(8.dp))
                        CrystalShineButton(
                            text = if (app.blocked) "Allow" else "Block",
                            icon = if (app.blocked) Icons.Filled.CheckCircle else Icons.Filled.Block,
                            topColor = if (app.blocked) CrystalColors.EmeraldBright else CrystalColors.RubyBright,
                            bottomColor = if (app.blocked) CrystalColors.EmeraldDeep else CrystalColors.RubyDeep,
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 9.dp),
                            onClick = { onToggleAppBlocked(device, app.id) },
                            modifier = Modifier.testTag("toggle_app_${app.id}")
                        )
                    }
                    Spacer(Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = app.packageName,
                            style = MaterialTheme.typography.labelSmall,
                            color = CrystalColors.InkMuted,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            WaterdropPill(
                                text = "-15m",
                                selected = false,
                                onClick = { onAdjustAppLimit(device, app.id, -15) }
                            )
                            WaterdropPill(
                                text = "+15m",
                                selected = false,
                                onClick = { onAdjustAppLimit(device, app.id, 15) }
                            )
                        }
                    }
                }
            }
        }

        // Real Web, Pause Internet & Category Content Shields + Live URL Tester (Qustodio / Bark Style)
        item {
            val testResult = remember(domainTestInput, device.webFilter) {
                RealAppUsageScanner.evaluateDomainSafety(domainTestInput, device.webFilter)
            }
            CrystalCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Public, null, tint = CrystalColors.WaterDropAqua, modifier = Modifier.size(20.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("Web & Category Content Shield", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                    }
                    if (device.webFilter.internetPaused) {
                        CrystalSquareTag("PAUSED", CrystalColors.RubySoftBg, CrystalColors.RubyDeep)
                    }
                }
                Spacer(Modifier.height(6.dp))
                RestrictionSwitchRow(
                    title = "Pause All Web Access",
                    subtitle = "Instant internet kill-switch rule synced live to paired device",
                    checked = device.webFilter.internetPaused,
                    onCheckedChange = {
                        onUpdateWebFilter(device, device.webFilter.copy(internetPaused = it))
                    }
                )
                RestrictionSwitchRow(
                    title = "SafeSearch Adult & Gambling Guard",
                    subtitle = "Blocks adult, betting & NSFW domains automatically",
                    checked = device.webFilter.safeSearchEnabled,
                    onCheckedChange = {
                        onUpdateWebFilter(device, device.webFilter.copy(safeSearchEnabled = it))
                    }
                )
                RestrictionSwitchRow(
                    title = "YouTube Restricted (Filter Shorts)",
                    subtitle = "Flags YouTube Shorts links in Safe Web checker",
                    checked = device.webFilter.youtubeRestricted,
                    onCheckedChange = {
                        onUpdateWebFilter(device, device.webFilter.copy(youtubeRestricted = it))
                    }
                )
                Spacer(Modifier.height(6.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    WaterdropPill(
                        text = "No Social",
                        selected = device.webFilter.blockSocialMedia,
                        accentColor = CrystalColors.RubyPrimary,
                        onClick = {
                            onUpdateWebFilter(device, device.webFilter.copy(blockSocialMedia = !device.webFilter.blockSocialMedia))
                        },
                        modifier = Modifier.weight(1f)
                    )
                    WaterdropPill(
                        text = "No Games",
                        selected = device.webFilter.blockGamingSites,
                        accentColor = CrystalColors.GoldPrimary,
                        onClick = {
                            onUpdateWebFilter(device, device.webFilter.copy(blockGamingSites = !device.webFilter.blockGamingSites))
                        },
                        modifier = Modifier.weight(1f)
                    )
                    WaterdropPill(
                        text = "No Video",
                        selected = device.webFilter.blockVideoStreams,
                        accentColor = CrystalColors.VioletPrimary,
                        onClick = {
                            onUpdateWebFilter(device, device.webFilter.copy(blockVideoStreams = !device.webFilter.blockVideoStreams))
                        },
                        modifier = Modifier.weight(1f)
                    )
                }
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    OutlinedTextField(
                        value = domainDraft,
                        onValueChange = { domainDraft = it },
                        placeholder = { Text("Block domain (e.g. tiktok.com)") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.weight(1f)
                    )
                    CrystalShineButton(
                        text = "Block",
                        icon = Icons.Filled.Block,
                        topColor = CrystalColors.RubyBright,
                        bottomColor = CrystalColors.RubyDeep,
                        onClick = {
                            onAddBlockedDomain(device, domainDraft)
                            domainDraft = ""
                        }
                    )
                }
                if (device.webFilter.blockedDomains.isNotEmpty()) {
                    Spacer(Modifier.height(8.dp))
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        device.webFilter.blockedDomains.forEach { domain ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(CrystalColors.RubySoftBg)
                                    .border(1.dp, CrystalColors.CardBorderRim, RoundedCornerShape(14.dp))
                                    .padding(horizontal = 12.dp, vertical = 4.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(domain, style = MaterialTheme.typography.labelLarge, fontFamily = JetBrainsMono, color = CrystalColors.TextRuby)
                                IconButton(onClick = { onRemoveBlockedDomain(device, domain) }) {
                                    Icon(Icons.Filled.Close, contentDescription = "Unblock domain", tint = CrystalColors.TextRuby)
                                }
                            }
                        }
                    }
                }
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = domainTestInput,
                    onValueChange = { domainTestInput = it },
                    placeholder = { Text("Test URL against live filter...") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                if (domainTestInput.isNotBlank()) {
                    Spacer(Modifier.height(6.dp))
                    CrystalSquareTag(
                        text = if (testResult.allowed) "ALLOWED: ${testResult.reason}" else "BLOCKED: ${testResult.reason}",
                        bgColor = if (testResult.allowed) CrystalColors.EmeraldSoftBg else CrystalColors.RubySoftBg,
                        textColor = if (testResult.allowed) CrystalColors.EmeraldDeep else CrystalColors.RubyDeep
                    )
                }
            }
        }

        // Synced Managed Device Policies
        item {
            CrystalCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Shield, null, tint = CrystalColors.VioletPrimary, modifier = Modifier.size(20.dp))
                    Spacer(Modifier.width(8.dp))
                    Text("Managed Device Policies", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                }
                Spacer(Modifier.height(8.dp))
                RestrictionSwitchRow(
                    title = "PIN Lock Mode Exit",
                    subtitle = "Require Admin PIN to exit Companion Sync Mode",
                    checked = device.restrictions.uninstallBlocked,
                    onCheckedChange = {
                        onUpdateRestrictions(device, device.restrictions.copy(uninstallBlocked = it))
                    }
                )
                RestrictionSwitchRow(
                    title = "Camera Usage Guard",
                    subtitle = "Sync camera restriction flag to paired device",
                    checked = device.restrictions.cameraDisabled,
                    onCheckedChange = {
                        onUpdateRestrictions(device, device.restrictions.copy(cameraDisabled = it))
                    }
                )
                RestrictionSwitchRow(
                    title = "USB Transfer Guard",
                    subtitle = "Sync USB data transfer alert rule to paired device",
                    checked = device.restrictions.usbTransferDisabled,
                    onCheckedChange = {
                        onUpdateRestrictions(device, device.restrictions.copy(usbTransferDisabled = it))
                    }
                )
                RestrictionSwitchRow(
                    title = "Alert on Newly Installed Apps",
                    subtitle = "Auto-log alert whenever a new app is installed",
                    checked = device.restrictions.autoAlertNewApps,
                    onCheckedChange = {
                        onUpdateRestrictions(device, device.restrictions.copy(autoAlertNewApps = it))
                    }
                )
                Spacer(Modifier.height(6.dp))
                Text(
                    text = "Low Battery Warning Threshold: ${device.restrictions.lowBatteryAlertThreshold}%",
                    style = MaterialTheme.typography.labelLarge,
                    color = CrystalColors.InkPrimary
                )
                Spacer(Modifier.height(6.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    listOf(10, 15, 20, 30).forEach { pct ->
                        WaterdropPill(
                            text = "$pct%",
                            selected = device.restrictions.lowBatteryAlertThreshold == pct,
                            accentColor = if (pct <= 15) CrystalColors.RubyPrimary else CrystalColors.GoldPrimary,
                            onClick = {
                                onUpdateRestrictions(device, device.restrictions.copy(lowBatteryAlertThreshold = pct))
                            },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        }

        // Watchlist Keywords + Live Keyword Guard Scanner
        item {
            CrystalCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Key, null, tint = CrystalColors.TextGold, modifier = Modifier.size(19.dp))
                    Spacer(Modifier.width(8.dp))
                    Text("Safety Watchlist Keywords", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                }
                Spacer(Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    OutlinedTextField(
                        value = keywordDraft,
                        onValueChange = { keywordDraft = it },
                        placeholder = { Text("Add trigger word...") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.weight(1f)
                    )
                    CrystalShineButton(
                        text = "Add",
                        icon = Icons.Filled.Add,
                        topColor = CrystalColors.GoldBright,
                        bottomColor = CrystalColors.GoldDeep,
                        onClick = {
                            onAddKeyword(keywordDraft)
                            keywordDraft = ""
                        }
                    )
                }
                Spacer(Modifier.height(10.dp))
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    settings.customKeywords.forEach { word ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(CrystalColors.MagentaSoftBg)
                                .border(1.dp, CrystalColors.CardBorderRim, RoundedCornerShape(14.dp))
                                .padding(horizontal = 12.dp, vertical = 4.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = word,
                                style = MaterialTheme.typography.labelLarge,
                                fontFamily = JetBrainsMono,
                                color = CrystalColors.TextAccent
                            )
                            IconButton(onClick = { onRemoveKeyword(word) }) {
                                Icon(Icons.Filled.Close, contentDescription = "Remove keyword", tint = CrystalColors.TextRuby)
                            }
                        }
                    }
                }
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    OutlinedTextField(
                        value = keywordTestDraft,
                        onValueChange = { keywordTestDraft = it },
                        placeholder = { Text("Scan text for watch words...") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.weight(1f)
                    )
                    CrystalShineButton(
                        text = "Scan",
                        icon = Icons.Filled.Shield,
                        topColor = CrystalColors.WaterDropAqua,
                        bottomColor = CrystalColors.WaterDropSapphire,
                        onClick = {
                            if (keywordTestDraft.isNotBlank()) {
                                onTestKeywordGuard(device, keywordTestDraft)
                                keywordTestDraft = ""
                            }
                        }
                    )
                }
            }
        }
    }

    if (showAddAppDialog) {
        var name by remember { mutableStateOf("") }
        var category by remember { mutableStateOf("Social") }
        var limitText by remember { mutableStateOf("60") }

        AlertDialog(
            onDismissRequest = { showAddAppDialog = false },
            containerColor = CrystalColors.DialogSurface,
            shape = RoundedCornerShape(26.dp),
            title = { Text("Add App Policy Rule", fontWeight = FontWeight.Bold, color = CrystalColors.InkPrimary) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = name,
                        onValueChange = { name = it },
                        label = { Text("App Name (e.g. WhatsApp, YouTube)") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("Messaging", "Social", "Video", "Gaming").forEach { cat ->
                            WaterdropPill(
                                text = cat.take(6),
                                selected = category == cat,
                                accentColor = CrystalColors.WaterDropAqua,
                                onClick = { category = cat },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                    OutlinedTextField(
                        value = limitText,
                        onValueChange = { limitText = it.filter { c -> c.isDigit() } },
                        label = { Text("Daily Limit (min)") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                RainbowCrystalButton(
                    text = "Add Rule",
                    icon = Icons.Filled.CheckCircle,
                    onClick = {
                        val lim = limitText.toIntOrNull()?.coerceIn(15, 360) ?: 60
                        onAddMonitoredApp(device, name, category, lim)
                        showAddAppDialog = false
                    }
                )
            },
            dismissButton = {
                CrystalShineButton(
                    text = "Cancel",
                    topColor = CrystalColors.QuartzBright,
                    bottomColor = CrystalColors.QuartzDeep,
                    onClick = { showAddAppDialog = false }
                )
            }
        )
    }
}

@Composable
private fun RestrictionSwitchRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 6.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
            Text(subtitle, style = MaterialTheme.typography.bodyMedium, color = CrystalColors.InkSecondary)
        }
        Spacer(Modifier.width(10.dp))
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
