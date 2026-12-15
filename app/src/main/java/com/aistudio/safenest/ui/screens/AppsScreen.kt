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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Apps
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
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.SportsEsports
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
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.aistudio.safenest.data.model.ControlSettings
import com.aistudio.safenest.data.model.DeviceRestrictions
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.data.model.WebFilterPolicy
import com.aistudio.safenest.ui.components.CrystalCard
import com.aistudio.safenest.ui.components.CrystalCircleThumbnail
import com.aistudio.safenest.ui.components.CrystalHeroCard
import com.aistudio.safenest.ui.components.CrystalShineButton
import com.aistudio.safenest.ui.components.CrystalSquareTag
import com.aistudio.safenest.ui.theme.CrystalColors
import com.aistudio.safenest.ui.theme.JetBrainsMono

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
    onToggleAppBlocked: (ManagedDevice, String) -> Unit,
    onAddMonitoredApp: (ManagedDevice, String, String, Int) -> Unit,
    onUpdateDailyLimit: (ManagedDevice, Int) -> Unit,
    onUpdateRestrictions: (ManagedDevice, DeviceRestrictions) -> Unit,
    onUpdateWebFilter: (ManagedDevice, WebFilterPolicy) -> Unit,
    onAddKeyword: (String) -> Unit,
    onRemoveKeyword: (String) -> Unit
) {
    if (device == null) {
        Column(
            modifier = Modifier.fillMaxSize().padding(20.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            CrystalCircleThumbnail(
                initials = "",
                topColor = CrystalColors.MagentaBright,
                bottomColor = CrystalColors.VioletDeep,
                icon = Icons.Filled.GridView,
                size = 56.dp
            )
            Spacer(Modifier.height(10.dp))
            Text("Add a profile to manage app rules and daily time limits.", color = CrystalColors.InkSecondary)
        }
        return
    }

    var searchQuery by remember { mutableStateOf("") }
    var showAddAppDialog by remember { mutableStateOf(false) }
    var keywordDraft by remember { mutableStateOf("") }
    var sliderMinutes by remember(device.id, device.dailyScreenTimeLimitMin) {
        mutableFloatStateOf(device.dailyScreenTimeLimitMin.toFloat())
    }

    val filteredApps = remember(device.apps, searchQuery) {
        val q = searchQuery.trim().lowercase()
        val list = if (q.isBlank()) device.apps
        else device.apps.filter {
            it.appName.lowercase().contains(q) ||
                it.category.lowercase().contains(q) ||
                it.packageName.lowercase().contains(q)
        }
        list.sortedByDescending { (if (it.runningNow) 10_000 else 0) + it.minutesUsedToday }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Rainbow App Policy Hero Card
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
                            topColor = CrystalColors.GoldBright,
                            bottomColor = CrystalColors.OrangeDeep,
                            icon = Icons.Filled.GridView,
                            size = 44.dp
                        )
                        Spacer(Modifier.width(10.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Synced App Policies",
                                style = MaterialTheme.typography.titleLarge,
                                color = Color.White
                            )
                            Text(
                                text = "Active: ${device.activeApp} • ${device.apps.size} rules synced",
                                style = MaterialTheme.typography.bodyMedium,
                                color = Color.White.copy(alpha = 0.90f)
                            )
                        }
                    }
                    Spacer(Modifier.width(6.dp))
                    CrystalSquareTag(
                        text = "${device.apps.count { it.blocked }} BLOCKED",
                        bgColor = CrystalColors.RubyBright.copy(alpha = 0.38f),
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
                        activeTrackColor = CrystalColors.GoldBright,
                        inactiveTrackColor = Color.White.copy(alpha = 0.28f)
                    )
                )
            }
        }

        // Search + Add App Bar
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    placeholder = { Text("Search monitored apps...") },
                    leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null, tint = CrystalColors.MagentaPrimary) },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.weight(1f).testTag("apps_search_input")
                )
                CrystalShineButton(
                    text = "Add App",
                    icon = Icons.Filled.Add,
                    topColor = CrystalColors.MagentaBright,
                    bottomColor = CrystalColors.VioletDeep,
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
                            topColor = CrystalColors.OrangeBright,
                            bottomColor = CrystalColors.OrangeDeep,
                            icon = Icons.Filled.Apps,
                            size = 44.dp
                        )
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text("No App Rules Configured Yet", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                            Text(
                                "Add apps (WhatsApp, Instagram, YouTube, Games) to set daily caps and sync Allow/Block policies live to the paired phone.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = CrystalColors.InkSecondary
                            )
                        }
                    }
                    Spacer(Modifier.height(12.dp))
                    CrystalShineButton(
                        text = "Add App Policy Rule",
                        icon = Icons.Filled.Add,
                        topColor = CrystalColors.EmeraldBright,
                        bottomColor = CrystalColors.EmeraldDeep,
                        onClick = { showAddAppDialog = true },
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
                    "Social" -> CrystalColors.MagentaBright to CrystalColors.MagentaDeep
                    "Video" -> CrystalColors.RubyBright to CrystalColors.RubyDeep
                    "Gaming" -> CrystalColors.OrangeBright to CrystalColors.OrangeDeep
                    "Audio" -> CrystalColors.VioletBright to CrystalColors.VioletDeep
                    else -> CrystalColors.GoldBright to CrystalColors.GoldDeep
                }

                CrystalCard(cornerRadius = 20.dp, contentPadding = PaddingValues(14.dp)) {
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
                                    overflow = TextOverflow.Ellipsis
                                )
                                if (app.runningNow && !app.blocked) {
                                    CrystalSquareTag(
                                        text = "ACTIVE",
                                        bgColor = CrystalColors.EmeraldSoftBg,
                                        textColor = CrystalColors.EmeraldDeep
                                    )
                                }
                                if (app.blocked) {
                                    CrystalSquareTag(
                                        text = "BLOCKED",
                                        bgColor = CrystalColors.RubySoftBg,
                                        textColor = CrystalColors.RubyDeep
                                    )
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
                                color = if (app.blocked) CrystalColors.RubyBright else if (ratio > 0.85f) CrystalColors.OrangeBright else topCol,
                                trackColor = CrystalColors.MagentaSoftBg
                            )
                        }
                        Spacer(Modifier.width(10.dp))
                        CrystalShineButton(
                            text = if (app.blocked) "Allow" else "Block",
                            icon = if (app.blocked) Icons.Filled.CheckCircle else Icons.Filled.Block,
                            topColor = if (app.blocked) CrystalColors.EmeraldBright else CrystalColors.RubyBright,
                            bottomColor = if (app.blocked) CrystalColors.EmeraldDeep else CrystalColors.RubyDeep,
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 10.dp),
                            onClick = { onToggleAppBlocked(device, app.id) },
                            modifier = Modifier.testTag("toggle_app_${app.id}")
                        )
                    }
                }
            }
        }

        // Synced Device Policy Switches (Displayed live on Paired Phone in Device Sync Mode!)
        item {
            CrystalCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Shield, null, tint = CrystalColors.VioletPrimary, modifier = Modifier.size(20.dp))
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = "Synced Policy Rules",
                        style = MaterialTheme.typography.titleMedium,
                        color = CrystalColors.InkPrimary
                    )
                }
                Spacer(Modifier.height(8.dp))
                RestrictionSwitchRow(
                    title = "PIN Protection Policy",
                    subtitle = "Syncs PIN-protection alert rule to paired phone",
                    checked = device.restrictions.uninstallBlocked,
                    onCheckedChange = {
                        onUpdateRestrictions(device, device.restrictions.copy(uninstallBlocked = it))
                    }
                )
                RestrictionSwitchRow(
                    title = "Camera Policy Flag",
                    subtitle = "Marks camera restricted in synced device policy",
                    checked = device.restrictions.cameraDisabled,
                    onCheckedChange = {
                        onUpdateRestrictions(device, device.restrictions.copy(cameraDisabled = it))
                    }
                )
                RestrictionSwitchRow(
                    title = "USB Data Guard Flag",
                    subtitle = "Marks USB transfer restricted in synced policy",
                    checked = device.restrictions.usbTransferDisabled,
                    onCheckedChange = {
                        onUpdateRestrictions(device, device.restrictions.copy(usbTransferDisabled = it))
                    }
                )
                RestrictionSwitchRow(
                    title = "SafeSearch Policy Flag",
                    subtitle = "Marks SafeSearch enabled in synced web policy",
                    checked = device.webFilter.safeSearchEnabled,
                    onCheckedChange = {
                        onUpdateWebFilter(device, device.webFilter.copy(safeSearchEnabled = it))
                    }
                )
            }
        }

        // Keyword Watchlist
        item {
            CrystalCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Key, null, tint = CrystalColors.OrangePrimary, modifier = Modifier.size(19.dp))
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = "Alert Watchlist Keywords",
                        style = MaterialTheme.typography.titleMedium,
                        color = CrystalColors.InkPrimary
                    )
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
                        topColor = CrystalColors.OrangeBright,
                        bottomColor = CrystalColors.OrangeDeep,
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
                                .clip(RoundedCornerShape(12.dp))
                                .background(CrystalColors.MagentaSoftBg)
                                .border(1.dp, CrystalColors.BorderLight, RoundedCornerShape(12.dp))
                                .padding(horizontal = 12.dp, vertical = 6.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = word,
                                style = MaterialTheme.typography.labelLarge,
                                fontFamily = JetBrainsMono,
                                color = CrystalColors.MagentaDeep
                            )
                            IconButton(onClick = { onRemoveKeyword(word) }) {
                                Icon(Icons.Filled.Close, contentDescription = "Remove keyword", tint = CrystalColors.RubyDeep)
                            }
                        }
                    }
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
            title = { Text("Add App Policy Rule", fontWeight = FontWeight.Bold, color = CrystalColors.InkPrimary) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = name,
                        onValueChange = { name = it },
                        label = { Text("App Name (e.g. WhatsApp, Instagram)") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("Messaging", "Social", "Video", "Gaming").forEach { cat ->
                            val picked = category == cat
                            CrystalShineButton(
                                text = cat.take(6),
                                topColor = if (picked) CrystalColors.MagentaBright else CrystalColors.QuartzBright,
                                bottomColor = if (picked) CrystalColors.VioletDeep else CrystalColors.QuartzDeep,
                                cornerRadius = 11.dp,
                                contentPadding = PaddingValues(horizontal = 4.dp, vertical = 6.dp),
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
                CrystalShineButton(
                    text = "Add Rule",
                    icon = Icons.Filled.CheckCircle,
                    topColor = CrystalColors.EmeraldBright,
                    bottomColor = CrystalColors.EmeraldDeep,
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
                checkedTrackColor = CrystalColors.EmeraldPrimary,
                uncheckedThumbColor = Color.White,
                uncheckedTrackColor = CrystalColors.QuartzBright.copy(alpha = 0.45f)
            )
        )
    }
}
