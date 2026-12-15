package com.aistudio.safenest.ui.screens

import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Block
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Switch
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
            Text("Link a device to inspect installed apps and usage.", color = CrystalColors.InkSecondary)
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
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 112.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Screen Usage Summary Header
        item {
            CrystalHeroCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Complete App Usage Monitor",
                            style = MaterialTheme.typography.titleLarge,
                            color = Color.White
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "Active now: ${device.activeApp} • ${device.totalMinutesUsedToday}m used / ${device.dailyScreenTimeLimitMin}m limit",
                            style = MaterialTheme.typography.bodyMedium,
                            color = Color.White.copy(alpha = 0.88f)
                        )
                    }
                    CrystalSquareTag(
                        text = "${device.apps.count { it.blocked }} BLOCKED",
                        bgColor = CrystalColors.CrimsonBright.copy(alpha = 0.35f),
                        textColor = Color.White
                    )
                }

                Spacer(Modifier.height(12.dp))

                Text(
                    text = "Daily Screen Time Limit: ${sliderMinutes.toInt()} minutes",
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
                        activeTrackColor = CrystalColors.CyanBright,
                        inactiveTrackColor = Color.White.copy(alpha = 0.25f)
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
                    placeholder = { Text("Search used apps...") },
                    leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.weight(1f).testTag("apps_search_input")
                )
                CrystalShineButton(
                    text = "Add App",
                    icon = Icons.Filled.Add,
                    topColor = CrystalColors.CobaltBright,
                    bottomColor = CrystalColors.CobaltDeep,
                    onClick = { showAddAppDialog = true },
                    modifier = Modifier.testTag("add_app_btn")
                )
            }
        }

        // Complete App List
        items(filteredApps, key = { it.id }) { app ->
            val ratio = if (app.dailyLimitMinutes > 0) {
                (app.minutesUsedToday.toFloat() / app.dailyLimitMinutes.toFloat()).coerceIn(0f, 1f)
            } else 0f

            val (topCol, botCol) = when (app.category) {
                "Messaging" -> CrystalColors.EmeraldBright to CrystalColors.EmeraldDeep
                "Social" -> CrystalColors.IndigoBright to CrystalColors.IndigoDeep
                "Video" -> CrystalColors.CrimsonBright to CrystalColors.CrimsonDeep
                "Gaming" -> CrystalColors.AmberBright to CrystalColors.AmberDeep
                else -> CrystalColors.CobaltBright to CrystalColors.CobaltDeep
            }

            CrystalCard(cornerRadius = 18.dp, contentPadding = PaddingValues(14.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    CrystalCircleThumbnail(
                        initials = app.appName.take(2),
                        topColor = if (app.blocked) Color(0xFF64748B) else topCol,
                        bottomColor = if (app.blocked) Color(0xFF334155) else botCol,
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
                                    bgColor = Color(0xFFD1FAE5),
                                    textColor = CrystalColors.EmeraldDeep
                                )
                            }
                            if (app.blocked) {
                                CrystalSquareTag(
                                    text = "BLOCKED",
                                    bgColor = Color(0xFFFFE4E6),
                                    textColor = CrystalColors.CrimsonDeep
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
                                .height(6.dp)
                                .clip(RoundedCornerShape(4.dp)),
                            color = if (app.blocked) CrystalColors.CrimsonBright else if (ratio > 0.85f) CrystalColors.AmberBright else CrystalColors.CobaltPrimary,
                            trackColor = Color(0xFFE2ECFA)
                        )
                    }
                    Spacer(Modifier.width(10.dp))
                    CrystalShineButton(
                        text = if (app.blocked) "Allow" else "Block",
                        icon = if (app.blocked) Icons.Filled.CheckCircle else Icons.Filled.Block,
                        topColor = if (app.blocked) CrystalColors.EmeraldBright else CrystalColors.CrimsonBright,
                        bottomColor = if (app.blocked) CrystalColors.EmeraldDeep else CrystalColors.CrimsonDeep,
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 10.dp),
                        onClick = { onToggleAppBlocked(device, app.id) },
                        modifier = Modifier.testTag("toggle_app_${app.id}")
                    )
                }
            }
        }

        // System Restrictions & DNS Shield
        item {
            CrystalCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Shield, null, tint = CrystalColors.CobaltPrimary)
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = "Device Security & DNS Filter",
                        style = MaterialTheme.typography.titleMedium,
                        color = CrystalColors.InkPrimary
                    )
                }
                Spacer(Modifier.height(8.dp))
                RestrictionSwitchRow(
                    title = "Uninstall Protection",
                    subtitle = "Prevent unauthorized app removal",
                    checked = device.restrictions.uninstallBlocked,
                    onCheckedChange = {
                        onUpdateRestrictions(device, device.restrictions.copy(uninstallBlocked = it))
                    }
                )
                RestrictionSwitchRow(
                    title = "Disable Camera Access",
                    subtitle = "Block camera hardware remotely",
                    checked = device.restrictions.cameraDisabled,
                    onCheckedChange = {
                        onUpdateRestrictions(device, device.restrictions.copy(cameraDisabled = it))
                    }
                )
                RestrictionSwitchRow(
                    title = "Block USB File Transfer",
                    subtitle = "Lock external data cable transfers",
                    checked = device.restrictions.usbTransferDisabled,
                    onCheckedChange = {
                        onUpdateRestrictions(device, device.restrictions.copy(usbTransferDisabled = it))
                    }
                )
                RestrictionSwitchRow(
                    title = "Local DNS SafeSearch Filter",
                    subtitle = "Sinkhole harmful domains & trackers",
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
                Text(
                    text = "Alert Watchlist Keywords",
                    style = MaterialTheme.typography.titleMedium,
                    color = CrystalColors.InkPrimary
                )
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
                                .background(Color(0xFFF1F5FD))
                                .padding(horizontal = 12.dp, vertical = 6.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = word,
                                style = MaterialTheme.typography.labelLarge,
                                fontFamily = JetBrainsMono,
                                color = CrystalColors.CobaltDeep
                            )
                            IconButton(onClick = { onRemoveKeyword(word) }) {
                                Icon(Icons.Filled.Close, contentDescription = "Remove keyword", tint = CrystalColors.CrimsonDeep)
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
            title = { Text("Track Installed App", fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = name,
                        onValueChange = { name = it },
                        label = { Text("App Name (e.g. Discord, TikTok)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = category,
                        onValueChange = { category = it },
                        label = { Text("Category") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = limitText,
                        onValueChange = { limitText = it.filter { c -> c.isDigit() } },
                        label = { Text("Daily Limit (min)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                CrystalShineButton(
                    text = "Add App",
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
                    topColor = Color(0xFF64748B),
                    bottomColor = Color(0xFF334155),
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
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}
