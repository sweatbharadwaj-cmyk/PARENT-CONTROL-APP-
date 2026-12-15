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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Block
import androidx.compose.material.icons.filled.CallMade
import androidx.compose.material.icons.filled.CallMissed
import androidx.compose.material.icons.filled.CallReceived
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Storage
import androidx.compose.material.icons.filled.TableChart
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
            Text("Select or link a device to view contacts and exports.", color = CrystalColors.InkSecondary)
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
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 112.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Real File Download Vault (.CSV & SQLite .DB)
        item {
            CrystalHeroCard {
                Text(
                    text = "Direct Phone Export Vault",
                    style = MaterialTheme.typography.titleLarge,
                    color = Color.White
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = "Download complete contact numbers (.csv), WhatsApp & device audit SQLite database (.db), and call logs directly onto your phone.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = Color.White.copy(alpha = 0.88f)
                )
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
                        text = "WhatsApp .DB",
                        icon = Icons.Filled.Storage,
                        topColor = CrystalColors.CyanBright,
                        bottomColor = Color(0xFF0369A1),
                        onClick = { onRequestDownloadWhatsAppDb(device) },
                        modifier = Modifier.weight(1f).testTag("export_whatsapp_db_btn")
                    )
                }
                Spacer(Modifier.height(10.dp))
                CrystalShineButton(
                    text = "Download Full Calls & Apps Report (.CSV)",
                    icon = Icons.Filled.Download,
                    topColor = CrystalColors.IndigoBright,
                    bottomColor = CrystalColors.IndigoDeep,
                    onClick = { onRequestDownloadFullAuditCsv(device) },
                    modifier = Modifier.fillMaxWidth().testTag("export_full_audit_csv_btn")
                )
            }
        }

        // Section Switcher & Add Contact Button (Modern Squircle Buttons — NO pill capsules)
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                CrystalShineButton(
                    text = "All Contacts (${device.contacts.size})",
                    topColor = if (activeSection == "CONTACTS") CrystalColors.CobaltBright else Color(0xFF64748B),
                    bottomColor = if (activeSection == "CONTACTS") CrystalColors.CobaltDeep else Color(0xFF334155),
                    onClick = { activeSection = "CONTACTS" },
                    modifier = Modifier.weight(1f).testTag("tab_all_contacts_btn")
                )
                CrystalShineButton(
                    text = "Call Logs (${device.callLogs.size})",
                    topColor = if (activeSection == "CALLS") CrystalColors.CobaltBright else Color(0xFF64748B),
                    bottomColor = if (activeSection == "CALLS") CrystalColors.CobaltDeep else Color(0xFF334155),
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
                        leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.weight(1f).testTag("contacts_search_input")
                    )
                    CrystalShineButton(
                        text = "Add",
                        icon = Icons.Filled.Add,
                        topColor = CrystalColors.CobaltBright,
                        bottomColor = CrystalColors.CobaltDeep,
                        onClick = { showAddDialog = true },
                        modifier = Modifier.testTag("add_contact_btn")
                    )
                }
            }

            items(filteredContacts, key = { it.id }) { contact ->
                val (avatarTop, avatarBot, badgeBg, badgeText) = when (contact.trustStatus) {
                    ContactTrustStatus.TRUSTED -> QuadColors(
                        CrystalColors.EmeraldBright, CrystalColors.EmeraldDeep,
                        Color(0xFFD1FAE5), CrystalColors.EmeraldDeep
                    )
                    ContactTrustStatus.WATCH -> QuadColors(
                        CrystalColors.AmberBright, CrystalColors.AmberDeep,
                        Color(0xFFFEF3C7), CrystalColors.AmberDeep
                    )
                    ContactTrustStatus.BLOCKED -> QuadColors(
                        CrystalColors.CrimsonBright, CrystalColors.CrimsonDeep,
                        Color(0xFFFFE4E6), CrystalColors.CrimsonDeep
                    )
                }

                CrystalCard(cornerRadius = 18.dp, contentPadding = PaddingValues(14.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        CrystalCircleThumbnail(
                            initials = contact.name.split(" ").take(2).joinToString("") { it.take(1) }.ifBlank { "C" },
                            topColor = avatarTop,
                            bottomColor = avatarBot,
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
                                color = CrystalColors.CobaltDeep
                            )
                            Text(
                                text = "${contact.callCount} calls • ${contact.lastContactedLabel}${if (contact.riskNote.isNotBlank()) " • ${contact.riskNote}" else ""}",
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
                            topColor = if (contact.trustStatus == ContactTrustStatus.TRUSTED) CrystalColors.EmeraldBright else Color(0xFF94A3B8),
                            bottomColor = if (contact.trustStatus == ContactTrustStatus.TRUSTED) CrystalColors.EmeraldDeep else Color(0xFF475569),
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 10.dp),
                            onClick = { onUpdateContactTrust(device, contact.id, ContactTrustStatus.TRUSTED) },
                            modifier = Modifier.weight(1f)
                        )
                        CrystalShineButton(
                            text = "Watch",
                            icon = Icons.Filled.Visibility,
                            topColor = if (contact.trustStatus == ContactTrustStatus.WATCH) CrystalColors.AmberBright else Color(0xFF94A3B8),
                            bottomColor = if (contact.trustStatus == ContactTrustStatus.WATCH) CrystalColors.AmberDeep else Color(0xFF475569),
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 10.dp),
                            onClick = { onUpdateContactTrust(device, contact.id, ContactTrustStatus.WATCH) },
                            modifier = Modifier.weight(1f)
                        )
                        CrystalShineButton(
                            text = "Block",
                            icon = Icons.Filled.Block,
                            topColor = if (contact.trustStatus == ContactTrustStatus.BLOCKED) CrystalColors.CrimsonBright else Color(0xFF94A3B8),
                            bottomColor = if (contact.trustStatus == ContactTrustStatus.BLOCKED) CrystalColors.CrimsonDeep else Color(0xFF475569),
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 10.dp),
                            onClick = { onUpdateContactTrust(device, contact.id, ContactTrustStatus.BLOCKED) },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        } else {
            items(device.callLogs, key = { it.id }) { call ->
                val (icon, topCol, botCol) = when (call.direction) {
                    "OUTGOING" -> Triple(Icons.Filled.CallMade, CrystalColors.CobaltBright, CrystalColors.CobaltDeep)
                    "MISSED" -> Triple(Icons.Filled.CallMissed, CrystalColors.CrimsonBright, CrystalColors.CrimsonDeep)
                    else -> Triple(Icons.Filled.CallReceived, CrystalColors.EmeraldBright, CrystalColors.EmeraldDeep)
                }
                CrystalCard(cornerRadius = 18.dp, contentPadding = PaddingValues(14.dp)) {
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
                                        bgColor = Color(0xFFFEF3C7),
                                        textColor = CrystalColors.AmberDeep
                                    )
                                }
                            }
                            Text(
                                text = call.phone,
                                style = MaterialTheme.typography.labelLarge,
                                fontFamily = JetBrainsMono,
                                color = CrystalColors.CobaltDeep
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

    if (showAddDialog) {
        var name by remember { mutableStateOf("") }
        var phone by remember { mutableStateOf("+91 ") }
        var note by remember { mutableStateOf("") }
        var selectedStatus by remember { mutableStateOf(ContactTrustStatus.WATCH) }

        AlertDialog(
            onDismissRequest = { showAddDialog = false },
            title = { Text("Add Contact to Monitor", fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = name,
                        onValueChange = { name = it },
                        label = { Text("Contact Name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = phone,
                        onValueChange = { phone = it },
                        label = { Text("Phone Number") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = note,
                        onValueChange = { note = it },
                        label = { Text("Audit Note (optional)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        ContactTrustStatus.entries.forEach { st ->
                            CrystalShineButton(
                                text = st.label,
                                topColor = if (selectedStatus == st) CrystalColors.CobaltBright else Color(0xFF94A3B8),
                                bottomColor = if (selectedStatus == st) CrystalColors.CobaltDeep else Color(0xFF475569),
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
                    onClick = {
                        onAddContact(device, name, phone, selectedStatus, note)
                        showAddDialog = false
                    }
                )
            },
            dismissButton = {
                CrystalShineButton(
                    text = "Cancel",
                    topColor = Color(0xFF64748B),
                    bottomColor = Color(0xFF334155),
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
