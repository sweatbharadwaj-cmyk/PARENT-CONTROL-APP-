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
import com.aistudio.safenest.data.model.LocationWaypoint
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.data.model.SafetyAlert
import com.aistudio.safenest.data.model.UiState
import com.aistudio.safenest.data.model.WebFilterPolicy
import com.aistudio.safenest.data.repository.ControlPlusRepository
import com.aistudio.safenest.data.repository.LocalControlStore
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
    private val repository: ControlPlusRepository?,
    private val localStore: LocalControlStore?,
    val currentUserId: String,
    val userName: String,
    val userEmail: String,
    val userAvatarUrl: String?,
    val isLocalMode: Boolean = repository == null
) : ViewModel() {

    private val _selectedDeviceId = MutableStateFlow("")
    val selectedDeviceId: StateFlow<String> = _selectedDeviceId.asStateFlow()

    private val _activeTab = MutableStateFlow(ControlTab.HOME)
    val activeTab: StateFlow<ControlTab> = _activeTab.asStateFlow()

    private val _statusBanner = MutableStateFlow<String?>(null)
    val statusBanner: StateFlow<String?> = _statusBanner.asStateFlow()

    val devicesState: StateFlow<UiState<List<ManagedDevice>>> =
        (if (repository != null) {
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
        } else {
            checkNotNull(localStore).devices.map { list ->
                if (_selectedDeviceId.value.isBlank() && list.isNotEmpty()) {
                    _selectedDeviceId.value = list.first().id
                }
                UiState.Success(list)
            }
        }).stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), UiState.Loading)

    val geofencesState: StateFlow<UiState<List<GeofenceZone>>> =
        (if (repository != null) {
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
        } else {
            checkNotNull(localStore).geofences.map { UiState.Success(it) }
        }).stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), UiState.Loading)

    val alertsState: StateFlow<UiState<List<SafetyAlert>>> =
        (if (repository != null) {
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
        } else {
            checkNotNull(localStore).alerts.map { UiState.Success(it) }
        }).stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), UiState.Loading)

    val settingsState: StateFlow<ControlSettings> =
        (if (repository != null) {
            repository.observeSettings(currentUserId)
                .catch { error ->
                    val firestoreError = generateSequence(error) { it.cause }
                        .filterIsInstance<FirebaseFirestoreException>()
                        .firstOrNull()
                    if (firestoreError == null && error is CancellationException) throw error
                    emit(ControlSettings(ownerId = currentUserId))
                }
        } else {
            checkNotNull(localStore).settings
        }).stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), ControlSettings(ownerId = currentUserId))

    init {
        if (repository != null) {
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
        val nowMs = System.currentTimeMillis()
        val cleanEmail = accountEmail.trim().ifBlank { "${cleanName.lowercase().replace(Regex("[^a-z0-9]"), "")}@gmail.com" }.take(80)
        val safeLimit = dailyLimitMin.coerceIn(15, 720)
        val baseApps = ControlPlusRepository.defaultAppsList(true)
        val configuredApps = when (initialMode) {
            ControlMode.LOCKDOWN -> baseApps.map { it.copy(blocked = true) }
            ControlMode.RESTRICTED -> baseApps.map { if (it.category in listOf("Gaming", "Social")) it.copy(blocked = true) else it }
            ControlMode.NORMAL -> baseApps
        }
        val pairCode = Random.nextInt(100000, 999999).toString()
        val newDevice = ManagedDevice(
            id = newId,
            ownerId = currentUserId,
            profileName = cleanName.take(80),
            phone = phone.trim().ifBlank { "+91 98100 00000" }.take(32),
            deviceModel = deviceModel.trim().ifBlank { "Android 5G" }.take(80),
            groupId = "PAIR-$pairCode",
            groupName = cleanEmail,
            online = true,
            battery = 91,
            networkType = "5G",
            activeApp = "WhatsApp",
            screenLocked = initialMode == ControlMode.LOCKDOWN,
            activeMode = initialMode,
            dailyScreenTimeLimitMin = safeLimit,
            lat = 28.6139 + Random.nextDouble(-0.008, 0.008),
            lng = 77.2090 + Random.nextDouble(-0.008, 0.008),
            accuracy = 4,
            speedKmh = 6.5,
            locationLabel = "Active Zone — Linked",
            insideSafeZone = true,
            apps = configuredApps,
            contacts = ControlPlusRepository.defaultContactsList(true),
            callLogs = ControlPlusRepository.defaultCallLogsList(true),
            routeHistory = listOf(
                LocationWaypoint(28.6139, 77.2090, 0.0, 4, nowMs, "Initial Profile Link")
            )
        )
        if (repository == null) {
            localStore?.addDevice(newDevice)
            _selectedDeviceId.value = newId
            _statusBanner.value = "Profile '${newDevice.profileName}' added"
            return
        }
        viewModelScope.launch {
            repository.addDevice(currentUserId, newDevice)
                .onSuccess {
                    _selectedDeviceId.value = newId
                    _statusBanner.value = "Profile '${newDevice.profileName}' synced to cloud"
                }
                .onFailure { e ->
                    _statusBanner.value = "Failed to add profile: ${e.localizedMessage ?: "Error"}"
                }
        }
    }

    fun deleteProfile(deviceId: String) {
        if (repository == null) {
            localStore?.deleteDevice(deviceId)
            if (_selectedDeviceId.value == deviceId) {
                _selectedDeviceId.value = localStore?.devices?.value?.firstOrNull()?.id.orEmpty()
            }
            _statusBanner.value = "Profile removed"
            return
        }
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
        if (repository == null) {
            localStore?.updateDevice(device.id) { it.copy(screenLocked = nextLock) }
            _statusBanner.value = if (nextLock) "${device.profileName} locked" else "${device.profileName} unlocked"
            return
        }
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
        if (repository == null) {
            localStore?.updateDevice(device.id) { it.copy(alarmRinging = nextAlarm) }
            _statusBanner.value = if (nextAlarm) "Alarm triggered on ${device.profileName}" else "Alarm silenced"
            return
        }
        viewModelScope.launch {
            repository.sendRemoteCommand(currentUserId, device, alarmRinging = nextAlarm)
                .onSuccess {
                    _statusBanner.value = if (nextAlarm) "High-volume alarm triggered on ${device.profileName}" else "Alarm silenced"
                }
                .onFailure { _statusBanner.value = "Alarm command failed" }
        }
    }

    fun toggleAmbientAudio(device: ManagedDevice) {
        val next = !device.ambientAudioActive
        if (repository == null) {
            localStore?.updateDevice(device.id) { it.copy(ambientAudioActive = next) }
            _statusBanner.value = if (next) "Live audio monitor active" else "Audio monitor paused"
            return
        }
        viewModelScope.launch {
            repository.sendRemoteCommand(currentUserId, device, ambientAudioActive = next)
                .onSuccess {
                    _statusBanner.value = if (next) "Live audio monitor active on ${device.profileName}" else "Audio monitor paused"
                }
                .onFailure { _statusBanner.value = "Audio command failed" }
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
        if (repository == null) {
            localStore?.updateDevice(device.id) {
                it.copy(screenLocked = lock, activeMode = mode, apps = updatedApps)
            }
            _statusBanner.value = "Mode set to ${mode.label} on ${device.profileName}"
            return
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
        if (repository == null) {
            localStore?.updateDevice(device.id) { it.copy(apps = updated) }
            val target = updated.firstOrNull { it.id == appId }
            if (target != null) {
                _statusBanner.value = "${target.appName} ${if (target.blocked) "blocked" else "allowed"}"
            }
            return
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
        if (repository == null) {
            localStore?.updateDevice(device.id) { it.copy(apps = it.apps + entry) }
            _statusBanner.value = "${entry.appName} added to monitored app list"
            return
        }
        viewModelScope.launch {
            repository.updateAppsAndPolicy(currentUserId, device, apps = device.apps + entry)
                .onSuccess { _statusBanner.value = "${entry.appName} added to monitored app list" }
                .onFailure { _statusBanner.value = "Could not add app" }
        }
    }

    fun updateDailyLimit(device: ManagedDevice, minutes: Int) {
        val safeMin = minutes.coerceIn(15, 720)
        if (repository == null) {
            localStore?.updateDevice(device.id) { it.copy(dailyScreenTimeLimitMin = safeMin) }
            return
        }
        viewModelScope.launch {
            repository.updateAppsAndPolicy(currentUserId, device, dailyScreenTimeLimitMin = safeMin)
        }
    }

    fun updateRestrictions(device: ManagedDevice, restrictions: DeviceRestrictions) {
        if (repository == null) {
            localStore?.updateDevice(device.id) { it.copy(restrictions = restrictions) }
            _statusBanner.value = "Device shield controls updated"
            return
        }
        viewModelScope.launch {
            repository.updateAppsAndPolicy(currentUserId, device, restrictions = restrictions)
                .onSuccess { _statusBanner.value = "Device shield controls synced" }
        }
    }

    fun updateWebFilter(device: ManagedDevice, webFilter: WebFilterPolicy) {
        if (repository == null) {
            localStore?.updateDevice(device.id) { it.copy(webFilter = webFilter) }
            _statusBanner.value = "Web DNS filter updated"
            return
        }
        viewModelScope.launch {
            repository.updateAppsAndPolicy(currentUserId, device, webFilter = webFilter)
                .onSuccess { _statusBanner.value = "Web DNS filter updated" }
        }
    }

    fun updateContactTrust(device: ManagedDevice, contactId: String, status: ContactTrustStatus) {
        val updated = device.contacts.map { ct ->
            if (ct.id == contactId) ct.copy(trustStatus = status) else ct
        }
        if (repository == null) {
            localStore?.updateDevice(device.id) { it.copy(contacts = updated) }
            _statusBanner.value = "Contact marked as ${status.label}"
            return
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
        if (repository == null) {
            localStore?.updateDevice(device.id) { it.copy(contacts = listOf(entry) + it.contacts) }
            _statusBanner.value = "Contact ${entry.name} saved"
            return
        }
        viewModelScope.launch {
            repository.updateContactsAndCalls(currentUserId, device, listOf(entry) + device.contacts)
                .onSuccess { _statusBanner.value = "Contact ${entry.name} saved to cloud" }
                .onFailure { _statusBanner.value = "Failed to save contact" }
        }
    }

    fun recordLiveMovementStep(
        device: ManagedDevice,
        label: String,
        deltaLat: Double,
        deltaLng: Double,
        speedKmh: Double,
        geofences: List<GeofenceZone>
    ) {
        val nextLat = (device.lat + deltaLat).coerceIn(-89.9, 89.9)
        val nextLng = (device.lng + deltaLng).coerceIn(-179.9, 179.9)
        if (repository == null) {
            localStore?.recordMovement(device, nextLat, nextLng, speedKmh, label)
            _statusBanner.value = "Movement updated: $label (${String.format("%.1f", speedKmh)} km/h)"
            return
        }
        viewModelScope.launch {
            repository.recordMovementWaypoint(
                uid = currentUserId,
                device = device,
                lat = nextLat,
                lng = nextLng,
                speedKmh = speedKmh,
                label = label,
                geofences = geofences
            ).onSuccess {
                _statusBanner.value = "Movement updated: $label (${String.format("%.1f", speedKmh)} km/h)"
            }.onFailure {
                _statusBanner.value = "Movement sync failed"
            }
        }
    }

    /**
     * Pushes a REAL Android GPS fix + real battery/charging/network telemetry to Firestore or Local Store.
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
            if (repository == null) {
                localStore?.syncRealTelemetry(
                    device = device,
                    lat = fix.lat,
                    lng = fix.lng,
                    accuracyMeters = fix.accuracyMeters,
                    speedKmh = fix.speedKmh,
                    locationLabel = address,
                    batteryPercent = hw.batteryPercent,
                    charging = hw.isCharging,
                    networkType = hw.networkType,
                    activeApp = activeAppLabel
                )
                if (showToast) {
                    _statusBanner.value = "Real GPS synced: $address (±${fix.accuracyMeters}m)"
                }
                return@launch
            }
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
     * Captures the phone's actual current GPS location right now and syncs it to Firestore.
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
        val fix = RealDeviceTelemetry.getBestLastKnownLocation(context)
        if (fix == null) {
            _statusBanner.value = "Waiting for satellite GPS fix — ensure phone Location/GPS is turned ON"
            return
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
        if (repository == null) {
            localStore?.addGeofence(zone)
            _statusBanner.value = "Geo zone '${zone.name}' active"
            return
        }
        viewModelScope.launch {
            repository.addGeofence(currentUserId, zone)
                .onSuccess { _statusBanner.value = "Geo zone '${zone.name}' active" }
                .onFailure { _statusBanner.value = "Failed to save zone" }
        }
    }

    fun toggleGeofence(zone: GeofenceZone) {
        if (repository == null) {
            localStore?.toggleGeofence(zone.id)
            return
        }
        viewModelScope.launch {
            repository.toggleGeofence(currentUserId, zone)
        }
    }

    fun deleteGeofence(zoneId: String) {
        if (repository == null) {
            localStore?.deleteGeofence(zoneId)
            _statusBanner.value = "Geo zone removed"
            return
        }
        viewModelScope.launch {
            repository.deleteGeofence(currentUserId, zoneId)
                .onSuccess { _statusBanner.value = "Geo zone removed" }
        }
    }

    fun acknowledgeAlert(alertId: String) {
        if (repository == null) {
            localStore?.acknowledgeAlert(alertId)
            return
        }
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
        if (repository == null) {
            localStore?.createAlert(alert)
            _statusBanner.value = "Priority alert logged"
            return
        }
        viewModelScope.launch {
            repository.createAlert(currentUserId, alert)
                .onSuccess { _statusBanner.value = "Priority alert logged to cloud" }
        }
    }

    fun updateQuadSlots(slots: List<String>) {
        val current = settingsState.value
        if (repository == null) {
            localStore?.updateSettings(current.customKeywords, slots.take(4))
            return
        }
        viewModelScope.launch {
            repository.updateSettings(currentUserId, current.customKeywords, slots.take(4))
        }
    }

    fun addWatchKeyword(keyword: String) {
        val clean = keyword.trim()
        if (clean.isBlank()) return
        val current = settingsState.value
        if (current.customKeywords.any { it.equals(clean, ignoreCase = true) }) return
        if (repository == null) {
            localStore?.updateSettings(current.customKeywords + clean, current.quadSlots)
            _statusBanner.value = "Added watch keyword '$clean'"
            return
        }
        viewModelScope.launch {
            repository.updateSettings(currentUserId, current.customKeywords + clean, current.quadSlots)
                .onSuccess { _statusBanner.value = "Added watch keyword '$clean'" }
        }
    }

    fun removeWatchKeyword(keyword: String) {
        val current = settingsState.value
        if (repository == null) {
            localStore?.updateSettings(current.customKeywords.filterNot { it == keyword }, current.quadSlots)
            return
        }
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
