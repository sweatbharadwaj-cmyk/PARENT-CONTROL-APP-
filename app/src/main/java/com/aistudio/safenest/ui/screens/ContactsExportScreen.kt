package com.aistudio.safenest.ui.screens

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.provider.ContactsContract
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.CallMade
import androidx.compose.material.icons.filled.CallMissed
import androidx.compose.material.icons.filled.CallReceived
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ContactPhone
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.ImportContacts
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Storage
import androidx.compose.material.icons.filled.Sync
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.aistudio.safenest.data.model.ContactTrustStatus
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.data.telemetry.RealDeviceTelemetry
import com.aistudio.safenest.ui.components.CrystalCard
import com.aistudio.safenest.ui.components.CrystalCircleButton
import com.aistudio.safenest.ui.components.CrystalCircleThumbnail
import com.aistudio.safenest.ui.components.CrystalHeroCard
import com.aistudio.safenest.ui.components.CrystalShineButton
import com.aistudio.safenest.ui.components.CrystalSquareTag
import com.aistudio.safenest.ui.components.RainbowCrystalButton
import com.aistudio.safenest.ui.components.WaterdropPill
import com.aistudio.safenest.ui.theme.CrystalColors
import com.aistudio.safenest.ui.theme.JetBrainsMono

@Composable
fun ContactsExportScreen(
    device: ManagedDevice?,
    onUpdateContactTrust: (ManagedDevice, String, ContactTrustStatus) -> Unit,
    onAddContact: (ManagedDevice, String, String, ContactTrustStatus, String) -> Unit,
    onImportPhoneContact: (ManagedDevice, Uri) -> Unit,
    onSyncAllPhoneContacts: (ManagedDevice) -> Unit,
    onDialContact: (ManagedDevice, String, String) -> Unit,
    onRequestDownloadContactsCsv: (ManagedDevice) -> Unit,
    onRequestDownloadWhatsAppDb: (ManagedDevice) -> Unit,
    onRequestDownloadFullAuditCsv: (ManagedDevice) -> Unit
) {
    val context = LocalContext.current
    var searchQuery by remember { mutableStateOf("") }
    var activeSection by remember { mutableStateOf("CONTACTS") }
    var trustFilter by remember { mutableStateOf("ALL") }
    var showAddDialog by remember { mutableStateOf(false) }

    // Manual READ_CONTACTS runtime permission prompt for full Phonebook Sync
    val contactsPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted && device != null) {
            onSyncAllPhoneContacts(device)
        }
    }

    // Zero-permission real Android single-contact Phonebook Picker
    val contactPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val uri = result.data?.data
            if (uri != null && device != null) {
                onImportPhoneContact(device, uri)
            }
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

    val filteredContacts = remember(device.contacts, searchQuery, trustFilter) {
        val q = searchQuery.trim().lowercase()
        device.contacts.filter { ct ->
            val matchesFilter = when (trustFilter) {
                "TRUSTED" -> ct.trustStatus == ContactTrustStatus.TRUSTED
                "WATCH" -> ct.trustStatus == ContactTrustStatus.WATCH
                "BLOCKED" -> ct.trustStatus == ContactTrustStatus.BLOCKED
                else -> true
            }
            val matchesQuery = q.isBlank() ||
                ct.name.lowercase().contains(q) ||
                ct.phone.lowercase().contains(q) ||
                ct.riskNote.lowercase().contains(q)
            matchesFilter && matchesQuery
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 116.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Real File Download Vault (.CSV & Real SQLite .DB) in Waterdrop Glass Hero
        item {
            CrystalHeroCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    CrystalCircleThumbnail(
                        initials = "",
                        topColor = CrystalColors.WaterDropIce,
                        bottomColor = CrystalColors.WaterDropSapphire,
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
                            text = "Save real .CSV spreadsheets & SQLite .DB files directly onto your phone storage.",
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
                        contentColor = Color.White,
                        onClick = { onRequestDownloadContactsCsv(device) },
                        modifier = Modifier.weight(1f).testTag("export_contacts_csv_btn")
                    )
                    CrystalShineButton(
                        text = "Audit .DB",
                        icon = Icons.Filled.Storage,
                        topColor = CrystalColors.GoldBright,
                        bottomColor = CrystalColors.GoldDeep,
                        contentColor = Color.White,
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
                    contentColor = Color.White,
                    onClick = { onRequestDownloadFullAuditCsv(device) },
                    modifier = Modifier.fillMaxWidth().testTag("export_full_audit_csv_btn")
                )
            }
        }

        // Translucent Waterdrop Section Switcher Pills
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                WaterdropPill(
                    text = "Contacts (${device.contacts.size})",
                    icon = Icons.Filled.ContactPhone,
                    selected = activeSection == "CONTACTS",
                    accentColor = CrystalColors.WaterDropAqua,
                    onClick = { activeSection = "CONTACTS" },
                    modifier = Modifier.weight(1f).testTag("tab_all_contacts_btn")
                )
                WaterdropPill(
                    text = "Call Logs (${device.callLogs.size})",
                    icon = Icons.Filled.History,
                    selected = activeSection == "CALLS",
                    accentColor = CrystalColors.VioletPrimary,
                    onClick = { activeSection = "CALLS" },
                    modifier = Modifier.weight(1f).testTag("tab_call_logs_btn")
                )
            }
        }

        if (activeSection == "CONTACTS") {
            // Search + Real Android Phonebook Import + Add Manual
            item {
                CrystalCard(cornerRadius = 22.dp, contentPadding = PaddingValues(14.dp)) {
                    OutlinedTextField(
                        value = searchQuery,
                        onValueChange = { searchQuery = it },
                        placeholder = { Text("Search name, phone, or note...") },
                        leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null, tint = CrystalColors.WaterDropAqua) },
                        singleLine = true,
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth().testTag("contacts_search_input")
                    )
                    Spacer(Modifier.height(10.dp))
                    RainbowCrystalButton(
                        text = "Sync All Phone Contacts",
                        icon = Icons.Filled.Sync,
                        onClick = {
                            if (RealDeviceTelemetry.hasContactsPermission(context)) {
                                onSyncAllPhoneContacts(device)
                            } else {
                                contactsPermissionLauncher.launch(Manifest.permission.READ_CONTACTS)
                            }
                        },
                        modifier = Modifier.fillMaxWidth().testTag("sync_all_contacts_btn")
                    )
                    Spacer(Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        CrystalShineButton(
                            text = "Pick 1 Contact",
                            icon = Icons.Filled.ImportContacts,
                            topColor = CrystalColors.WaterDropAqua,
                            bottomColor = CrystalColors.WaterDropSapphire,
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 11.dp),
                            onClick = {
                                val pickIntent = Intent(
                                    Intent.ACTION_PICK,
                                    ContactsContract.CommonDataKinds.Phone.CONTENT_URI
                                )
                                contactPickerLauncher.launch(pickIntent)
                            },
                            modifier = Modifier.weight(1.1f).testTag("import_phonebook_btn")
                        )
                        CrystalShineButton(
                            text = "Add Manual",
                            icon = Icons.Filled.PersonAdd,
                            topColor = CrystalColors.EmeraldBright,
                            bottomColor = CrystalColors.EmeraldDeep,
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 11.dp),
                            onClick = { showAddDialog = true },
                            modifier = Modifier.weight(0.9f).testTag("add_contact_btn")
                        )
                    }
                    Spacer(Modifier.height(10.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        listOf("ALL" to "All", "TRUSTED" to "Trusted", "WATCH" to "Watch", "BLOCKED" to "Blocked")
                            .forEach { (key, label) ->
                                val tint = when (key) {
                                    "TRUSTED" -> CrystalColors.EmeraldPrimary
                                    "WATCH" -> CrystalColors.GoldPrimary
                                    "BLOCKED" -> CrystalColors.RubyPrimary
                                    else -> CrystalColors.WaterDropAqua
                                }
                                WaterdropPill(
                                    text = label,
                                    selected = trustFilter == key,
                                    accentColor = tint,
                                    onClick = { trustFilter = key },
                                    modifier = Modifier.weight(1f)
                                )
                            }
                    }
                }
            }

            if (filteredContacts.isEmpty()) {
                item {
                    CrystalCard {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            CrystalCircleThumbnail(
                                initials = "",
                                topColor = CrystalColors.WaterDropAqua,
                                bottomColor = CrystalColors.WaterDropSapphire,
                                icon = Icons.Filled.ImportContacts,
                                size = 44.dp
                            )
                            Spacer(Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = if (device.contacts.isEmpty()) "No Saved Contacts Yet" else "No Matching Contacts",
                                    style = MaterialTheme.typography.titleMedium,
                                    color = CrystalColors.InkPrimary
                                )
                                Text(
                                    text = "Import genuine numbers from your Android Phonebook or add manually to Trust, Watch, Block, or dial directly.",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = CrystalColors.InkSecondary
                                )
                            }
                        }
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
                            CrystalColors.GoldBright, CrystalColors.GoldDeep,
                            CrystalColors.GoldSoftBg, CrystalColors.GoldDeep
                        )
                        ContactTrustStatus.BLOCKED -> QuadColors(
                            CrystalColors.RubyBright, CrystalColors.RubyDeep,
                            CrystalColors.RubySoftBg, CrystalColors.RubyDeep
                        )
                    }

                    CrystalCard(cornerRadius = 22.dp, contentPadding = PaddingValues(14.dp)) {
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
                                    color = CrystalColors.WaterDropSapphire
                                )
                                Text(
                                    text = "${contact.callCount} logs • ${contact.lastContactedLabel}${if (contact.riskNote.isNotBlank()) " • ${contact.riskNote}" else ""}",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = CrystalColors.InkSecondary,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            Spacer(Modifier.width(8.dp))
                            CrystalCircleButton(
                                onClick = { onDialContact(device, contact.name, contact.phone) },
                                contentDescriptionText = "Call ${contact.name}",
                                size = 42.dp,
                                topColor = CrystalColors.EmeraldBright,
                                bottomColor = CrystalColors.EmeraldDeep,
                                modifier = Modifier.testTag("dial_contact_${contact.id}")
                            ) {
                                Icon(Icons.Filled.Call, contentDescription = null, tint = CrystalColors.EmeraldDeep, modifier = Modifier.size(19.dp))
                            }
                        }

                        Spacer(Modifier.height(10.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            WaterdropPill(
                                text = "Trust",
                                icon = Icons.Filled.CheckCircle,
                                selected = contact.trustStatus == ContactTrustStatus.TRUSTED,
                                accentColor = CrystalColors.EmeraldPrimary,
                                onClick = { onUpdateContactTrust(device, contact.id, ContactTrustStatus.TRUSTED) },
                                modifier = Modifier.weight(1f)
                            )
                            WaterdropPill(
                                text = "Watch",
                                icon = Icons.Filled.Visibility,
                                selected = contact.trustStatus == ContactTrustStatus.WATCH,
                                accentColor = CrystalColors.GoldPrimary,
                                onClick = { onUpdateContactTrust(device, contact.id, ContactTrustStatus.WATCH) },
                                modifier = Modifier.weight(1f)
                            )
                            WaterdropPill(
                                text = "Block",
                                icon = Icons.Filled.Block,
                                selected = contact.trustStatus == ContactTrustStatus.BLOCKED,
                                accentColor = CrystalColors.RubyPrimary,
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
                                topColor = CrystalColors.WaterDropAqua,
                                bottomColor = CrystalColors.WaterDropSapphire,
                                icon = Icons.Filled.History,
                                size = 44.dp
                            )
                            Spacer(Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text("No Call Logs Recorded Yet", style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                                Text(
                                    "Tap the Call button on any contact or profile to dial via Android Phone and log real call timestamps here.",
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
                        "OUTGOING" -> Triple(Icons.Filled.CallMade, CrystalColors.WaterDropAqua, CrystalColors.WaterDropSapphire)
                        "MISSED" -> Triple(Icons.Filled.CallMissed, CrystalColors.RubyBright, CrystalColors.RubyDeep)
                        else -> Triple(Icons.Filled.CallReceived, CrystalColors.EmeraldBright, CrystalColors.EmeraldDeep)
                    }
                    CrystalCard(cornerRadius = 22.dp, contentPadding = PaddingValues(14.dp)) {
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
                                        color = CrystalColors.InkPrimary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.weight(1f)
                                    )
                                    if (call.unsaved) {
                                        Spacer(Modifier.width(6.dp))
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
                                    color = CrystalColors.WaterDropSapphire
                                )
                                Text(
                                    text = "${call.direction} • ${call.timestampLabel} • ${call.locationLabel}",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = CrystalColors.InkSecondary,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            Spacer(Modifier.width(8.dp))
                            CrystalCircleButton(
                                onClick = { onDialContact(device, call.displayName, call.phone) },
                                contentDescriptionText = "Call back ${call.displayName}",
                                size = 40.dp,
                                topColor = CrystalColors.EmeraldBright,
                                bottomColor = CrystalColors.EmeraldDeep
                            ) {
                                Icon(Icons.Filled.Call, contentDescription = null, tint = CrystalColors.EmeraldDeep, modifier = Modifier.size(18.dp))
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
            containerColor = Color(0xF5F4FBFF),
            shape = RoundedCornerShape(26.dp),
            title = { Text("Add Contact to Monitor", fontWeight = FontWeight.Bold, color = CrystalColors.InkPrimary) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = name,
                        onValueChange = { name = it },
                        label = { Text("Contact Name") },
                        singleLine = true,
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = phone,
                        onValueChange = { phone = it },
                        label = { Text("Phone Number") },
                        singleLine = true,
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = note,
                        onValueChange = { note = it },
                        label = { Text("Audit Note (optional)") },
                        singleLine = true,
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        ContactTrustStatus.entries.forEach { st ->
                            val tint = when (st) {
                                ContactTrustStatus.TRUSTED -> CrystalColors.EmeraldPrimary
                                ContactTrustStatus.WATCH -> CrystalColors.GoldPrimary
                                ContactTrustStatus.BLOCKED -> CrystalColors.RubyPrimary
                            }
                            WaterdropPill(
                                text = st.label,
                                selected = selectedStatus == st,
                                accentColor = tint,
                                onClick = { selectedStatus = st },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            },
            confirmButton = {
                RainbowCrystalButton(
                    text = "Save Contact",
                    icon = Icons.Filled.CheckCircle,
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
