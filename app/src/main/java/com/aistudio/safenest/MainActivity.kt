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
import androidx.compose.material.icons.filled.PhonelinkLock
import androidx.compose.material.icons.filled.Settings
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
import androidx.compose.ui.draw.drawWithContent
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
import com.aistudio.safenest.data.telemetry.SafetyNotificationHelper
import com.aistudio.safenest.data.telemetry.SyncModePrefs
import com.aistudio.safenest.ui.ControlPlusViewModel
import com.aistudio.safenest.ui.ControlTab
import com.aistudio.safenest.ui.components.CrystalCard
import com.aistudio.safenest.ui.components.CrystalCircleButton
import com.aistudio.safenest.ui.components.CrystalCircleThumbnail
import com.aistudio.safenest.ui.components.CrystalShineButton
import com.aistudio.safenest.ui.components.RainbowCrystalButton
import com.aistudio.safenest.ui.components.WaterdropAmbientBackdrop
import com.aistudio.safenest.ui.components.WaterdropPill
import com.aistudio.safenest.ui.screens.AppsScreen
import com.aistudio.safenest.ui.screens.AuthScreen
import com.aistudio.safenest.ui.screens.ContactsExportScreen
import com.aistudio.safenest.ui.screens.DeviceSyncModeScreen
import com.aistudio.safenest.ui.screens.HomeScreen
import com.aistudio.safenest.ui.screens.MirrorScreen
import com.aistudio.safenest.ui.screens.MovementMapScreen
import com.aistudio.safenest.ui.screens.PairDeviceSyncDialog
import com.aistudio.safenest.ui.screens.SettingsScreen
import com.aistudio.safenest.ui.theme.AppThemePrefs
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
        CrystalColors.activeTheme = AppThemePrefs.load(this)
        setContent {
            ControlPlusTheme(preset = CrystalColors.activeTheme) {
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

    // Real Android System Notifications whenever a new CRITICAL / HIGH alert arrives in Firestore
    val notifiedAlertIds = remember { mutableSetOf<String>() }
    var alertsInitialized by remember { mutableStateOf(false) }
    LaunchedEffect(alerts) {
        if (!alertsInitialized) {
            alerts.forEach { notifiedAlertIds.add(it.id) }
            if (alertsState is UiState.Success) alertsInitialized = true
        } else {
            alerts.filter { !it.acknowledged && (it.severity == "CRITICAL" || it.severity == "HIGH") }
                .forEach { alert ->
                    if (notifiedAlertIds.add(alert.id)) {
                        SafetyNotificationHelper.showAlertNotification(
                            context = context,
                            title = "${alert.profileName} • ${alert.appName}",
                            body = alert.snippet,
                            isAdminBanner = alert.appName == "Admin Note",
                            notificationId = alert.id.hashCode()
                        )
                    }
                }
        }
    }

    // Full-screen PIN-Locked Native Companion Sync & Live Telemetry Mode
    if (syncModeState.enabled) {
        val pairedDevice = remember(devices, syncModeState.pairedDeviceId, selectedDevice) {
            devices.firstOrNull { it.id == syncModeState.pairedDeviceId } ?: selectedDevice
        }
        DeviceSyncModeScreen(
            syncState = syncModeState,
            pairedDevice = pairedDevice,
            geofences = geofences,
            alerts = alerts,
            isCloudConnected = true,
            onSyncRealFix = { dev, fix, activeAppLabel ->
                viewModel.syncRealHardwareFix(
                    context = context,
                    device = dev,
                    fix = fix,
                    geofences = geofences,
                    activeAppLabel = activeAppLabel,
                    showToast = false
                )
            },
            onSyncRealApps = { dev, showToast ->
                viewModel.syncRealAppUsage(context, dev, showToast = showToast)
            },
            onClearLocatePing = { dev ->
                viewModel.clearRemoteLocatePing(dev)
            },
            onSendDeviceSos = { dev, reason ->
                viewModel.sendChildSosAlert(context, dev, reason, geofences)
            },
            onSendDeviceCheckIn = { dev ->
                viewModel.sendChildSafeCheckIn(context, dev, geofences)
            },
            onAcknowledgeAlert = viewModel::acknowledgeAlert,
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

    Box(modifier = Modifier.fillMaxSize()) {
        // Liquid Waterdrop Ambient Refraction Layer
        WaterdropAmbientBackdrop()

        Column(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = 700.dp)
                .align(Alignment.TopCenter)
                .statusBarsPadding()
        ) {
            // Top Translucent Waterdrop Crystal Header (streamlined; full Account/Theme/Permissions inside Settings tab)
            ControlPlusTopBar(
                userEmail = viewModel.userEmail,
                activeDevice = selectedDevice,
                unreadAlerts = unreadAlertsCount,
                onOpenChildMode = { showPairSyncDialog = true },
                onOpenAddProfile = { showLinkDeviceDialog = true },
                onOpenDevicePicker = { showDevicePicker = true },
                onOpenAlerts = { showAlertsDialog = true },
                onOpenSettings = { viewModel.selectTab(ControlTab.SETTINGS) }
            )

            Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                when (val state = devicesState) {
                    is UiState.Loading -> {
                        Column(
                            modifier = Modifier.fillMaxSize(),
                            verticalArrangement = Arrangement.Center,
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            CircularProgressIndicator(color = CrystalColors.WaterDropAqua)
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
                                    color = CrystalColors.TextRuby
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
                                onSyncRealAppsNow = { dev ->
                                    viewModel.syncRealAppUsage(context, dev, showToast = true)
                                },
                                onRequestRemoteLocatePing = viewModel::requestRemoteLocatePing,
                                onDialDevice = { dev ->
                                    viewModel.dialAndRecordCall(context, dev, dev.profileName, dev.phone)
                                },
                                onApplyMode = viewModel::applyControlMode,
                                onApplySafetyPreset = viewModel::applySafetyPreset,
                                onGrantBonusTime = viewModel::grantBonusScreenTime,
                                onSendAdminMessage = viewModel::sendAdminDirectMessage,
                                onPriorityAlert = { dev ->
                                    viewModel.triggerPriorityAlert(dev, "Priority ping triggered from Admin Console")
                                },
                                onAckAlert = viewModel::acknowledgeAlert,
                                onAckAllAlerts = { viewModel.acknowledgeAllAlerts(alerts) },
                                onNavigateTab = viewModel::selectTab,
                                onOpenLinkDevice = { showLinkDeviceDialog = true },
                                onOpenDevicePicker = { showDevicePicker = true },
                                onOpenPairSyncDialog = { showPairSyncDialog = true }
                            )

                            ControlTab.CONTACTS -> ContactsExportScreen(
                                device = selectedDevice,
                                onUpdateContactTrust = viewModel::updateContactTrust,
                                onAddContact = viewModel::addContact,
                                onImportPhoneContact = { dev, uri ->
                                    viewModel.importPickedPhoneContact(context, dev, uri)
                                },
                                onSyncAllPhoneContacts = { dev ->
                                    viewModel.syncAllDeviceContacts(context, dev)
                                },
                                onDialContact = { dev, name, phone ->
                                    viewModel.dialAndRecordCall(context, dev, name, phone)
                                },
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
                                onRequestRemoteLocatePing = viewModel::requestRemoteLocatePing,
                                onUpdateSpeedLimit = { dev, kmh ->
                                    viewModel.updateRestrictions(dev, dev.restrictions.copy(speedLimitAlertKmh = kmh))
                                },
                                onUpdateRestrictions = viewModel::updateRestrictions,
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
                                onRequestRemoteLocatePing = viewModel::requestRemoteLocatePing,
                                onPingAllDevices = { viewModel.pingAllFleetDevices(devices) },
                                onSelectDevice = { id ->
                                    viewModel.selectDevice(id)
                                    viewModel.selectTab(ControlTab.HOME)
                                },
                                onUpdateQuadSlots = viewModel::updateQuadSlots
                            )

                            ControlTab.APPS -> AppsScreen(
                                device = selectedDevice,
                                settings = settings,
                                onSyncRealAppUsage = { dev ->
                                    viewModel.syncRealAppUsage(context, dev, showToast = true)
                                },
                                onToggleAppBlocked = viewModel::toggleAppBlocked,
                                onAdjustAppLimit = viewModel::updateAppDailyLimit,
                                onAddMonitoredApp = viewModel::addMonitoredApp,
                                onUpdateDailyLimit = viewModel::updateDailyLimit,
                                onGrantBonusTime = viewModel::grantBonusScreenTime,
                                onSetCategoryBlocked = viewModel::setCategoryAppsBlocked,
                                onUpdateRestrictions = viewModel::updateRestrictions,
                                onUpdateWebFilter = viewModel::updateWebFilter,
                                onAddBlockedDomain = viewModel::addBlockedDomain,
                                onRemoveBlockedDomain = viewModel::removeBlockedDomain,
                                onAddKeyword = viewModel::addWatchKeyword,
                                onRemoveKeyword = viewModel::removeWatchKeyword,
                                onTestKeywordGuard = viewModel::scanAndLogKeywordAlert
                            )

                            ControlTab.SETTINGS -> SettingsScreen(
                                userName = viewModel.userName,
                                userEmail = viewModel.userEmail,
                                activeDevice = selectedDevice,
                                deviceCount = devices.size,
                                unreadAlerts = unreadAlertsCount,
                                activeTheme = CrystalColors.activeTheme,
                                onSelectTheme = { preset ->
                                    CrystalColors.activeTheme = preset
                                    AppThemePrefs.save(context, preset)
                                },
                                onOpenChildMode = { showPairSyncDialog = true },
                                onOpenAddProfile = { showLinkDeviceDialog = true },
                                onOpenDevicePicker = { showDevicePicker = true },
                                onOpenAlerts = { showAlertsDialog = true },
                                onSyncAllPhoneContacts = { dev ->
                                    viewModel.syncAllDeviceContacts(context, dev)
                                },
                                onExportContactsCsv = { dev ->
                                    pendingExportDevice = dev
                                    val slug = dev.profileName.lowercase().replace(Regex("[^a-z0-9]+"), "_")
                                    contactsCsvLauncher.launch("controlplus_contacts_${slug}.csv")
                                },
                                onExportAuditDb = { dev ->
                                    pendingExportDevice = dev
                                    val slug = dev.profileName.lowercase().replace(Regex("[^a-z0-9]+"), "_")
                                    whatsappDbLauncher.launch("controlplus_audit_${slug}.db")
                                },
                                onExportFullCsv = { dev ->
                                    pendingExportDevice = dev
                                    val slug = dev.profileName.lowercase().replace(Regex("[^a-z0-9]+"), "_")
                                    fullAuditCsvLauncher.launch("controlplus_calls_apps_${slug}.csv")
                                },
                                onSignOut = {
                                    signOutGoogle(credentialManager, scope)
                                }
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

        // Floating Translucent Liquid Waterdrop Bottom Dock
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
            containerColor = CrystalColors.DialogSurface,
            shape = RoundedCornerShape(26.dp),
            title = { Text("All Profiles (${devices.size})", fontWeight = FontWeight.Bold, color = CrystalColors.InkPrimary) },
            text = {
                Column(
                    modifier = Modifier.verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    devices.forEachIndexed { idx, dev ->
                        val isSelected = dev.id == selectedDevice?.id
                        val orbPairs = listOf(
                            CrystalColors.WaterDropAqua to CrystalColors.WaterDropSapphire,
                            CrystalColors.EmeraldBright to CrystalColors.EmeraldDeep,
                            CrystalColors.VioletBright to CrystalColors.VioletDeep,
                            CrystalColors.GoldBright to CrystalColors.GoldDeep
                        )
                        val (oTop, oBot) = orbPairs[idx % orbPairs.size]
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(16.dp))
                                .background(if (isSelected) CrystalColors.WaterGlassTint else CrystalColors.SubSurface)
                                .border(
                                    1.4.dp,
                                    if (isSelected) CrystalColors.WaterDropAqua else CrystalColors.CardBorderRim,
                                    RoundedCornerShape(16.dp)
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
                                    color = CrystalColors.TextAccent,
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
                                    Icon(Icons.Filled.Delete, contentDescription = "Remove profile", tint = CrystalColors.TextRuby)
                                }
                            }
                        }
                    }
                    RainbowCrystalButton(
                        text = "Add New Profile",
                        icon = Icons.Filled.PersonAdd,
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
                    topColor = CrystalColors.WaterDropAqua,
                    bottomColor = CrystalColors.WaterDropSapphire,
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
            containerColor = CrystalColors.DialogSurface,
            shape = RoundedCornerShape(26.dp),
            title = {
                Column {
                    Text("Add Profile & Account", fontWeight = FontWeight.ExtraBold, color = CrystalColors.InkPrimary)
                    if (addedCount > 0) {
                        Text(
                            text = "$addedCount profile(s) added — add another below",
                            style = MaterialTheme.typography.labelSmall,
                            color = CrystalColors.TextEmerald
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
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth().testTag("add_profile_name_input")
                    )
                    OutlinedTextField(
                        value = accountEmail,
                        onValueChange = { accountEmail = it },
                        label = { Text("Account Gmail") },
                        singleLine = true,
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth().testTag("add_profile_email_input")
                    )
                    OutlinedTextField(
                        value = phone,
                        onValueChange = { phone = it },
                        label = { Text("Mobile Number") },
                        singleLine = true,
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth().testTag("add_profile_phone_input")
                    )
                    OutlinedTextField(
                        value = model,
                        onValueChange = { model = it },
                        label = { Text("Device Model") },
                        singleLine = true,
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth().testTag("add_profile_model_input")
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        listOf("Samsung", "Redmi", "OnePlus", "Pixel").forEach { brand ->
                            val picked = model.startsWith(brand, ignoreCase = true)
                            WaterdropPill(
                                text = brand,
                                selected = picked,
                                accentColor = CrystalColors.WaterDropAqua,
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
                            WaterdropPill(
                                text = "${mins}m",
                                selected = picked,
                                accentColor = CrystalColors.EmeraldPrimary,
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
                            WaterdropPill(
                                text = m.label,
                                selected = picked,
                                accentColor = when (m) {
                                    ControlMode.NORMAL -> CrystalColors.EmeraldPrimary
                                    ControlMode.RESTRICTED -> CrystalColors.GoldPrimary
                                    ControlMode.LOCKDOWN -> CrystalColors.RubyPrimary
                                },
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
                RainbowCrystalButton(
                    text = "Add Profile",
                    icon = Icons.Filled.CheckCircle,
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
            containerColor = CrystalColors.DialogSurface,
            shape = RoundedCornerShape(26.dp),
            title = { Text("Live Alerts (${alerts.size})", fontWeight = FontWeight.Bold, color = CrystalColors.InkPrimary) },
            text = {
                Column(
                    modifier = Modifier.verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    if (alerts.isEmpty()) {
                        Text("No alerts logged yet.", color = CrystalColors.InkSecondary)
                    } else {
                        alerts.take(8).forEach { alert ->
                            AlertDialogRow(alert = alert, onAck = { viewModel.acknowledgeAlert(alert.id) })
                        }
                    }
                }
            },
            confirmButton = {
                CrystalShineButton(
                    text = "Close",
                    topColor = CrystalColors.WaterDropAqua,
                    bottomColor = CrystalColors.WaterDropSapphire,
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
            .clip(RoundedCornerShape(16.dp))
            .background(CrystalColors.SubSurface)
            .border(1.1.dp, CrystalColors.CardBorderRim, RoundedCornerShape(16.dp))
            .padding(10.dp)
    ) {
        Text(
            text = "${alert.profileName} • ${alert.appName} (${alert.severity})",
            style = MaterialTheme.typography.titleMedium,
            color = if (alert.severity == "CRITICAL") CrystalColors.TextRuby else CrystalColors.InkPrimary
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
    onOpenChildMode: () -> Unit,
    onOpenAddProfile: () -> Unit,
    onOpenDevicePicker: () -> Unit,
    onOpenAlerts: () -> Unit,
    onOpenSettings: () -> Unit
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
            Box(
                modifier = Modifier
                    .size(44.dp)
                    .shadow(10.dp, CircleShape, ambientColor = CrystalColors.WaterDropAqua.copy(alpha = 0.42f))
                    .clip(CircleShape)
                    .border(
                        width = 2.2.dp,
                        brush = Brush.sweepGradient(CrystalColors.RainbowSpectrum),
                        shape = CircleShape
                    )
            ) {
                Image(
                    painter = painterResource(id = R.drawable.ic_control_plus_clean),
                    contentDescription = "Control+ waterdrop emblem",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
            }
            Spacer(Modifier.width(9.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Control+",
                    style = MaterialTheme.typography.titleLarge,
                    color = CrystalColors.InkPrimary,
                    maxLines = 1
                )
                Text(
                    text = activeDevice?.profileName ?: userEmail,
                    style = MaterialTheme.typography.labelSmall,
                    fontFamily = JetBrainsMono,
                    color = CrystalColors.TextAccent,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }

        // Brushed-Gold / Spherical Waterdrop Quick Actions (Child Mode, Add, Profiles, Alerts, Settings)
        val isDark = CrystalColors.isDark
        Row(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            CrystalCircleButton(
                onClick = onOpenChildMode,
                contentDescriptionText = "Switch to Companion Sync Mode",
                size = 40.dp,
                topColor = CrystalColors.WaterDropAqua,
                bottomColor = CrystalColors.WaterDropSapphire,
                modifier = Modifier.testTag("corner_companion_mode_btn")
            ) {
                Icon(Icons.Filled.PhonelinkLock, null, tint = if (isDark) Color(0xFFFDE68A) else CrystalColors.WaterDropSapphire, modifier = Modifier.size(18.dp))
            }

            CrystalCircleButton(
                onClick = onOpenAddProfile,
                contentDescriptionText = "Add new profile",
                size = 40.dp,
                topColor = CrystalColors.EmeraldBright,
                bottomColor = CrystalColors.EmeraldDeep,
                modifier = Modifier.testTag("corner_add_profile_btn")
            ) {
                Icon(Icons.Filled.PersonAdd, null, tint = if (isDark) Color(0xFFFDE68A) else CrystalColors.GoldDeep, modifier = Modifier.size(18.dp))
            }

            CrystalCircleButton(
                onClick = onOpenDevicePicker,
                contentDescriptionText = "Switch managed profile",
                size = 40.dp,
                topColor = CrystalColors.OrangeBright,
                bottomColor = CrystalColors.OrangeDeep,
                modifier = Modifier.testTag("corner_device_selector_btn")
            ) {
                Icon(Icons.Filled.Devices, null, tint = if (isDark) Color(0xFFFDBA74) else CrystalColors.OrangeDeep, modifier = Modifier.size(18.dp))
            }

            CrystalCircleButton(
                onClick = onOpenAlerts,
                contentDescriptionText = "Open live alerts",
                size = 40.dp,
                topColor = CrystalColors.GoldBright,
                bottomColor = CrystalColors.GoldDeep,
                badgeCount = unreadAlerts,
                modifier = Modifier.testTag("corner_alerts_btn")
            ) {
                Icon(Icons.Filled.Notifications, null, tint = if (isDark) Color(0xFFFDE68A) else CrystalColors.GoldDeep, modifier = Modifier.size(18.dp))
            }

            CrystalCircleButton(
                onClick = onOpenSettings,
                contentDescriptionText = "Open settings",
                size = 40.dp,
                topColor = CrystalColors.MagentaBright,
                bottomColor = CrystalColors.MagentaDeep,
                modifier = Modifier.testTag("corner_settings_btn")
            ) {
                Icon(Icons.Filled.Settings, null, tint = if (isDark) Color(0xFFE9D5FF) else CrystalColors.MagentaDeep, modifier = Modifier.size(18.dp))
            }
        }
    }
}

private data class WaterDockItem(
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
    val isDark = CrystalColors.isDark
    val items = listOf(
        WaterDockItem(ControlTab.HOME, Icons.Filled.Home, CrystalColors.WaterDropAqua, CrystalColors.WaterDropSapphire),
        WaterDockItem(ControlTab.CONTACTS, Icons.Filled.ContactPhone, CrystalColors.EmeraldBright, CrystalColors.EmeraldDeep),
        WaterDockItem(ControlTab.MOVEMENT, Icons.Filled.Explore, CrystalColors.OrangeBright, CrystalColors.OrangeDeep),
        WaterDockItem(ControlTab.MIRROR, Icons.Filled.DevicesOther, CrystalColors.MagentaBright, CrystalColors.MagentaDeep),
        WaterDockItem(ControlTab.APPS, Icons.Filled.GridView, CrystalColors.VioletBright, CrystalColors.VioletDeep),
        WaterDockItem(ControlTab.SETTINGS, Icons.Filled.Settings, CrystalColors.RubyBright, CrystalColors.RubyDeep)
    )

    val dockShape = RoundedCornerShape(30.dp)
    Row(
        modifier = modifier
            .fillMaxWidth()
            .widthIn(max = 640.dp)
            .shadow(
                elevation = 16.dp,
                shape = dockShape,
                ambientColor = if (isDark) Color(0x77000000) else CrystalColors.WaterDropAqua.copy(alpha = 0.24f),
                spotColor = CrystalColors.WaterDropCyan.copy(alpha = 0.26f)
            )
            .clip(dockShape)
            .background(
                Brush.linearGradient(
                    if (isDark) {
                        listOf(
                            Color(0xEE7A5216),
                            Color(0xEA5E3D0D),
                            Color(0xEE4A3008)
                        )
                    } else {
                        listOf(
                            Color.White.copy(alpha = 0.78f),
                            Color(0xFFFFF5FA).copy(alpha = 0.64f),
                            Color(0xFFFCE7F3).copy(alpha = 0.54f)
                        )
                    }
                )
            )
            .drawWithContent {
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.White.copy(alpha = if (isDark) 0.14f else 0.65f),
                            Color.Transparent
                        ),
                        startY = 0f,
                        endY = size.height * 0.42f
                    )
                )
                drawContent()
            }
            .border(
                width = 1.5.dp,
                brush = Brush.horizontalGradient(CrystalColors.RainbowSpectrum),
                shape = dockShape
            )
            .padding(horizontal = 6.dp, vertical = 7.dp),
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
                        size = 38.dp
                    )
                } else {
                    Box(
                        modifier = Modifier
                            .size(36.dp)
                            .clip(CircleShape)
                            .background(
                                Brush.verticalGradient(
                                    if (isDark) {
                                        listOf(Color(0xCC855B18), Color(0xE05E3D0D))
                                    } else {
                                        listOf(Color.White.copy(alpha = 0.72f), item.topColor.copy(alpha = 0.16f))
                                    }
                                )
                            )
                            .border(
                                1.1.dp,
                                if (isDark) Color(0x88D8B25D) else Color.White.copy(alpha = 0.88f),
                                CircleShape
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = item.icon,
                            contentDescription = item.tab.label,
                            tint = if (isDark) Color(0xFFE7C873) else item.bottomColor,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
                Spacer(Modifier.height(3.dp))
                Text(
                    text = item.tab.label,
                    style = MaterialTheme.typography.labelSmall,
                    color = when {
                        selected && isDark -> Color(0xFFFDE68A)
                        selected -> item.bottomColor
                        else -> CrystalColors.InkSecondary
                    },
                    fontWeight = if (selected) FontWeight.ExtraBold else FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}
