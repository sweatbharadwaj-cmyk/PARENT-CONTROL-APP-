package com.aistudio.safenest.ui.screens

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
import androidx.compose.material.icons.filled.Block
import androidx.compose.material.icons.filled.CallMade
import androidx.compose.material.icons.filled.CallMissed
import androidx.compose.material.icons.filled.CallReceived
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ContactPhone
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Storage
import androidx.compose.material.icons.filled.TableChart
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.aistudio.safenest.data.model.ContactTrustStatus
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.ui.components.CrystalCard
import com.aistudio.safenest.ui.components.CrystalCircleThumbnail
import com.aistudio.safenest.ui.components.CrystalHeroCard
import com.aistudio.safenest.ui.components.CrystalShineButton
import com.aistudio.safenest.ui.components.CrystalSquareTag
import com.aistudio.safenest.ui.theme.CrystalColors
import com.aistudio.safenest.ui.theme.JetBrainsMono

@Composable
fun ContactsExportScreen(
    device: ManagedDevice?,
    onUpdateContactTrust: (ManagedDevice, String, ContactTrustStatus) -> Unit,
    onAddContact: (ManagedDevice, String, String, ContactTrustStatus, String) -> Unit,
    onRequestDownloadContactsCsv: (ManagedDevice) -> Unit,
    onRequestDownloadWhatsAppDb: (ManagedDevice) -> Unit,
    onRequestDownloadFullAuditCsv: (ManagedDevice) -> Unit
) {
    var searchQuery by remember { mutableStateOf("") }
    var activeSection by remember { mutableStateOf("CONTACTS") }
    var showAddDialog by remember { mutableStateOf(false) }

    if (device == null) {
        Column(
            modifier = Modifier.fillMaxSize().padding(20.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            CrystalCircleThumbnail(
                initials = "",
                topColor = CrystalColors.EmeraldBright,
                bottomColor = CrystalColors.EmeraldDeep,
                icon = Icons.Filled.ContactPhone,
                size = 56.dp
            )
            Spacer(Modifier.height(10.dp))
            Text("Add a profile first to manage contacts & exports.", color = CrystalColors.InkSecondary)
        }
        return
    }

    val filteredContacts = remember(device.contacts, searchQuery) {
        val q = searchQuery.trim().lowercase()
        if (q.isBlank()) device.contacts
        else device.contacts.filter {
            it.name.lowercase().contains(q) ||
                it.phone.lowercase().contains(q) ||
                it.riskNote.lowercase().contains(q)
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Real File Download Vault (.CSV & Real SQLite .DB)
        item {
            CrystalHeroCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    CrystalCircleThumbnail(
                        initials = "",
                        topColor = CrystalColors.GoldBright,
                        bottomColor = CrystalColors.OrangeDeep,
                        icon = Icons.Filled.Storage,
                        size = 46.dp
                    )
                    Spacer(Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Direct Phone Export Vault",
                            style = MaterialTheme.typography.titleLarge,
                            color = Color.White
                        )
                        Text(
                            text = "Save real .CSV spreadsheets & SQLite .DB files directly onto your phone.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = Color.White.copy(alpha = 0.90f)
                        )
                    }
                }
                Spacer(Modifier.height(14.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    CrystalShineButton(
                        text = "Contacts .CSV",
                        icon = Icons.Filled.TableChart,
                        topColor = CrystalColors.EmeraldBright,
                        bottomColor = CrystalColors.EmeraldDeep,
                        onClick = { onRequestDownloadContactsCsv(device) },
                        modifier = Modifier.weight(1f).testTag("export_contacts_csv_btn")
                    )
                    CrystalShineButton(
                        text = "Audit .DB",
                        icon = Icons.Filled.Storage,
                        topColor = CrystalColors.OrangeBright,
                        bottomColor = CrystalColors.OrangeDeep,
                        onClick = { onRequestDownloadWhatsAppDb(device) },
                        modifier = Modifier.weight(1f).testTag("export_whatsapp_db_btn")
                    )
                }
                Spacer(Modifier.height(10.dp))
                CrystalShineButton(
                    text = "Download Full Calls & Apps Report (.CSV)",
                    icon = Icons.Filled.Download,
                    topColor = CrystalColors.VioletBright,
                    bottomColor = CrystalColors.VioletDeep,
                    onClick = { onRequestDownloadFullAuditCsv(device) },
                    modifier = Modifier.fillMaxWidth().testTag("export_full_audit_csv_btn")
                )
            }
        }

        // Rainbow Section Switcher
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                CrystalShineButton(
                    text = "Contacts (${device.contacts.size})",
                    icon = Icons.Filled.ContactPhone,
                    topColor = if (activeSection == "CONTACTS") CrystalColors.MagentaBright else CrystalColors.QuartzBright,
                    bottomColor = if (activeSection == "CONTACTS") CrystalColors.MagentaDeep else CrystalColors.QuartzDeep,
                    onClick = { activeSection = "CONTACTS" },
                    modifier = Modifier.weight(1f).testTag("tab_all_contacts_btn")
                )
                CrystalShineButton(
                    text = "Call Logs (${device.callLogs.size})",
                    icon = Icons.Filled.History,
                    topColor = if (activeSection == "CALLS") CrystalColors.OrangeBright else CrystalColors.QuartzBright,
                    bottomColor = if (activeSection == "CALLS") CrystalColors.OrangeDeep else CrystalColors.QuartzDeep,
                    onClick = { activeSection = "CALLS" },
                    modifier = Modifier.weight(1f).testTag("tab_call_logs_btn")
                )
            }
        }

        if (activeSection == "CONTACTS") {
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    OutlinedTextField(
                        value = searchQuery,
                        onValueChange = { searchQuery = it },
                        placeholder = { Text("Search name or number...") },
                        leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null, tint = CrystalColors.MagentaPrimary) },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.weight(1f).testTag("contacts_search_input")
                    )
                    CrystalShineButton(
                        text = "Add",
                        icon = Icons.Filled.PersonAdd,
                        topColor = CrystalColors.EmeraldBright,
                        bottomColor = CrystalColors.EmeraldDeep,
                        onClick = { showAddDialog = true },
                        modifier = Modifier.testTag("add_contact_btn")
                    )
                }
            }

            if (filteredContacts.isEmpty()) {
                item {
                    CrystalCard {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            CrystalCircleThumbnail(
                                initials = "",
                                topColor = CrystalColors.MagentaBright,
                                bottomColor = CrystalColors.VioletDeep,
                                icon = Icons.Filled.PersonAdd,
                                size = 44.dp
                            )
                            Spacer(Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text("No Saved Contacts Yet", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                                Text(
                                    "Add real numbers you want to Trust, Watch, or Block, then export as .CSV or SQLite .DB.",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = CrystalColors.InkSecondary
                                )
                            }
                        }
                        Spacer(Modifier.height(12.dp))
                        CrystalShineButton(
                            text = "Add Real Contact Number",
                            icon = Icons.Filled.PersonAdd,
                            topColor = CrystalColors.EmeraldBright,
                            bottomColor = CrystalColors.EmeraldDeep,
                            onClick = { showAddDialog = true },
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            } else {
                items(filteredContacts, key = { it.id }) { contact ->
                    val (avatarTop, avatarBot, badgeBg, badgeText) = when (contact.trustStatus) {
                        ContactTrustStatus.TRUSTED -> QuadColors(
                            CrystalColors.EmeraldBright, CrystalColors.EmeraldDeep,
                            CrystalColors.EmeraldSoftBg, CrystalColors.EmeraldDeep
                        )
                        ContactTrustStatus.WATCH -> QuadColors(
                            CrystalColors.GoldBright, CrystalColors.OrangeDeep,
                            CrystalColors.GoldSoftBg, CrystalColors.GoldDeep
                        )
                        ContactTrustStatus.BLOCKED -> QuadColors(
                            CrystalColors.RubyBright, CrystalColors.RubyDeep,
                            CrystalColors.RubySoftBg, CrystalColors.RubyDeep
                        )
                    }

                    CrystalCard(cornerRadius = 20.dp, contentPadding = PaddingValues(14.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            CrystalCircleThumbnail(
                                initials = "",
                                topColor = avatarTop,
                                bottomColor = avatarBot,
                                icon = when (contact.trustStatus) {
                                    ContactTrustStatus.TRUSTED -> Icons.Filled.VerifiedUser
                                    ContactTrustStatus.WATCH -> Icons.Filled.Person
                                    ContactTrustStatus.BLOCKED -> Icons.Filled.Block
                                },
                                size = 46.dp
                            )
                            Spacer(Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = contact.name,
                                        style = MaterialTheme.typography.titleMedium,
                                        color = CrystalColors.InkPrimary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.weight(1f)
                                    )
                                    Spacer(Modifier.width(6.dp))
                                    CrystalSquareTag(
                                        text = contact.trustStatus.label.uppercase(),
                                        bgColor = badgeBg,
                                        textColor = badgeText
                                    )
                                }
                                Spacer(Modifier.height(2.dp))
                                Text(
                                    text = contact.phone,
                                    style = MaterialTheme.typography.labelLarge,
                                    fontFamily = JetBrainsMono,
                                    color = CrystalColors.MagentaDeep
                                )
                                Text(
                                    text = "${contact.callCount} logs • ${contact.lastContactedLabel}${if (contact.riskNote.isNotBlank()) " • ${contact.riskNote}" else ""}",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = CrystalColors.InkSecondary,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }

                        Spacer(Modifier.height(10.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            CrystalShineButton(
                                text = "Trust",
                                icon = Icons.Filled.CheckCircle,
                                topColor = if (contact.trustStatus == ContactTrustStatus.TRUSTED) CrystalColors.EmeraldBright else CrystalColors.QuartzBright,
                                bottomColor = if (contact.trustStatus == ContactTrustStatus.TRUSTED) CrystalColors.EmeraldDeep else CrystalColors.QuartzDeep,
                                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 10.dp),
                                onClick = { onUpdateContactTrust(device, contact.id, ContactTrustStatus.TRUSTED) },
                                modifier = Modifier.weight(1f)
                            )
                            CrystalShineButton(
                                text = "Watch",
                                icon = Icons.Filled.Visibility,
                                topColor = if (contact.trustStatus == ContactTrustStatus.WATCH) CrystalColors.GoldBright else CrystalColors.QuartzBright,
                                bottomColor = if (contact.trustStatus == ContactTrustStatus.WATCH) CrystalColors.OrangeDeep else CrystalColors.QuartzDeep,
                                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 10.dp),
                                onClick = { onUpdateContactTrust(device, contact.id, ContactTrustStatus.WATCH) },
                                modifier = Modifier.weight(1f)
                            )
                            CrystalShineButton(
                                text = "Block",
                                icon = Icons.Filled.Block,
                                topColor = if (contact.trustStatus == ContactTrustStatus.BLOCKED) CrystalColors.RubyBright else CrystalColors.QuartzBright,
                                bottomColor = if (contact.trustStatus == ContactTrustStatus.BLOCKED) CrystalColors.RubyDeep else CrystalColors.QuartzDeep,
                                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 10.dp),
                                onClick = { onUpdateContactTrust(device, contact.id, ContactTrustStatus.BLOCKED) },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            }
        } else {
            if (device.callLogs.isEmpty()) {
                item {
                    CrystalCard {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            CrystalCircleThumbnail(
                                initials = "",
                                topColor = CrystalColors.OrangeBright,
                                bottomColor = CrystalColors.OrangeDeep,
                                icon = Icons.Filled.History,
                                size = 44.dp
                            )
                            Spacer(Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text("No Call Logs Recorded Yet", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                                Text(
                                    "Only genuine synced call records appear here — no fake or sample call entries.",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = CrystalColors.InkSecondary
                                )
                            }
                        }
                    }
                }
            } else {
                items(device.callLogs, key = { it.id }) { call ->
                    val (icon, topCol, botCol) = when (call.direction) {
                        "OUTGOING" -> Triple(Icons.Filled.CallMade, CrystalColors.OrangeBright, CrystalColors.OrangeDeep)
                        "MISSED" -> Triple(Icons.Filled.CallMissed, CrystalColors.RubyBright, CrystalColors.RubyDeep)
                        else -> Triple(Icons.Filled.CallReceived, CrystalColors.EmeraldBright, CrystalColors.EmeraldDeep)
                    }
                    CrystalCard(cornerRadius = 20.dp, contentPadding = PaddingValues(14.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            CrystalCircleThumbnail(
                                initials = "",
                                topColor = topCol,
                                bottomColor = botCol,
                                icon = icon,
                                size = 44.dp
                            )
                            Spacer(Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = call.displayName,
                                        style = MaterialTheme.typography.titleMedium,
                                        color = CrystalColors.InkPrimary
                                    )
                                    if (call.unsaved) {
                                        CrystalSquareTag(
                                            text = "UNSAVED",
                                            bgColor = CrystalColors.GoldSoftBg,
                                            textColor = CrystalColors.GoldDeep
                                        )
                                    }
                                }
                                Text(
                                    text = call.phone,
                                    style = MaterialTheme.typography.labelLarge,
                                    fontFamily = JetBrainsMono,
                                    color = CrystalColors.MagentaDeep
                                )
                                Text(
                                    text = "${call.direction} • ${call.durationSec / 60}m ${call.durationSec % 60}s • ${call.timestampLabel} • ${call.locationLabel}",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = CrystalColors.InkSecondary
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    if (showAddDialog) {
        var name by remember { mutableStateOf("") }
        var phone by remember { mutableStateOf("+91 ") }
        var note by remember { mutableStateOf("") }
        var selectedStatus by remember { mutableStateOf(ContactTrustStatus.WATCH) }

        AlertDialog(
            onDismissRequest = { showAddDialog = false },
            title = { Text("Add Contact to Monitor", fontWeight = FontWeight.Bold, color = CrystalColors.InkPrimary) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = name,
                        onValueChange = { name = it },
                        label = { Text("Contact Name") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = phone,
                        onValueChange = { phone = it },
                        label = { Text("Phone Number") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = note,
                        onValueChange = { note = it },
                        label = { Text("Audit Note (optional)") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        ContactTrustStatus.entries.forEach { st ->
                            val (tCol, bCol) = when (st) {
                                ContactTrustStatus.TRUSTED -> CrystalColors.EmeraldBright to CrystalColors.EmeraldDeep
                                ContactTrustStatus.WATCH -> CrystalColors.GoldBright to CrystalColors.OrangeDeep
                                ContactTrustStatus.BLOCKED -> CrystalColors.RubyBright to CrystalColors.RubyDeep
                            }
                            CrystalShineButton(
                                text = st.label,
                                topColor = if (selectedStatus == st) tCol else CrystalColors.QuartzBright,
                                bottomColor = if (selectedStatus == st) bCol else CrystalColors.QuartzDeep,
                                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
                                onClick = { selectedStatus = st },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            },
            confirmButton = {
                CrystalShineButton(
                    text = "Save Contact",
                    icon = Icons.Filled.CheckCircle,
                    topColor = CrystalColors.EmeraldBright,
                    bottomColor = CrystalColors.EmeraldDeep,
                    onClick = {
                        onAddContact(device, name, phone, selectedStatus, note)
                        showAddDialog = false
                    }
                )
            },
            dismissButton = {
                CrystalShineButton(
                    text = "Cancel",
                    topColor = CrystalColors.QuartzBright,
                    bottomColor = CrystalColors.QuartzDeep,
                    onClick = { showAddDialog = false }
                )
            }
        )
    }
}

private data class QuadColors(
    val top: Color,
    val bot: Color,
    val bg: Color,
    val txt: Color
)
