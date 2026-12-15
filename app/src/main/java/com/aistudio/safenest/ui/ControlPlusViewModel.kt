package com.aistudio.safenest.ui

import android.content.Context
import android.net.Uri
import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.aistudio.safenest.data.export.AuditExportManager
import com.aistudio.safenest.data.model.AppUsageEntry
import com.aistudio.safenest.data.model.CallLogEntry
import com.aistudio.safenest.data.model.ContactEntry
import com.aistudio.safenest.data.model.ContactTrustStatus
import com.aistudio.safenest.data.model.ControlMode
import com.aistudio.safenest.data.model.ControlSettings
import com.aistudio.safenest.data.model.DeviceRestrictions
import com.aistudio.safenest.data.model.GeofenceZone
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.data.model.SafetyAlert
import com.aistudio.safenest.data.model.UiState
import com.aistudio.safenest.data.model.WebFilterPolicy
import com.aistudio.safenest.data.repository.ControlPlusRepository
import com.aistudio.safenest.data.telemetry.RealAppUsageScanner
import com.aistudio.safenest.data.telemetry.RealDeviceTelemetry
import com.aistudio.safenest.data.telemetry.RealGpsFix
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.random.Random

enum class ControlTab(val label: String) {
    HOME("Home"),
    CONTACTS("Contacts"),
    MOVEMENT("Map"),
    MIRROR("Monitor"),
    APPS("Apps"),
    SETTINGS("Settings")
}

class ControlPlusViewModel(
    private val repository: ControlPlusRepository,
    val currentUserId: String,
    val userName: String,
    val userEmail: String,
    val userAvatarUrl: String?
) : ViewModel() {

    private val _selectedDeviceId = MutableStateFlow("")
    val selectedDeviceId: StateFlow<String> = _selectedDeviceId.asStateFlow()

    private val _activeTab = MutableStateFlow(ControlTab.HOME)
    val activeTab: StateFlow<ControlTab> = _activeTab.asStateFlow()

    private val _statusBanner = MutableStateFlow<String?>(null)
    val statusBanner: StateFlow<String?> = _statusBanner.asStateFlow()

    private var lastLowBatteryAlertMs: Long = 0L
    private var lastOverspeedAlertMs: Long = 0L
    private var lastViolationAlertKey: String = ""
    private var lastNewAppAlertKey: String = ""

    val devicesState: StateFlow<UiState<List<ManagedDevice>>> =
        repository.observeDevices(currentUserId)
            .map<List<ManagedDevice>, UiState<List<ManagedDevice>>> { list ->
                if (_selectedDeviceId.value.isBlank() && list.isNotEmpty()) {
                    _selectedDeviceId.value = list.first().id
                }
                UiState.Success(list)
            }
            .catch { error ->
                val firestoreError = generateSequence(error) { it.cause }
                    .filterIsInstance<FirebaseFirestoreException>()
                    .firstOrNull()
                if (firestoreError == null && error is CancellationException) throw error
                val rootError = firestoreError ?: error
                Log.w(TAG, "Error observing devices", rootError)
                emit(UiState.Error(rootError.message ?: "Unable to sync devices"))
            }
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), UiState.Loading)

    val geofencesState: StateFlow<UiState<List<GeofenceZone>>> =
        repository.observeGeofences(currentUserId)
            .map<List<GeofenceZone>, UiState<List<GeofenceZone>>> { UiState.Success(it) }
            .catch { error ->
                val firestoreError = generateSequence(error) { it.cause }
                    .filterIsInstance<FirebaseFirestoreException>()
                    .firstOrNull()
                if (firestoreError == null && error is CancellationException) throw error
                val rootError = firestoreError ?: error
                Log.w(TAG, "Error observing geofences", rootError)
                emit(UiState.Error(rootError.message ?: "Unable to sync geofences"))
            }
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), UiState.Loading)

    val alertsState: StateFlow<UiState<List<SafetyAlert>>> =
        repository.observeAlerts(currentUserId)
            .map<List<SafetyAlert>, UiState<List<SafetyAlert>>> { UiState.Success(it) }
            .catch { error ->
                val firestoreError = generateSequence(error) { it.cause }
                    .filterIsInstance<FirebaseFirestoreException>()
                    .firstOrNull()
                if (firestoreError == null && error is CancellationException) throw error
                val rootError = firestoreError ?: error
                Log.w(TAG, "Error observing alerts", rootError)
                emit(UiState.Error(rootError.message ?: "Unable to sync alerts"))
            }
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), UiState.Loading)

    val settingsState: StateFlow<ControlSettings> =
        repository.observeSettings(currentUserId)
            .catch { error ->
                val firestoreError = generateSequence(error) { it.cause }
                    .filterIsInstance<FirebaseFirestoreException>()
                    .firstOrNull()
                if (firestoreError == null && error is CancellationException) throw error
                emit(ControlSettings(ownerId = currentUserId))
            }
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), ControlSettings(ownerId = currentUserId))

    init {
        viewModelScope.launch {
            repository.ensureUserProfile(currentUserId, userName, userEmail, userAvatarUrl)
                .onSuccess {
                    repository.seedInitialWorkspaceIfEmpty(currentUserId)
                }
                .onFailure { err ->
                    _statusBanner.value = "Cloud profile sync warning: ${err.localizedMessage ?: "Retry"}"
                }
        }
    }

    fun selectTab(tab: ControlTab) {
        _activeTab.value = tab
    }

    fun selectDevice(deviceId: String) {
        _selectedDeviceId.value = deviceId
    }

    fun clearStatusBanner() {
        _statusBanner.value = null
    }

    fun linkNewDevice(
        profileName: String,
        phone: String,
        deviceModel: String,
        accountEmail: String = "",
        dailyLimitMin: Int = 180,
        initialMode: ControlMode = ControlMode.NORMAL
    ) {
        val cleanName = profileName.trim()
        if (cleanName.isBlank()) {
            _statusBanner.value = "Enter a profile name first"
            return
        }
        val newId = "dev-${System.currentTimeMillis()}"
        val cleanEmail = accountEmail.trim().ifBlank { userEmail }.take(80)
        val safeLimit = dailyLimitMin.coerceIn(15, 720)
        val pairCode = Random.nextInt(100000, 999999).toString()
        val newDevice = ManagedDevice(
            id = newId,
            ownerId = currentUserId,
            profileName = cleanName.take(80),
            phone = phone.trim().ifBlank { "Not set" }.take(32),
            deviceModel = deviceModel.trim().ifBlank { "Android Device" }.take(80),
            groupId = "PAIR-$pairCode",
            groupName = cleanEmail,
            online = false,
            battery = 0,
            networkType = "Offline",
            activeApp = "Awaiting Pairing",
            screenLocked = initialMode == ControlMode.LOCKDOWN,
            activeMode = initialMode,
            dailyScreenTimeLimitMin = safeLimit,
            lat = 0.0,
            lng = 0.0,
            accuracy = 0,
            speedKmh = 0.0,
            locationLabel = "Pair with code $pairCode or tap Sync Real GPS",
            insideSafeZone = true,
            apps = emptyList(),
            contacts = emptyList(),
            callLogs = emptyList(),
            routeHistory = emptyList()
        )
        viewModelScope.launch {
            repository.addDevice(currentUserId, newDevice)
                .onSuccess {
                    _selectedDeviceId.value = newId
                    _statusBanner.value = "Profile '${newDevice.profileName}' created • 6-Digit Code: $pairCode"
                }
                .onFailure { e ->
                    _statusBanner.value = "Failed to add profile: ${e.localizedMessage ?: "Error"}"
                }
        }
    }

    fun deleteProfile(deviceId: String) {
        viewModelScope.launch {
            repository.deleteDevice(currentUserId, deviceId)
                .onSuccess {
                    if (_selectedDeviceId.value == deviceId) {
                        _selectedDeviceId.value = ""
                    }
                    _statusBanner.value = "Profile removed from cloud"
                }
                .onFailure { e ->
                    _statusBanner.value = "Could not remove profile: ${e.localizedMessage ?: "Error"}"
                }
        }
    }

    fun toggleScreenLock(device: ManagedDevice) {
        val nextLock = !device.screenLocked
        viewModelScope.launch {
            repository.sendRemoteCommand(currentUserId, device, screenLocked = nextLock)
                .onSuccess {
                    _statusBanner.value = if (nextLock) "${device.profileName} locked remotely" else "${device.profileName} unlocked"
                }
                .onFailure { _statusBanner.value = "Lock command failed: ${it.localizedMessage}" }
        }
    }

    fun toggleAlarm(device: ManagedDevice) {
        val nextAlarm = !device.alarmRinging
        viewModelScope.launch {
            repository.sendRemoteCommand(currentUserId, device, alarmRinging = nextAlarm)
                .onSuccess {
                    _statusBanner.value = if (nextAlarm) "Alarm & vibration triggered on ${device.profileName}" else "Remote alarm silenced"
                }
                .onFailure { _statusBanner.value = "Alarm command failed" }
        }
    }

    /**
     * Triggers a live remote locate/sync ping to the paired Child device over Cloud Firestore.
     * The paired Child device observes `ambientAudioActive == true`, refreshes real GPS + UsageStats,
     * and clears the flag automatically.
     */
    fun requestRemoteLocatePing(device: ManagedDevice) {
        viewModelScope.launch {
            repository.sendRemoteCommand(currentUserId, device, ambientAudioActive = true)
                .onSuccess {
                    _statusBanner.value = "Instant Locate & Sync ping sent to ${device.profileName}"
                }
                .onFailure { _statusBanner.value = "Locate ping failed: ${it.localizedMessage}" }
        }
    }

    fun clearRemoteLocatePing(device: ManagedDevice) {
        if (!device.ambientAudioActive) return
        viewModelScope.launch {
            repository.sendRemoteCommand(currentUserId, device, ambientAudioActive = false)
        }
    }

    fun applyControlMode(device: ManagedDevice, mode: ControlMode) {
        val lock = mode == ControlMode.LOCKDOWN
        val updatedApps = when (mode) {
            ControlMode.LOCKDOWN -> device.apps.map { it.copy(blocked = true) }
            ControlMode.RESTRICTED -> device.apps.map {
                if (it.category in listOf("Gaming", "Social", "Video")) it.copy(blocked = true) else it
            }
            ControlMode.NORMAL -> device.apps.map { it.copy(blocked = false) }
        }
        viewModelScope.launch {
            repository.sendRemoteCommand(
                uid = currentUserId,
                device = device,
                screenLocked = lock,
                activeMode = mode,
                apps = updatedApps
            ).onSuccess {
                _statusBanner.value = "Mode switched to ${mode.label} on ${device.profileName}"
            }.onFailure {
                _statusBanner.value = "Failed to update mode: ${it.localizedMessage}"
            }
        }
    }

    /**
     * Scans REAL installed launchable apps & today's screen-time minutes using Android UsageStatsManager
     * + PackageManager and syncs the authentic list to Cloud Firestore.
     */
    fun syncRealAppUsage(
        context: Context,
        device: ManagedDevice,
        showToast: Boolean = true
    ) {
        viewModelScope.launch {
            val scan = RealAppUsageScanner.scanDeviceAppsAndUsage(context, device.apps)
            if (scan.apps.isEmpty()) {
                if (showToast) {
                    _statusBanner.value = "No launchable apps returned by Android PackageManager"
                }
                return@launch
            }
            repository.updateAppsAndPolicy(
                uid = currentUserId,
                device = device,
                apps = scan.apps
            ).onSuccess {
                // Also record real foreground app + battery/network status if GPS exists
                if (showToast) {
                    val usageNote = if (scan.usageAccessGranted) {
                        "${scan.apps.size} real apps synced • ${scan.totalMinutesToday}m today"
                    } else {
                        "${scan.apps.size} installed apps synced • Grant Usage Access for live minutes"
                    }
                    _statusBanner.value = usageNote
                }
                // Log real APP_BLOCK violation alert if a blocked/over-limit app is active in foreground
                val violation = scan.blockedViolationApp
                if (violation != null) {
                    val violationKey = "${device.id}_${violation.packageName}_${System.currentTimeMillis() / 120_000L}"
                    if (violationKey != lastViolationAlertKey) {
                        lastViolationAlertKey = violationKey
                        repository.createAlert(
                            currentUserId,
                            SafetyAlert(
                                id = "app-${System.currentTimeMillis()}",
                                ownerId = currentUserId,
                                deviceId = device.id,
                                profileName = device.profileName,
                                appName = violation.appName,
                                sender = violation.packageName,
                                snippet = if (violation.blocked) {
                                    "Restricted app '${violation.appName}' was opened in foreground."
                                } else {
                                    "Daily cap reached on '${violation.appName}' (${violation.minutesUsedToday}m / ${violation.dailyLimitMinutes}m)."
                                },
                                category = "APP_BLOCK",
                                severity = "HIGH",
                                acknowledged = false
                            )
                        )
                    }
                }
                if (device.restrictions.autoAlertNewApps && scan.newlyInstalledApps.isNotEmpty()) {
                    val newest = scan.newlyInstalledApps.first()
                    val newKey = "${device.id}:${newest.packageName}"
                    if (newKey != lastNewAppAlertKey) {
                        lastNewAppAlertKey = newKey
                        repository.createAlert(
                            currentUserId,
                            SafetyAlert(
                                id = "newapp-${System.currentTimeMillis()}",
                                ownerId = currentUserId,
                                deviceId = device.id,
                                profileName = device.profileName,
                                appName = newest.appName,
                                sender = "New App Installed",
                                snippet = "Newly installed ${newest.category} app detected: '${newest.appName}' (${newest.installedAgoLabel}).",
                                category = "APP_BLOCK",
                                severity = "MEDIUM",
                                acknowledged = false
                            )
                        )
                    }
                }
            }.onFailure { err ->
                if (showToast) {
                    _statusBanner.value = "App usage sync failed: ${err.localizedMessage ?: "Retry"}"
                }
            }
        }
    }

    fun toggleAppBlocked(device: ManagedDevice, appId: String) {
        val updated = device.apps.map { app ->
            if (app.id == appId) app.copy(blocked = !app.blocked) else app
        }
        viewModelScope.launch {
            repository.updateAppsAndPolicy(currentUserId, device, apps = updated)
                .onSuccess {
                    val target = updated.firstOrNull { it.id == appId }
                    if (target != null) {
                        _statusBanner.value = "${target.appName} ${if (target.blocked) "blocked" else "allowed"}"
                    }
                }
                .onFailure { _statusBanner.value = "Failed to update app rule" }
        }
    }

    fun updateAppDailyLimit(device: ManagedDevice, appId: String, deltaMinutes: Int) {
        val updated = device.apps.map { app ->
            if (app.id == appId) {
                app.copy(dailyLimitMinutes = (app.dailyLimitMinutes + deltaMinutes).coerceIn(15, 360))
            } else app
        }
        viewModelScope.launch {
            repository.updateAppsAndPolicy(currentUserId, device, apps = updated)
        }
    }

    fun addMonitoredApp(device: ManagedDevice, appName: String, category: String, dailyLimit: Int) {
        val clean = appName.trim()
        if (clean.isBlank()) return
        val entry = AppUsageEntry(
            id = "app-${System.currentTimeMillis()}",
            packageName = "policy.${clean.lowercase().replace(Regex("[^a-z0-9]"), "")}",
            appName = clean.take(40),
            category = category.ifBlank { "App" },
            minutesUsedToday = 0,
            dailyLimitMinutes = dailyLimit.coerceIn(15, 360),
            blocked = false,
            runningNow = false,
            lastActiveLabel = "Manual rule"
        )
        viewModelScope.launch {
            repository.updateAppsAndPolicy(currentUserId, device, apps = device.apps + entry)
                .onSuccess { _statusBanner.value = "${entry.appName} rule saved to cloud" }
                .onFailure { _statusBanner.value = "Could not add app rule" }
        }
    }

    fun updateDailyLimit(device: ManagedDevice, minutes: Int) {
        val safeMin = minutes.coerceIn(15, 720)
        viewModelScope.launch {
            repository.updateAppsAndPolicy(currentUserId, device, dailyScreenTimeLimitMin = safeMin)
        }
    }

    /**
     * Grants bonus daily screen-time minutes (+15m / +30m) and syncs immediately to Cloud Firestore.
     */
    fun grantBonusScreenTime(device: ManagedDevice, extraMinutes: Int) {
        val nextLimit = (device.dailyScreenTimeLimitMin + extraMinutes).coerceIn(15, 720)
        viewModelScope.launch {
            repository.updateAppsAndPolicy(currentUserId, device, dailyScreenTimeLimitMin = nextLimit)
                .onSuccess {
                    _statusBanner.value = "Granted +${extraMinutes}m bonus time (${nextLimit}m daily cap)"
                }
                .onFailure {
                    _statusBanner.value = "Failed to update bonus time"
                }
        }
    }

    /**
     * Batch-blocks or unblocks all synced apps belonging to a specific category (e.g. Gaming, Social, Video, or ALL).
     */
    fun setCategoryAppsBlocked(device: ManagedDevice, category: String, blocked: Boolean) {
        if (device.apps.isEmpty()) {
            _statusBanner.value = "Scan real apps first to apply category rules"
            return
        }
        val updated = device.apps.map { app ->
            if (category.equals("ALL", ignoreCase = true) || app.category.equals(category, ignoreCase = true)) {
                app.copy(blocked = blocked)
            } else app
        }
        viewModelScope.launch {
            repository.updateAppsAndPolicy(currentUserId, device, apps = updated)
                .onSuccess {
                    val action = if (blocked) "Blocked" else "Allowed"
                    val label = if (category.equals("ALL", ignoreCase = true)) "all apps" else "all $category apps"
                    _statusBanner.value = "$action $label on ${device.profileName}"
                }
                .onFailure {
                    _statusBanner.value = "Failed to update category rules"
                }
        }
    }

    fun updateRestrictions(device: ManagedDevice, restrictions: DeviceRestrictions) {
        viewModelScope.launch {
            repository.updateAppsAndPolicy(currentUserId, device, restrictions = restrictions)
                .onSuccess { _statusBanner.value = "Schedule & device shield controls synced to cloud" }
        }
    }

    fun updateWebFilter(device: ManagedDevice, webFilter: WebFilterPolicy) {
        viewModelScope.launch {
            repository.updateAppsAndPolicy(currentUserId, device, webFilter = webFilter)
                .onSuccess {
                    _statusBanner.value = if (webFilter.internetPaused) {
                        "Web access PAUSED on ${device.profileName}"
                    } else {
                        "Web & category filter synced to cloud"
                    }
                }
        }
    }

    fun addBlockedDomain(device: ManagedDevice, rawDomain: String) {
        val normalized = rawDomain.trim()
            .lowercase(Locale.ROOT)
            .removePrefix("https://")
            .removePrefix("http://")
            .removePrefix("www.")
            .substringBefore("/")
            .trim()
            .take(64)
        if (normalized.isBlank() || !normalized.contains('.')) {
            _statusBanner.value = "Enter a valid domain (e.g. tiktok.com)"
            return
        }
        val current = device.webFilter.blockedDomains
        if (current.any { it.equals(normalized, ignoreCase = true) }) {
            _statusBanner.value = "$normalized is already blocked"
            return
        }
        val updated = device.webFilter.copy(blockedDomains = (current + normalized).take(30))
        updateWebFilter(device, updated)
    }

    fun removeBlockedDomain(device: ManagedDevice, domain: String) {
        val updated = device.webFilter.copy(
            blockedDomains = device.webFilter.blockedDomains.filterNot { it == domain }
        )
        updateWebFilter(device, updated)
    }

    fun updateContactTrust(device: ManagedDevice, contactId: String, status: ContactTrustStatus) {
        val updated = device.contacts.map { ct ->
            if (ct.id == contactId) ct.copy(trustStatus = status) else ct
        }
        viewModelScope.launch {
            repository.updateContactsAndCalls(currentUserId, device, updated)
                .onSuccess { _statusBanner.value = "Contact marked as ${status.label}" }
                .onFailure { _statusBanner.value = "Failed to update contact status" }
        }
    }

    fun addContact(device: ManagedDevice, name: String, phone: String, status: ContactTrustStatus, note: String) {
        if (name.isBlank() || phone.isBlank()) {
            _statusBanner.value = "Enter both contact name and phone number"
            return
        }
        val entry = ContactEntry(
            id = "ct-${System.currentTimeMillis()}",
            name = name.trim().take(60),
            phone = phone.trim().take(28),
            trustStatus = status,
            category = if (status == ContactTrustStatus.BLOCKED) "Blocked" else "Saved",
            callCount = 0,
            lastContactedLabel = "Added today",
            riskNote = note.trim().take(120)
        )
        viewModelScope.launch {
            repository.updateContactsAndCalls(currentUserId, device, (listOf(entry) + device.contacts).take(100))
                .onSuccess { _statusBanner.value = "Contact ${entry.name} saved to cloud" }
                .onFailure { _statusBanner.value = "Failed to save contact" }
        }
    }

    /**
     * Imports a real contact picked via Android's zero-permission Phone Picker into Cloud Firestore.
     */
    fun importPickedPhoneContact(context: Context, device: ManagedDevice, uri: Uri) {
        val picked = RealDeviceTelemetry.readPickedPhoneContact(context, uri)
        if (picked == null) {
            _statusBanner.value = "Could not read phone number from selected contact"
            return
        }
        val exists = device.contacts.any { it.phone.replace(" ", "") == picked.phone.replace(" ", "") }
        if (exists) {
            _statusBanner.value = "${picked.name} is already in your monitored contacts"
            return
        }
        addContact(
            device = device,
            name = picked.name,
            phone = picked.phone,
            status = ContactTrustStatus.TRUSTED,
            note = "Imported from Android Phonebook"
        )
    }

    /**
     * Reads up to 100 real Android Phonebook contacts once READ_CONTACTS is manually granted,
     * preserves existing Trust/Watch/Block statuses, and syncs directly to Cloud Firestore.
     */
    fun syncAllDeviceContacts(context: Context, device: ManagedDevice) {
        if (!RealDeviceTelemetry.hasContactsPermission(context)) {
            _statusBanner.value = "Grant Contacts permission first to sync phonebook"
            return
        }
        _statusBanner.value = "Syncing real phone contacts to cloud..."
        viewModelScope.launch {
            val phoneContacts = withContext(Dispatchers.IO) {
                RealDeviceTelemetry.readDevicePhoneContacts(context, maxCount = 100)
            }
            if (phoneContacts.isEmpty()) {
                _statusBanner.value = "No phone numbers found in Android Contacts"
                return@launch
            }
            val existingByNorm = device.contacts.associateBy {
                it.phone.filter { ch -> ch.isDigit() || ch == '+' }
            }
            val merged = mutableListOf<ContactEntry>()
            val seen = HashSet<String>()
            val nowMs = System.currentTimeMillis()
            var addedCount = 0

            device.contacts.forEach { existing ->
                val norm = existing.phone.filter { ch -> ch.isDigit() || ch == '+' }
                if (seen.add(norm) && merged.size < 100) {
                    merged.add(existing)
                }
            }
            phoneContacts.forEachIndexed { idx, pc ->
                val norm = pc.phone.filter { ch -> ch.isDigit() || ch == '+' }
                if (!existingByNorm.containsKey(norm) && seen.add(norm) && merged.size < 100) {
                    addedCount++
                    merged.add(
                        ContactEntry(
                            id = "ct-$nowMs-$idx",
                            name = pc.name.take(60),
                            phone = pc.phone.take(28),
                            trustStatus = ContactTrustStatus.TRUSTED,
                            category = "Phonebook",
                            callCount = 0,
                            lastContactedLabel = "Synced today",
                            riskNote = "Synced from Phonebook"
                        )
                    )
                }
            }
            val capped = merged.take(100)
            repository.updateContactsAndCalls(currentUserId, device, capped)
                .onSuccess {
                    _statusBanner.value = if (addedCount > 0) {
                        "Synced $addedCount new phone contacts (${capped.size} total in cloud)"
                    } else {
                        "All ${capped.size} phonebook contacts already synced"
                    }
                }
                .onFailure { err ->
                    _statusBanner.value = "Contacts cloud sync failed: ${err.localizedMessage ?: "Retry"}"
                }
        }
    }

    /**
     * Launches native Android Dialer and records a genuine call log entry in Cloud Firestore.
     */
    fun dialAndRecordCall(context: Context, device: ManagedDevice, displayName: String, phone: String) {
        val launched = RealDeviceTelemetry.dialPhoneNumber(context, phone)
        if (!launched) {
            _statusBanner.value = "Valid phone number required to place call"
            return
        }
        val timeFmt = SimpleDateFormat("hh:mm a", Locale.getDefault())
        val isSaved = device.contacts.any { it.phone.replace(" ", "") == phone.replace(" ", "") }
        val logEntry = CallLogEntry(
            id = "call-${System.currentTimeMillis()}",
            phone = phone.trim().take(28),
            displayName = displayName.trim().ifBlank { phone }.take(60),
            direction = "OUTGOING",
            durationSec = 0,
            timestampLabel = timeFmt.format(Date()),
            unsaved = !isSaved,
            locationLabel = device.locationLabel.take(80)
        )
        val updatedContacts = device.contacts.map { ct ->
            if (ct.phone.replace(" ", "") == phone.replace(" ", "")) {
                ct.copy(callCount = ct.callCount + 1, lastContactedLabel = logEntry.timestampLabel)
            } else ct
        }
        viewModelScope.launch {
            repository.updateContactsAndCalls(
                uid = currentUserId,
                device = device,
                contacts = updatedContacts,
                callLogs = (listOf(logEntry) + device.callLogs).take(100)
            )
        }
    }

    /**
     * Pushes a REAL Android GPS fix + real battery/charging/network telemetry + real low-battery alert
     * directly to Cloud Firestore.
     */
    fun syncRealHardwareFix(
        context: Context,
        device: ManagedDevice,
        fix: RealGpsFix,
        geofences: List<GeofenceZone>,
        activeAppLabel: String = "Control+ Live Sync",
        showToast: Boolean = false
    ) {
        viewModelScope.launch {
            val hw = RealDeviceTelemetry.readHardwareStatus(context)
            val address = RealDeviceTelemetry.reverseGeocodeLabel(context, fix.lat, fix.lng)
            repository.syncRealDeviceTelemetry(
                uid = currentUserId,
                device = device,
                lat = fix.lat,
                lng = fix.lng,
                accuracyMeters = fix.accuracyMeters,
                speedKmh = fix.speedKmh,
                locationLabel = address,
                batteryPercent = hw.batteryPercent,
                charging = hw.isCharging,
                networkType = hw.networkType,
                activeApp = activeAppLabel,
                geofences = geofences
            ).onSuccess {
                if (showToast) {
                    _statusBanner.value = "Live GPS synced: $address (±${fix.accuracyMeters}m)"
                }
                // Automatic Real Low-Battery Warning Alert using configurable threshold (max once every 15 mins)
                val now = System.currentTimeMillis()
                val batThreshold = device.restrictions.lowBatteryAlertThreshold.coerceIn(10, 40)
                if (hw.batteryPercent in 1..batThreshold && !hw.isCharging && (now - lastLowBatteryAlertMs) > 900_000L) {
                    lastLowBatteryAlertMs = now
                    repository.createAlert(
                        currentUserId,
                        SafetyAlert(
                            id = "bat-$now",
                            ownerId = currentUserId,
                            deviceId = device.id,
                            profileName = device.profileName,
                            appName = "Battery Guard",
                            sender = address,
                            snippet = "Low battery warning (${hw.batteryPercent}% <= $batThreshold% threshold) at $address.",
                            category = "BATTERY",
                            severity = if (hw.batteryPercent <= 15) "CRITICAL" else "HIGH",
                            acknowledged = false
                        )
                    )
                }
                // Automatic Real GPS Overspeed Alert (max once every 10 mins)
                val speedCap = device.restrictions.speedLimitAlertKmh.coerceIn(20, 180)
                if (fix.speedKmh > speedCap && (now - lastOverspeedAlertMs) > 600_000L) {
                    lastOverspeedAlertMs = now
                    repository.createAlert(
                        currentUserId,
                        SafetyAlert(
                            id = "spd-$now",
                            ownerId = currentUserId,
                            deviceId = device.id,
                            profileName = device.profileName,
                            appName = "Speed Guard",
                            sender = address,
                            snippet = "High speed detected: ${String.format(Locale.US, "%.1f", fix.speedKmh)} km/h (limit $speedCap km/h) near $address.",
                            category = "GEOFENCE",
                            severity = "HIGH",
                            acknowledged = false
                        )
                    )
                }
            }.onFailure { err ->
                if (showToast) {
                    _statusBanner.value = "GPS cloud sync failed: ${err.localizedMessage ?: "Retry"}"
                }
            }
        }
    }

    fun syncSingleRealGpsNow(
        context: Context,
        device: ManagedDevice,
        geofences: List<GeofenceZone>
    ) {
        if (!RealDeviceTelemetry.hasLocationPermission(context)) {
            _statusBanner.value = "Grant Location permission first to read real GPS"
            return
        }
        _statusBanner.value = "Acquiring live satellite GPS fix..."
        viewModelScope.launch {
            val fix = RealDeviceTelemetry.requestSingleRealFix(context)
            if (fix == null) {
                _statusBanner.value = "Turn ON phone GPS/Location in Quick Settings, then tap Sync Real GPS"
                return@launch
            }
            syncRealHardwareFix(
                context = context,
                device = device,
                fix = fix,
                geofences = geofences,
                activeAppLabel = "Control+ GPS",
                showToast = true
            )
        }
    }

    /**
     * Child Mode One-Tap Emergency SOS Panic Alert — captures freshest real GPS + pushes CRITICAL SOS.
     */
    fun sendChildSosAlert(
        context: Context,
        device: ManagedDevice,
        reason: String,
        geofences: List<GeofenceZone>
    ) {
        viewModelScope.launch {
            val fix = RealDeviceTelemetry.requestSingleRealFix(context, timeoutMs = 4_000L)
            val address = if (fix != null) {
                syncRealHardwareFix(
                    context = context,
                    device = device,
                    fix = fix,
                    geofences = geofences,
                    activeAppLabel = "EMERGENCY SOS",
                    showToast = false
                )
                RealDeviceTelemetry.reverseGeocodeLabel(context, fix.lat, fix.lng)
            } else {
                device.locationLabel
            }
            val cleanReason = reason.trim().ifBlank { "Emergency SOS triggered — call immediately" }
            repository.createAlert(
                currentUserId,
                SafetyAlert(
                    id = "sos-${System.currentTimeMillis()}",
                    ownerId = currentUserId,
                    deviceId = device.id,
                    profileName = device.profileName,
                    appName = "SOS Shield",
                    sender = address,
                    snippet = "$cleanReason • Location: $address",
                    category = "SOS",
                    severity = "CRITICAL",
                    acknowledged = false
                )
            ).onSuccess {
                _statusBanner.value = "Emergency SOS sent to Admin with live GPS"
            }
        }
    }

    /**
     * Device Sync Mode "I'm Safe Here" Verified Check-In with real hardware GPS fix.
     */
    fun sendChildSafeCheckIn(
        context: Context,
        device: ManagedDevice,
        geofences: List<GeofenceZone>
    ) {
        viewModelScope.launch {
            val fix = RealDeviceTelemetry.requestSingleRealFix(context, timeoutMs = 5_000L)
            val address = if (fix != null) {
                syncRealHardwareFix(
                    context = context,
                    device = device,
                    fix = fix,
                    geofences = geofences,
                    activeAppLabel = "Safe Check-In",
                    showToast = false
                )
                RealDeviceTelemetry.reverseGeocodeLabel(context, fix.lat, fix.lng)
            } else {
                device.locationLabel
            }
            repository.createAlert(
                currentUserId,
                SafetyAlert(
                    id = "chk-${System.currentTimeMillis()}",
                    ownerId = currentUserId,
                    deviceId = device.id,
                    profileName = device.profileName,
                    appName = "Safe Check-In",
                    sender = address,
                    snippet = "${device.profileName} checked in safely at $address.",
                    category = "COMMAND",
                    severity = "INFO",
                    acknowledged = false
                )
            ).onSuccess {
                _statusBanner.value = "Safe Check-In sent to Admin ($address)"
            }
        }
    }

    /**
     * Sends an instant live check-in note / on-screen banner to the paired device via Cloud Firestore.
     */
    fun sendAdminDirectMessage(device: ManagedDevice, rawMessage: String) {
        val clean = rawMessage.trim().take(240)
        if (clean.isBlank()) {
            _statusBanner.value = "Enter a message to send to ${device.profileName}"
            return
        }
        val alert = SafetyAlert(
            id = "msg-${System.currentTimeMillis()}",
            ownerId = currentUserId,
            deviceId = device.id,
            profileName = device.profileName,
            appName = "Admin Note",
            sender = userName.ifBlank { "Admin Console" }.take(60),
            snippet = clean,
            category = "COMMAND",
            severity = "HIGH",
            acknowledged = false
        )
        viewModelScope.launch {
            repository.createAlert(currentUserId, alert)
                .onSuccess { _statusBanner.value = "Instant banner sent to ${device.profileName}" }
                .onFailure { _statusBanner.value = "Could not send message" }
        }
    }

    fun scanAndLogKeywordAlert(device: ManagedDevice, messageText: String) {
        val matches = RealAppUsageScanner.scanTextForWatchKeywords(messageText, settingsState.value.customKeywords)
        if (matches.isEmpty()) {
            _statusBanner.value = "Text passed — zero watch keywords matched"
            return
        }
        viewModelScope.launch {
            repository.createAlert(
                currentUserId,
                SafetyAlert(
                    id = "kw-${System.currentTimeMillis()}",
                    ownerId = currentUserId,
                    deviceId = device.id,
                    profileName = device.profileName,
                    appName = "Keyword Guard",
                    sender = "Matched: ${matches.joinToString(", ")}",
                    snippet = "Flagged content matching [${matches.joinToString(", ")}]: ${messageText.take(180)}",
                    category = "KEYWORD",
                    severity = "HIGH",
                    acknowledged = false
                )
            ).onSuccess {
                _statusBanner.value = "Keyword alert logged for: ${matches.joinToString(", ")}"
            }
        }
    }

    fun addGeofence(name: String, lat: Double, lng: Double, radiusMeters: Int, type: String) {
        if (name.isBlank()) {
            _statusBanner.value = "Enter a zone name"
            return
        }
        val zone = GeofenceZone(
            id = "zone-${System.currentTimeMillis()}",
            ownerId = currentUserId,
            name = name.trim().take(100),
            lat = lat,
            lng = lng,
            radiusMeters = radiusMeters.coerceIn(25, 50000),
            type = type,
            active = true
        )
        viewModelScope.launch {
            repository.addGeofence(currentUserId, zone)
                .onSuccess { _statusBanner.value = "Geo zone '${zone.name}' synced to cloud" }
                .onFailure { _statusBanner.value = "Failed to save zone" }
        }
    }

    fun toggleGeofence(zone: GeofenceZone) {
        viewModelScope.launch {
            repository.toggleGeofence(currentUserId, zone)
        }
    }

    fun deleteGeofence(zoneId: String) {
        viewModelScope.launch {
            repository.deleteGeofence(currentUserId, zoneId)
                .onSuccess { _statusBanner.value = "Geo zone removed" }
        }
    }

    fun acknowledgeAlert(alertId: String) {
        viewModelScope.launch {
            repository.acknowledgeAlert(currentUserId, alertId)
        }
    }

    fun acknowledgeAllAlerts(alerts: List<SafetyAlert>) {
        val unread = alerts.filter { !it.acknowledged }
        if (unread.isEmpty()) {
            _statusBanner.value = "All alerts are already acknowledged"
            return
        }
        viewModelScope.launch {
            unread.forEach { alert ->
                repository.acknowledgeAlert(currentUserId, alert.id)
            }
            _statusBanner.value = "Marked ${unread.size} alerts as acknowledged"
        }
    }

    /**
     * One-Tap Smart Supervision Presets (Qustodio / Bark / Family Link style).
     * Atomically updates mode, screen lock, schedules, web filters, and app category locks in Firestore.
     */
    fun applySafetyPreset(device: ManagedDevice, presetKey: String) {
        val nextMode: ControlMode
        val nextLocked: Boolean
        val nextRestrictions: DeviceRestrictions
        val nextWeb: WebFilterPolicy
        val nextApps: List<AppUsageEntry>
        val label: String

        when (presetKey.uppercase(Locale.ROOT)) {
            "STUDY" -> {
                label = "Study Focus"
                nextMode = ControlMode.RESTRICTED
                nextLocked = false
                nextRestrictions = device.restrictions.copy(focusScheduleEnabled = true)
                nextWeb = device.webFilter.copy(
                    internetPaused = false,
                    safeSearchEnabled = true,
                    youtubeRestricted = true,
                    blockSocialMedia = true,
                    blockGamingSites = true
                )
                nextApps = device.apps.map { app ->
                    if (app.category.equals("Gaming", ignoreCase = true) || app.category.equals("Social", ignoreCase = true)) {
                        app.copy(blocked = true)
                    } else app
                }
            }
            "BEDTIME" -> {
                label = "Bedtime Shield"
                nextMode = ControlMode.LOCKDOWN
                nextLocked = true
                nextRestrictions = device.restrictions.copy(bedtimeEnabled = true)
                nextWeb = device.webFilter.copy(internetPaused = true, safeSearchEnabled = true)
                nextApps = device.apps
            }
            "TRAVEL" -> {
                label = "Safe Travel"
                nextMode = ControlMode.NORMAL
                nextLocked = false
                nextRestrictions = device.restrictions.copy(
                    speedLimitAlertKmh = 60,
                    arrivalAlertsEnabled = true,
                    crashDetectionEnabled = true
                )
                nextWeb = device.webFilter.copy(internetPaused = false, safeSearchEnabled = true)
                nextApps = device.apps
            }
            else -> {
                label = "Open Balanced"
                nextMode = ControlMode.NORMAL
                nextLocked = false
                nextRestrictions = device.restrictions.copy(bedtimeEnabled = false, focusScheduleEnabled = false)
                nextWeb = device.webFilter.copy(
                    internetPaused = false,
                    blockSocialMedia = false,
                    blockGamingSites = false,
                    blockVideoStreams = false
                )
                nextApps = device.apps.map { it.copy(blocked = false) }
            }
        }

        viewModelScope.launch {
            repository.applySafetyPreset(
                uid = currentUserId,
                device = device,
                activeMode = nextMode,
                screenLocked = nextLocked,
                restrictions = nextRestrictions,
                webFilter = nextWeb,
                apps = nextApps
            ).onSuccess {
                _statusBanner.value = "Preset '$label' applied to ${device.profileName}"
            }.onFailure {
                _statusBanner.value = "Failed to apply $label preset"
            }
        }
    }

    fun pingAllFleetDevices(devices: List<ManagedDevice>) {
        if (devices.isEmpty()) return
        viewModelScope.launch {
            devices.forEach { dev ->
                repository.sendRemoteCommand(currentUserId, dev, ambientAudioActive = true)
            }
            _statusBanner.value = "Locate ping sent to all ${devices.size} linked devices"
        }
    }

    fun triggerPriorityAlert(device: ManagedDevice, note: String) {
        val alert = SafetyAlert(
            id = "sos-${System.currentTimeMillis()}",
            ownerId = currentUserId,
            deviceId = device.id,
            profileName = device.profileName,
            appName = "Control+",
            sender = device.locationLabel,
            snippet = note.ifBlank { "Priority alert sent from Admin Console" },
            category = "SOS",
            severity = "CRITICAL",
            acknowledged = false
        )
        viewModelScope.launch {
            repository.createAlert(currentUserId, alert)
                .onSuccess { _statusBanner.value = "Priority alert logged to cloud" }
        }
    }

    fun updateQuadSlots(slots: List<String>) {
        val current = settingsState.value
        viewModelScope.launch {
            repository.updateSettings(currentUserId, current.customKeywords, slots.take(4))
        }
    }

    fun addWatchKeyword(keyword: String) {
        val clean = keyword.trim()
        if (clean.isBlank()) return
        val current = settingsState.value
        if (current.customKeywords.any { it.equals(clean, ignoreCase = true) }) return
        viewModelScope.launch {
            repository.updateSettings(currentUserId, current.customKeywords + clean, current.quadSlots)
                .onSuccess { _statusBanner.value = "Added watch keyword '$clean'" }
        }
    }

    fun removeWatchKeyword(keyword: String) {
        val current = settingsState.value
        viewModelScope.launch {
            repository.updateSettings(
                currentUserId,
                current.customKeywords.filterNot { it == keyword },
                current.quadSlots
            )
        }
    }

    fun exportContactsCsv(context: Context, uri: Uri, device: ManagedDevice) {
        AuditExportManager.writeContactsCsvToUri(context, uri, device)
            .onSuccess { count ->
                _statusBanner.value = "Downloaded .CSV with $count contacts for ${device.profileName}"
            }
            .onFailure { err ->
                _statusBanner.value = "CSV export failed: ${err.localizedMessage ?: "Error"}"
            }
    }

    fun exportFullAuditCsv(context: Context, uri: Uri, device: ManagedDevice) {
        AuditExportManager.writeFullAuditCsvToUri(context, uri, device)
            .onSuccess { count ->
                _statusBanner.value = "Downloaded Calls & Apps .CSV ($count records)"
            }
            .onFailure { err ->
                _statusBanner.value = "Audit CSV export failed: ${err.localizedMessage ?: "Error"}"
            }
    }

    fun exportWhatsAppSqliteDb(context: Context, uri: Uri, device: ManagedDevice, alerts: List<SafetyAlert>) {
        AuditExportManager.writeWhatsAppAuditSqliteDbToUri(context, uri, device, alerts)
            .onSuccess { bytes ->
                val kb = (bytes / 1024L).coerceAtLeast(1L)
                _statusBanner.value = "Downloaded real SQLite .db ($kb KB) for ${device.profileName}"
            }
            .onFailure { err ->
                _statusBanner.value = "SQLite .db export failed: ${err.localizedMessage ?: "Error"}"
            }
    }

    private companion object {
        const val TAG = "ControlPlusVM"
    }
}
