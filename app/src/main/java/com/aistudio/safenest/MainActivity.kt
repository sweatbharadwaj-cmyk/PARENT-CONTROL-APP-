package com.aistudio.safenest

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ContactPhone
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Devices
import androidx.compose.material.icons.filled.DevicesOther
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.GridView
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.credentials.CredentialManager
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.aistudio.safenest.data.firebase.authStateFlow
import com.aistudio.safenest.data.firebase.signOutGoogle
import com.aistudio.safenest.data.model.ControlMode
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.data.model.SafetyAlert
import com.aistudio.safenest.data.model.UiState
import com.aistudio.safenest.data.repository.ControlPlusRepository
import com.aistudio.safenest.data.telemetry.SyncModePrefs
import com.aistudio.safenest.ui.ControlPlusViewModel
import com.aistudio.safenest.ui.ControlTab
import com.aistudio.safenest.ui.components.CrystalCard
import com.aistudio.safenest.ui.components.CrystalCircleButton
import com.aistudio.safenest.ui.components.CrystalCircleThumbnail
import com.aistudio.safenest.ui.components.CrystalShineButton
import com.aistudio.safenest.ui.screens.AppsScreen
import com.aistudio.safenest.ui.screens.AuthScreen
import com.aistudio.safenest.ui.screens.ContactsExportScreen
import com.aistudio.safenest.ui.screens.DeviceSyncModeScreen
import com.aistudio.safenest.ui.screens.HomeScreen
import com.aistudio.safenest.ui.screens.MirrorScreen
import com.aistudio.safenest.ui.screens.MovementMapScreen
import com.aistudio.safenest.ui.screens.PairDeviceSyncDialog
import com.aistudio.safenest.ui.theme.ControlPlusTheme
import com.aistudio.safenest.ui.theme.CrystalColors
import com.aistudio.safenest.ui.theme.JetBrainsMono
import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import com.google.firebase.firestore.FirebaseFirestore

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            ControlPlusTheme {
                ControlPlusAppNavigation()
            }
        }
    }
}

@Composable
fun ControlPlusAppNavigation() {
    val auth = remember { Firebase.auth }
    val currentUser by auth.authStateFlow().collectAsStateWithLifecycle(initialValue = auth.currentUser)

    val user = currentUser
    if (user != null) {
        key(user.uid) {
            val viewModel: ControlPlusViewModel = viewModel(
                key = user.uid,
                factory = viewModelFactory {
                    initializer {
                        val app = checkNotNull(this[APPLICATION_KEY]) {
                            "APPLICATION_KEY missing from CreationExtras"
                        }
                        val databaseId = app.getString(R.string.firestore_database_id)
                        val db = FirebaseFirestore.getInstance(databaseId)
                        ControlPlusViewModel(
                            repository = ControlPlusRepository(db),
                            currentUserId = user.uid,
                            userName = user.displayName ?: "Control+ Admin",
                            userEmail = user.email ?: "signed-in@gmail.com",
                            userAvatarUrl = user.photoUrl?.toString()
                        )
                    }
                }
            )
            ControlPlusRootShell(viewModel = viewModel)
        }
    } else {
        AuthScreen(onAuthSuccess = {})
    }
}

@Composable
private fun ControlPlusRootShell(
    viewModel: ControlPlusViewModel
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val credentialManager = remember(context) { CredentialManager.create(context) }

    val activeTab by viewModel.activeTab.collectAsStateWithLifecycle()
    val selectedDeviceId by viewModel.selectedDeviceId.collectAsStateWithLifecycle()
    val devicesState by viewModel.devicesState.collectAsStateWithLifecycle()
    val geofencesState by viewModel.geofencesState.collectAsStateWithLifecycle()
    val alertsState by viewModel.alertsState.collectAsStateWithLifecycle()
    val settings by viewModel.settingsState.collectAsStateWithLifecycle()
    val statusBanner by viewModel.statusBanner.collectAsStateWithLifecycle()

    val snackbarHostState = remember { SnackbarHostState() }
    var showDevicePicker by remember { mutableStateOf(false) }
    var showLinkDeviceDialog by remember { mutableStateOf(false) }
    var showAlertsDialog by remember { mutableStateOf(false) }
    var showPairSyncDialog by remember { mutableStateOf(false) }

    val syncModePrefs = remember(context) { SyncModePrefs(context) }
    var syncModeState by remember { mutableStateOf(syncModePrefs.read()) }

    var pendingExportDevice by remember { mutableStateOf<ManagedDevice?>(null) }

    val devices = (devicesState as? UiState.Success)?.data ?: emptyList()
    val geofences = (geofencesState as? UiState.Success)?.data ?: emptyList()
    val alerts = (alertsState as? UiState.Success)?.data ?: emptyList()
    val selectedDevice = remember(devices, selectedDeviceId) {
        devices.firstOrNull { it.id == selectedDeviceId } ?: devices.firstOrNull()
    }
    val unreadAlertsCount = remember(alerts) { alerts.count { !it.acknowledged } }

    // Full-screen PIN-Locked Real-Time Device Sync Mode
    if (syncModeState.enabled) {
        val pairedDevice = remember(devices, syncModeState.pairedDeviceId, selectedDevice) {
            devices.firstOrNull { it.id == syncModeState.pairedDeviceId } ?: selectedDevice
        }
        DeviceSyncModeScreen(
            syncState = syncModeState,
            pairedDevice = pairedDevice,
            geofences = geofences,
            isCloudConnected = true,
            onSyncRealFix = { dev, fix ->
                viewModel.syncRealHardwareFix(
                    context = context,
                    device = dev,
                    fix = fix,
                    geofences = geofences,
                    activeAppLabel = "Control+ Live Sync",
                    showToast = false
                )
            },
            onVerifyPinAndUnlock = { pinAttempt ->
                val unlocked = syncModePrefs.verifyPinAndExit(pinAttempt)
                if (unlocked) {
                    syncModeState = syncModePrefs.read()
                }
                unlocked
            }
        )
        return
    }

    val contactsCsvLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("text/csv")
    ) { uri ->
        val dev = pendingExportDevice ?: selectedDevice
        if (uri != null && dev != null) {
            viewModel.exportContactsCsv(context, uri, dev)
        }
    }

    val fullAuditCsvLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("text/csv")
    ) { uri ->
        val dev = pendingExportDevice ?: selectedDevice
        if (uri != null && dev != null) {
            viewModel.exportFullAuditCsv(context, uri, dev)
        }
    }

    val whatsappDbLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("application/octet-stream")
    ) { uri ->
        val dev = pendingExportDevice ?: selectedDevice
        if (uri != null && dev != null) {
            viewModel.exportWhatsAppSqliteDb(context, uri, dev, alerts)
        }
    }

    LaunchedEffect(statusBanner) {
        val msg = statusBanner
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
            viewModel.clearStatusBanner()
        }
    }

    if (activeTab != ControlTab.HOME) {
        BackHandler { viewModel.selectTab(ControlTab.HOME) }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    listOf(CrystalColors.PearlBgTop, CrystalColors.PearlBgMid, CrystalColors.PearlBgBot)
                )
            )
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = 700.dp)
                .align(Alignment.TopCenter)
                .statusBarsPadding()
        ) {
            // Top Rainbow Crystal Header with SOLID 360-Degree Circular Jewel Corner Buttons
            ControlPlusTopBar(
                userEmail = viewModel.userEmail,
                activeDevice = selectedDevice,
                unreadAlerts = unreadAlertsCount,
                onOpenAddProfile = { showLinkDeviceDialog = true },
                onOpenDevicePicker = { showDevicePicker = true },
                onOpenAlerts = { showAlertsDialog = true },
                onSignOut = {
                    signOutGoogle(credentialManager, scope)
                }
            )

            Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                when (val state = devicesState) {
                    is UiState.Loading -> {
                        Column(
                            modifier = Modifier.fillMaxSize(),
                            verticalArrangement = Arrangement.Center,
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            CircularProgressIndicator(color = CrystalColors.MagentaPrimary)
                            Spacer(Modifier.height(12.dp))
                            Text(
                                text = "Syncing Control+ Cloud Workspace...",
                                style = MaterialTheme.typography.titleMedium,
                                color = CrystalColors.InkSecondary
                            )
                        }
                    }

                    is UiState.Error -> {
                        Box(modifier = Modifier.fillMaxSize().padding(20.dp), contentAlignment = Alignment.Center) {
                            CrystalCard {
                                Text(
                                    text = "Cloud Sync Error",
                                    style = MaterialTheme.typography.titleLarge,
                                    color = CrystalColors.RubyDeep
                                )
                                Spacer(Modifier.height(6.dp))
                                Text(
                                    text = state.message,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = CrystalColors.InkSecondary
                                )
                            }
                        }
                    }

                    is UiState.Success -> {
                        when (activeTab) {
                            ControlTab.HOME -> HomeScreen(
                                device = selectedDevice,
                                devices = devices,
                                alerts = alerts,
                                onSelectDevice = viewModel::selectDevice,
                                onToggleLock = viewModel::toggleScreenLock,
                                onToggleAlarm = viewModel::toggleAlarm,
                                onSyncRealGpsNow = { dev ->
                                    viewModel.syncSingleRealGpsNow(context, dev, geofences)
                                },
                                onApplyMode = viewModel::applyControlMode,
                                onPriorityAlert = { dev ->
                                    viewModel.triggerPriorityAlert(dev, "Priority ping triggered from Control+ console")
                                },
                                onAckAlert = viewModel::acknowledgeAlert,
                                onNavigateTab = viewModel::selectTab,
                                onOpenLinkDevice = { showLinkDeviceDialog = true },
                                onOpenDevicePicker = { showDevicePicker = true },
                                onOpenPairSyncDialog = { showPairSyncDialog = true }
                            )

                            ControlTab.CONTACTS -> ContactsExportScreen(
                                device = selectedDevice,
                                onUpdateContactTrust = viewModel::updateContactTrust,
                                onAddContact = viewModel::addContact,
                                onRequestDownloadContactsCsv = { dev ->
                                    pendingExportDevice = dev
                                    val slug = dev.profileName.lowercase().replace(Regex("[^a-z0-9]+"), "_")
                                    contactsCsvLauncher.launch("controlplus_contacts_${slug}.csv")
                                },
                                onRequestDownloadWhatsAppDb = { dev ->
                                    pendingExportDevice = dev
                                    val slug = dev.profileName.lowercase().replace(Regex("[^a-z0-9]+"), "_")
                                    whatsappDbLauncher.launch("controlplus_audit_${slug}.db")
                                },
                                onRequestDownloadFullAuditCsv = { dev ->
                                    pendingExportDevice = dev
                                    val slug = dev.profileName.lowercase().replace(Regex("[^a-z0-9]+"), "_")
                                    fullAuditCsvLauncher.launch("controlplus_calls_apps_${slug}.csv")
                                }
                            )

                            ControlTab.MOVEMENT -> MovementMapScreen(
                                device = selectedDevice,
                                geofences = geofences,
                                onSyncRealGpsNow = { dev ->
                                    viewModel.syncSingleRealGpsNow(context, dev, geofences)
                                },
                                onOpenPairSyncDialog = { showPairSyncDialog = true },
                                onAddGeofence = viewModel::addGeofence,
                                onToggleGeofence = viewModel::toggleGeofence,
                                onDeleteGeofence = viewModel::deleteGeofence
                            )

                            ControlTab.MIRROR -> MirrorScreen(
                                devices = devices,
                                quadSlots = settings.quadSlots,
                                onToggleLock = viewModel::toggleScreenLock,
                                onToggleAlarm = viewModel::toggleAlarm,
                                onSelectDevice = { id ->
                                    viewModel.selectDevice(id)
                                    viewModel.selectTab(ControlTab.HOME)
                                },
                                onUpdateQuadSlots = viewModel::updateQuadSlots
                            )

                            ControlTab.APPS -> AppsScreen(
                                device = selectedDevice,
                                settings = settings,
                                onToggleAppBlocked = viewModel::toggleAppBlocked,
                                onAddMonitoredApp = viewModel::addMonitoredApp,
                                onUpdateDailyLimit = viewModel::updateDailyLimit,
                                onUpdateRestrictions = viewModel::updateRestrictions,
                                onUpdateWebFilter = viewModel::updateWebFilter,
                                onAddKeyword = viewModel::addWatchKeyword,
                                onRemoveKeyword = viewModel::removeWatchKeyword
                            )
                        }
                    }
                }
            }
        }

        SnackbarHost(
            hostState = snackbarHostState,
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .navigationBarsPadding()
                .padding(bottom = 96.dp, start = 16.dp, end = 16.dp)
        )

        // Floating Prismatic Rainbow Crystal Bottom Dock (Every tab = its own 360-degree rainbow crystal orb!)
        ControlPlusBottomDock(
            activeTab = activeTab,
            onSelectTab = viewModel::selectTab,
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .navigationBarsPadding()
                .padding(horizontal = 14.dp, vertical = 10.dp)
        )
    }

    // Manage & Switch Profiles Dialog
    if (showDevicePicker) {
        AlertDialog(
            onDismissRequest = { showDevicePicker = false },
            title = { Text("All Profiles (${devices.size})", fontWeight = FontWeight.Bold, color = CrystalColors.InkPrimary) },
            text = {
                Column(
                    modifier = Modifier.verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    devices.forEachIndexed { idx, dev ->
                        val isSelected = dev.id == selectedDevice?.id
                        val orbPairs = listOf(
                            CrystalColors.RubyBright to CrystalColors.RubyDeep,
                            CrystalColors.OrangeBright to CrystalColors.OrangeDeep,
                            CrystalColors.EmeraldBright to CrystalColors.EmeraldDeep,
                            CrystalColors.MagentaBright to CrystalColors.VioletDeep
                        )
                        val (oTop, oBot) = orbPairs[idx % orbPairs.size]
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(if (isSelected) CrystalColors.MagentaSoftBg else CrystalColors.PorcelainSoft)
                                .border(
                                    1.4.dp,
                                    if (isSelected) CrystalColors.MagentaPrimary else CrystalColors.BorderLight,
                                    RoundedCornerShape(14.dp)
                                )
                                .clickable {
                                    viewModel.selectDevice(dev.id)
                                    showDevicePicker = false
                                }
                                .padding(10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            CrystalCircleThumbnail(
                                initials = dev.profileName.take(2),
                                topColor = oTop,
                                bottomColor = oBot,
                                size = 40.dp
                            )
                            Spacer(Modifier.width(10.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(dev.profileName, style = MaterialTheme.typography.titleMedium, color = CrystalColors.InkPrimary)
                                Text(
                                    text = dev.groupName.ifBlank { dev.deviceModel },
                                    style = MaterialTheme.typography.labelSmall,
                                    color = CrystalColors.MagentaDeep,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    "${dev.deviceModel} • ${if (dev.battery > 0) "${dev.battery}%" else "--"} • ${dev.activeApp}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = CrystalColors.InkSecondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            if (isSelected) {
                                Icon(Icons.Filled.CheckCircle, null, tint = CrystalColors.EmeraldPrimary)
                            } else if (devices.size > 1) {
                                IconButton(onClick = { viewModel.deleteProfile(dev.id) }) {
                                    Icon(Icons.Filled.Delete, contentDescription = "Remove profile", tint = CrystalColors.RubyDeep)
                                }
                            }
                        }
                    }
                    CrystalShineButton(
                        text = "Add New Profile",
                        icon = Icons.Filled.PersonAdd,
                        topColor = CrystalColors.EmeraldBright,
                        bottomColor = CrystalColors.EmeraldDeep,
                        onClick = {
                            showDevicePicker = false
                            showLinkDeviceDialog = true
                        },
                        modifier = Modifier.fillMaxWidth().testTag("picker_add_profile_btn")
                    )
                }
            },
            confirmButton = {
                CrystalShineButton(
                    text = "Done",
                    topColor = CrystalColors.MagentaBright,
                    bottomColor = CrystalColors.VioletDeep,
                    onClick = { showDevicePicker = false }
                )
            }
        )
    }

    // Multi-Account Add Profile Dialog
    if (showLinkDeviceDialog) {
        var name by remember { mutableStateOf("") }
        var accountEmail by remember { mutableStateOf("") }
        var phone by remember { mutableStateOf("+91 ") }
        var model by remember { mutableStateOf("Samsung Galaxy S24") }
        var selectedLimit by remember { mutableStateOf(180) }
        var selectedMode by remember { mutableStateOf(ControlMode.NORMAL) }
        var addedCount by remember { mutableStateOf(0) }

        AlertDialog(
            onDismissRequest = { showLinkDeviceDialog = false },
            title = {
                Column {
                    Text("Add Profile & Account", fontWeight = FontWeight.ExtraBold, color = CrystalColors.InkPrimary)
                    if (addedCount > 0) {
                        Text(
                            text = "$addedCount profile(s) added — add another below",
                            style = MaterialTheme.typography.labelSmall,
                            color = CrystalColors.EmeraldDeep
                        )
                    }
                }
            },
            text = {
                Column(
                    modifier = Modifier.verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedTextField(
                        value = name,
                        onValueChange = { name = it },
                        label = { Text("Profile Name (e.g. Aarav, Diya)") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth().testTag("add_profile_name_input")
                    )
                    OutlinedTextField(
                        value = accountEmail,
                        onValueChange = { accountEmail = it },
                        label = { Text("Account Gmail") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth().testTag("add_profile_email_input")
                    )
                    OutlinedTextField(
                        value = phone,
                        onValueChange = { phone = it },
                        label = { Text("Mobile Number") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth().testTag("add_profile_phone_input")
                    )
                    OutlinedTextField(
                        value = model,
                        onValueChange = { model = it },
                        label = { Text("Device Model") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth().testTag("add_profile_model_input")
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        listOf("Samsung", "Redmi", "OnePlus", "Pixel").forEach { brand ->
                            val picked = model.startsWith(brand, ignoreCase = true)
                            CrystalShineButton(
                                text = brand,
                                topColor = if (picked) CrystalColors.OrangeBright else CrystalColors.QuartzBright,
                                bottomColor = if (picked) CrystalColors.OrangeDeep else CrystalColors.QuartzDeep,
                                cornerRadius = 11.dp,
                                contentPadding = PaddingValues(horizontal = 4.dp, vertical = 6.dp),
                                onClick = { model = "$brand 5G" },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }

                    Text(
                        text = "Daily Limit: ${selectedLimit}m",
                        style = MaterialTheme.typography.labelLarge,
                        color = CrystalColors.InkPrimary
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        listOf(60, 120, 180, 240).forEach { mins ->
                            val picked = selectedLimit == mins
                            CrystalShineButton(
                                text = "${mins}m",
                                topColor = if (picked) CrystalColors.EmeraldBright else CrystalColors.QuartzBright,
                                bottomColor = if (picked) CrystalColors.EmeraldDeep else CrystalColors.QuartzDeep,
                                cornerRadius = 11.dp,
                                contentPadding = PaddingValues(horizontal = 4.dp, vertical = 6.dp),
                                onClick = { selectedLimit = mins },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }

                    Text(
                        text = "Control Mode",
                        style = MaterialTheme.typography.labelLarge,
                        color = CrystalColors.InkPrimary
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        ControlMode.entries.forEach { m ->
                            val picked = selectedMode == m
                            CrystalShineButton(
                                text = m.label,
                                topColor = if (picked) CrystalColors.MagentaBright else CrystalColors.QuartzBright,
                                bottomColor = if (picked) CrystalColors.VioletDeep else CrystalColors.QuartzDeep,
                                cornerRadius = 11.dp,
                                contentPadding = PaddingValues(horizontal = 4.dp, vertical = 6.dp),
                                onClick = { selectedMode = m },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }

                    CrystalShineButton(
                        text = "Save & Add Another Account",
                        icon = Icons.Filled.Add,
                        topColor = CrystalColors.EmeraldBright,
                        bottomColor = CrystalColors.EmeraldDeep,
                        onClick = {
                            if (name.isNotBlank()) {
                                viewModel.linkNewDevice(name, phone, model, accountEmail, selectedLimit, selectedMode)
                                addedCount++
                                name = ""
                                accountEmail = ""
                                phone = "+91 "
                            }
                        },
                        modifier = Modifier.fillMaxWidth().testTag("save_and_add_another_btn")
                    )
                }
            },
            confirmButton = {
                CrystalShineButton(
                    text = "Add Profile",
                    icon = Icons.Filled.CheckCircle,
                    topColor = CrystalColors.MagentaBright,
                    bottomColor = CrystalColors.VioletDeep,
                    onClick = {
                        if (name.isNotBlank()) {
                            viewModel.linkNewDevice(name, phone, model, accountEmail, selectedLimit, selectedMode)
                        }
                        showLinkDeviceDialog = false
                    },
                    modifier = Modifier.testTag("confirm_add_profile_btn")
                )
            },
            dismissButton = {
                CrystalShineButton(
                    text = "Cancel",
                    topColor = CrystalColors.QuartzBright,
                    bottomColor = CrystalColors.QuartzDeep,
                    onClick = { showLinkDeviceDialog = false }
                )
            }
        )
    }

    if (showAlertsDialog) {
        AlertDialog(
            onDismissRequest = { showAlertsDialog = false },
            title = { Text("Live Alerts (${alerts.size})", fontWeight = FontWeight.Bold, color = CrystalColors.InkPrimary) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    if (alerts.isEmpty()) {
                        Text("No alerts logged yet.", color = CrystalColors.InkSecondary)
                    } else {
                        alerts.take(6).forEach { alert ->
                            AlertDialogRow(alert = alert, onAck = { viewModel.acknowledgeAlert(alert.id) })
                        }
                    }
                }
            },
            confirmButton = {
                CrystalShineButton(
                    text = "Close",
                    topColor = CrystalColors.MagentaBright,
                    bottomColor = CrystalColors.VioletDeep,
                    onClick = { showAlertsDialog = false }
                )
            }
        )
    }

    if (showPairSyncDialog) {
        PairDeviceSyncDialog(
            activeDevice = selectedDevice,
            allDevices = devices,
            onActivateDeviceSyncMode = { target, code, pin ->
                syncModePrefs.activateSyncMode(
                    deviceId = target.id,
                    profileName = target.profileName,
                    pairingCode = code,
                    adminPin = pin
                )
                syncModeState = syncModePrefs.read()
                showPairSyncDialog = false
            },
            onDismiss = { showPairSyncDialog = false }
        )
    }
}

@Composable
private fun AlertDialogRow(alert: SafetyAlert, onAck: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(CrystalColors.PorcelainSoft)
            .border(1.dp, CrystalColors.BorderLight, RoundedCornerShape(14.dp))
            .padding(10.dp)
    ) {
        Text(
            text = "${alert.profileName} • ${alert.appName} (${alert.severity})",
            style = MaterialTheme.typography.titleMedium,
            color = CrystalColors.InkPrimary
        )
        Text(
            text = alert.snippet,
            style = MaterialTheme.typography.bodyMedium,
            color = CrystalColors.InkSecondary
        )
        AnimatedVisibility(visible = !alert.acknowledged) {
            Spacer(Modifier.height(6.dp))
            CrystalShineButton(
                text = "Acknowledge",
                topColor = CrystalColors.EmeraldBright,
                bottomColor = CrystalColors.EmeraldDeep,
                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                onClick = onAck,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
}

@Composable
private fun ControlPlusTopBar(
    userEmail: String,
    activeDevice: ManagedDevice?,
    unreadAlerts: Int,
    onOpenAddProfile: () -> Unit,
    onOpenDevicePicker: () -> Unit,
    onOpenAlerts: () -> Unit,
    onSignOut: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.weight(1f)
        ) {
            // 360-degree rainbow-rimmed diamond crystal Control+ emblem
            Box(
                modifier = Modifier
                    .size(46.dp)
                    .shadow(12.dp, CircleShape, ambientColor = CrystalColors.MagentaPrimary.copy(alpha = 0.50f))
                    .clip(CircleShape)
                    .border(
                        width = 2.4.dp,
                        brush = Brush.sweepGradient(CrystalColors.RainbowSpectrum),
                        shape = CircleShape
                    )
            ) {
                Image(
                    painter = painterResource(id = R.drawable.ic_control_plus_clean),
                    contentDescription = "Control+ rainbow icon",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
            }
            Spacer(Modifier.width(10.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Control+",
                    style = MaterialTheme.typography.titleLarge,
                    color = CrystalColors.InkPrimary
                )
                Text(
                    text = activeDevice?.profileName ?: userEmail,
                    style = MaterialTheme.typography.labelSmall,
                    fontFamily = JetBrainsMono,
                    color = CrystalColors.MagentaDeep,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }

        // Solid Rainbow 360-Degree Circular Jewel Corner Buttons (Emerald, Orange, Gold, Ruby)
        Row(
            horizontalArrangement = Arrangement.spacedBy(7.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            CrystalCircleButton(
                onClick = onOpenAddProfile,
                contentDescriptionText = "Add new profile",
                size = 44.dp,
                topColor = CrystalColors.EmeraldBright,
                bottomColor = CrystalColors.EmeraldDeep,
                modifier = Modifier.testTag("corner_add_profile_btn")
            ) {
                Icon(Icons.Filled.PersonAdd, null, tint = Color.White, modifier = Modifier.size(20.dp))
            }

            CrystalCircleButton(
                onClick = onOpenDevicePicker,
                contentDescriptionText = "Switch managed profile",
                size = 44.dp,
                topColor = CrystalColors.OrangeBright,
                bottomColor = CrystalColors.OrangeDeep,
                modifier = Modifier.testTag("corner_device_selector_btn")
            ) {
                Icon(Icons.Filled.Devices, null, tint = Color.White, modifier = Modifier.size(20.dp))
            }

            CrystalCircleButton(
                onClick = onOpenAlerts,
                contentDescriptionText = "Open live alerts",
                size = 44.dp,
                topColor = CrystalColors.GoldBright,
                bottomColor = CrystalColors.GoldDeep,
                badgeCount = unreadAlerts,
                modifier = Modifier.testTag("corner_alerts_btn")
            ) {
                Icon(Icons.Filled.Notifications, null, tint = Color.White, modifier = Modifier.size(20.dp))
            }

            CrystalCircleButton(
                onClick = onSignOut,
                contentDescriptionText = "Sign out or exit mode",
                size = 44.dp,
                topColor = CrystalColors.RubyBright,
                bottomColor = CrystalColors.RubyDeep,
                modifier = Modifier.testTag("corner_signout_btn")
            ) {
                Icon(Icons.AutoMirrored.Filled.Logout, null, tint = Color.White, modifier = Modifier.size(19.dp))
            }
        }
    }
}

private data class RainbowDockItem(
    val tab: ControlTab,
    val icon: ImageVector,
    val topColor: Color,
    val bottomColor: Color
)

@Composable
private fun ControlPlusBottomDock(
    activeTab: ControlTab,
    onSelectTab: (ControlTab) -> Unit,
    modifier: Modifier = Modifier
) {
    val items = listOf(
        RainbowDockItem(ControlTab.HOME, Icons.Filled.Home, CrystalColors.RubyBright, CrystalColors.RubyDeep),
        RainbowDockItem(ControlTab.CONTACTS, Icons.Filled.ContactPhone, CrystalColors.EmeraldBright, CrystalColors.EmeraldDeep),
        RainbowDockItem(ControlTab.MOVEMENT, Icons.Filled.Explore, CrystalColors.OrangeBright, CrystalColors.OrangeDeep),
        RainbowDockItem(ControlTab.MIRROR, Icons.Filled.DevicesOther, CrystalColors.VioletBright, CrystalColors.VioletDeep),
        RainbowDockItem(ControlTab.APPS, Icons.Filled.GridView, CrystalColors.MagentaBright, CrystalColors.MagentaDeep)
    )

    val dockShape = RoundedCornerShape(26.dp)
    Row(
        modifier = modifier
            .fillMaxWidth()
            .widthIn(max = 620.dp)
            .shadow(
                elevation = 20.dp,
                shape = dockShape,
                ambientColor = CrystalColors.MagentaPrimary.copy(alpha = 0.28f),
                spotColor = CrystalColors.OrangePrimary.copy(alpha = 0.30f)
            )
            .clip(dockShape)
            .background(Brush.linearGradient(listOf(Color.White, Color(0xFFFFF8FC), Color(0xFFFFFBF0))))
            .border(
                width = 1.6.dp,
                brush = Brush.horizontalGradient(CrystalColors.RainbowSpectrum),
                shape = dockShape
            )
            .padding(horizontal = 8.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.SpaceEvenly,
        verticalAlignment = Alignment.CenterVertically
    ) {
        items.forEach { item ->
            val selected = item.tab == activeTab
            Column(
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(14.dp))
                    .clickable { onSelectTab(item.tab) }
                    .padding(vertical = 2.dp)
                    .testTag("dock_tab_${item.tab.name.lowercase()}"),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                if (selected) {
                    CrystalCircleThumbnail(
                        initials = "",
                        topColor = item.topColor,
                        bottomColor = item.bottomColor,
                        icon = item.icon,
                        size = 44.dp
                    )
                } else {
                    Box(
                        modifier = Modifier
                            .size(42.dp)
                            .clip(CircleShape)
                            .background(
                                Brush.verticalGradient(
                                    listOf(Color.White, item.topColor.copy(alpha = 0.14f))
                                )
                            )
                            .border(1.1.dp, item.topColor.copy(alpha = 0.35f), CircleShape),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = item.icon,
                            contentDescription = item.tab.label,
                            tint = item.bottomColor,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }
                Spacer(Modifier.height(3.dp))
                Text(
                    text = item.tab.label,
                    style = MaterialTheme.typography.labelSmall,
                    color = if (selected) item.bottomColor else CrystalColors.InkSecondary,
                    fontWeight = if (selected) FontWeight.ExtraBold else FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}
