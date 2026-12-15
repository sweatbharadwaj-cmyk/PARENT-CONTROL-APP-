package com.aistudio.safenest.ui

import android.content.Context
import android.net.Uri
import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.aistudio.safenest.data.export.AuditExportManager
import com.aistudio.safenest.data.model.AppUsageEntry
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
import com.aistudio.safenest.data.telemetry.RealDeviceTelemetry
import com.aistudio.safenest.data.telemetry.RealGpsFix
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import kotlin.random.Random

enum class ControlTab(val label: String) {
    HOME("Home"),
    CONTACTS("Contacts"),
    MOVEMENT("Movement"),
    MIRROR("Mirror"),
    APPS("Apps")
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
        val cleanEmail = accountEmail.trim().ifBlank { "${cleanName.lowercase().replace(Regex("[^a-z0-9]"), "")}@gmail.com" }.take(80)
        val safeLimit = dailyLimitMin.coerceIn(15, 720)
        val pairCode = Random.nextInt(100000, 999999).toString()
        val newDevice = ManagedDevice(
            id = newId,
            ownerId = currentUserId,
            profileName = cleanName.take(80),
            phone = phone.trim().ifBlank { "Not set" }.take(32),
            deviceModel = deviceModel.trim().ifBlank { "Android 5G" }.take(80),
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
                    _statusBanner.value = "Profile '${newDevice.profileName}' synced to cloud • Pair Code: $pairCode"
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
                    _statusBanner.value = if (nextAlarm) "High-volume alarm triggered on ${device.profileName}" else "Alarm silenced"
                }
                .onFailure { _statusBanner.value = "Alarm command failed" }
        }
    }

    fun applyControlMode(device: ManagedDevice, mode: ControlMode) {
        val lock = mode == ControlMode.LOCKDOWN
        val updatedApps = when (mode) {
            ControlMode.LOCKDOWN -> device.apps.map { it.copy(blocked = true) }
            ControlMode.RESTRICTED -> device.apps.map {
                if (it.category in listOf("Gaming", "Social")) it.copy(blocked = true) else it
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
                _statusBanner.value = "Mode set to ${mode.label} on ${device.profileName}"
            }.onFailure {
                _statusBanner.value = "Failed to update mode: ${it.localizedMessage}"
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

    fun addMonitoredApp(device: ManagedDevice, appName: String, category: String, dailyLimit: Int) {
        val clean = appName.trim()
        if (clean.isBlank()) return
        val entry = AppUsageEntry(
            id = "app-${System.currentTimeMillis()}",
            packageName = "com.app.${clean.lowercase().replace(Regex("[^a-z0-9]"), "")}",
            appName = clean.take(40),
            category = category.ifBlank { "App" },
            minutesUsedToday = 0,
            dailyLimitMinutes = dailyLimit.coerceIn(15, 360),
            blocked = false,
            runningNow = false,
            lastActiveLabel = "Added now"
        )
        viewModelScope.launch {
            repository.updateAppsAndPolicy(currentUserId, device, apps = device.apps + entry)
                .onSuccess { _statusBanner.value = "${entry.appName} synced to cloud app list" }
                .onFailure { _statusBanner.value = "Could not add app" }
        }
    }

    fun updateDailyLimit(device: ManagedDevice, minutes: Int) {
        val safeMin = minutes.coerceIn(15, 720)
        viewModelScope.launch {
            repository.updateAppsAndPolicy(currentUserId, device, dailyScreenTimeLimitMin = safeMin)
        }
    }

    fun updateRestrictions(device: ManagedDevice, restrictions: DeviceRestrictions) {
        viewModelScope.launch {
            repository.updateAppsAndPolicy(currentUserId, device, restrictions = restrictions)
                .onSuccess { _statusBanner.value = "Device shield controls synced to cloud" }
        }
    }

    fun updateWebFilter(device: ManagedDevice, webFilter: WebFilterPolicy) {
        viewModelScope.launch {
            repository.updateAppsAndPolicy(currentUserId, device, webFilter = webFilter)
                .onSuccess { _statusBanner.value = "Web DNS filter synced to cloud" }
        }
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
            category = if (status == ContactTrustStatus.BLOCKED) "Blocked" else "Manual",
            callCount = 1,
            lastContactedLabel = "Just now",
            riskNote = note.trim().take(120)
        )
        viewModelScope.launch {
            repository.updateContactsAndCalls(currentUserId, device, listOf(entry) + device.contacts)
                .onSuccess { _statusBanner.value = "Contact ${entry.name} saved to cloud" }
                .onFailure { _statusBanner.value = "Failed to save contact" }
        }
    }

    /**
     * Pushes a REAL Android GPS fix + real battery/charging/network telemetry directly to Cloud Firestore.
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
                    _statusBanner.value = "Live GPS synced to cloud: $address (±${fix.accuracyMeters}m)"
                }
            }.onFailure { err ->
                if (showToast) {
                    _statusBanner.value = "GPS cloud sync failed: ${err.localizedMessage ?: "Retry"}"
                }
            }
        }
    }

    /**
     * Actively wakes up the Android GPS chip and captures a brand-new real location fix right now.
     */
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

    fun triggerPriorityAlert(device: ManagedDevice, note: String) {
        val alert = SafetyAlert(
            id = "sos-${System.currentTimeMillis()}",
            ownerId = currentUserId,
            deviceId = device.id,
            profileName = device.profileName,
            appName = "Control+",
            sender = device.locationLabel,
            snippet = note.ifBlank { "Priority SOS ping sent from ${device.profileName}" },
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
