package com.aistudio.safenest.data.repository

import com.aistudio.safenest.data.model.AppUsageEntry
import com.aistudio.safenest.data.model.CallLogEntry
import com.aistudio.safenest.data.model.ContactEntry
import com.aistudio.safenest.data.model.ControlMode
import com.aistudio.safenest.data.model.ControlSettings
import com.aistudio.safenest.data.model.DeviceRestrictions
import com.aistudio.safenest.data.model.GeofenceZone
import com.aistudio.safenest.data.model.LocationWaypoint
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.data.model.SafetyAlert
import com.aistudio.safenest.data.model.WebFilterPolicy
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

/**
 * Pure on-device in-memory store used ONLY when the user opts into Local Device Mode
 * (for example, when Google Account Security blocks signing into an unrecognized cloud emulator).
 * Never touches Firebase or Firestore.
 */
class LocalControlStore {
    private val nowMs = System.currentTimeMillis()
    private val primaryId = "dev-alpha-01"
    private val secondaryId = "dev-beta-02"

    private val _devices = MutableStateFlow(
        listOf(
            ManagedDevice(
                id = primaryId,
                ownerId = "local",
                profileName = "Rohan Sharma",
                phone = "+91 98114 22019",
                deviceModel = "Pixel 8a 5G",
                groupId = "grp-primary",
                groupName = "Primary Group",
                online = true,
                battery = 82,
                charging = false,
                networkType = "5G",
                activeApp = "WhatsApp",
                screenLocked = false,
                alarmRinging = false,
                ambientAudioActive = false,
                activeMode = ControlMode.NORMAL,
                dailyScreenTimeLimitMin = 240,
                lat = 28.6139,
                lng = 77.2090,
                accuracy = 4,
                speedKmh = 18.4,
                locationLabel = "Connaught Place Outer Ring",
                insideSafeZone = true,
                apps = ControlPlusRepository.defaultAppsList(isPrimary = true),
                contacts = ControlPlusRepository.defaultContactsList(isPrimary = true),
                callLogs = ControlPlusRepository.defaultCallLogsList(isPrimary = true),
                routeHistory = listOf(
                    LocationWaypoint(28.5985, 77.1945, 0.0, 5, nowMs - 7200_000L, "Home Base — Chanakyapuri"),
                    LocationWaypoint(28.6042, 77.2008, 22.5, 4, nowMs - 4800_000L, "Teen Murti Marg Transit"),
                    LocationWaypoint(28.6098, 77.2054, 14.0, 5, nowMs - 2400_000L, "Janpath Metro Stop"),
                    LocationWaypoint(28.6139, 77.2090, 18.4, 4, nowMs - 300_000L, "Connaught Place Outer Ring")
                )
            ),
            ManagedDevice(
                id = secondaryId,
                ownerId = "local",
                profileName = "Ananya Verma",
                phone = "+91 98710 66421",
                deviceModel = "Galaxy A55 5G",
                groupId = "grp-primary",
                groupName = "Primary Group",
                online = true,
                battery = 64,
                charging = true,
                networkType = "Wi-Fi",
                activeApp = "Instagram",
                screenLocked = false,
                alarmRinging = false,
                ambientAudioActive = false,
                activeMode = ControlMode.RESTRICTED,
                dailyScreenTimeLimitMin = 180,
                lat = 28.5826,
                lng = 77.2344,
                accuracy = 6,
                speedKmh = 4.2,
                locationLabel = "Nehru Stadium Complex",
                insideSafeZone = true,
                apps = ControlPlusRepository.defaultAppsList(isPrimary = false),
                contacts = ControlPlusRepository.defaultContactsList(isPrimary = false),
                callLogs = ControlPlusRepository.defaultCallLogsList(isPrimary = false),
                routeHistory = listOf(
                    LocationWaypoint(28.5670, 77.2180, 0.0, 6, nowMs - 6000_000L, "South Extension Hub"),
                    LocationWaypoint(28.5745, 77.2265, 29.0, 5, nowMs - 3600_000L, "Ring Road Flyover"),
                    LocationWaypoint(28.5826, 77.2344, 4.2, 6, nowMs - 600_000L, "Nehru Stadium Complex")
                )
            )
        )
    )
    val devices: StateFlow<List<ManagedDevice>> = _devices.asStateFlow()

    private val _geofences = MutableStateFlow(
        listOf(
            GeofenceZone("zone-central-safe", "local", "Central Safe Zone", 28.6139, 77.2090, 1200, "SAFE", "ALL", true),
            GeofenceZone("zone-stadium-safe", "local", "Nehru Sports Complex", 28.5826, 77.2344, 900, "SAFE", "ALL", true),
            GeofenceZone("zone-industrial-restricted", "local", "Old Freight Yard (Restricted)", 28.6365, 77.2412, 600, "RESTRICTED", "ALL", true)
        )
    )
    val geofences: StateFlow<List<GeofenceZone>> = _geofences.asStateFlow()

    private val _alerts = MutableStateFlow(
        listOf(
            SafetyAlert(
                id = "alert-wa-audit-1",
                ownerId = "local",
                deviceId = primaryId,
                profileName = "Rohan Sharma",
                appName = "WhatsApp",
                sender = "+91 99104 88321 (Unsaved)",
                snippet = "Contact activity & message audit ready for .CSV / .DB download.",
                category = "KEYWORD",
                severity = "HIGH",
                acknowledged = false
            )
        )
    )
    val alerts: StateFlow<List<SafetyAlert>> = _alerts.asStateFlow()

    private val _settings = MutableStateFlow(
        ControlSettings(
            ownerId = "local",
            customKeywords = listOf("otp", "secret", "meet alone", "password"),
            quadSlots = listOf(primaryId, secondaryId)
        )
    )
    val settings: StateFlow<ControlSettings> = _settings.asStateFlow()

    fun addDevice(device: ManagedDevice) {
        _devices.update { listOf(device) + it }
    }

    fun deleteDevice(deviceId: String) {
        _devices.update { list -> list.filterNot { it.id == deviceId } }
    }

    fun updateDevice(deviceId: String, transform: (ManagedDevice) -> ManagedDevice) {
        _devices.update { list -> list.map { if (it.id == deviceId) transform(it) else it } }
    }

    fun recordMovement(device: ManagedDevice, lat: Double, lng: Double, speedKmh: Double, label: String) {
        val activeZones = _geofences.value.filter { it.active }
        val insideRestricted = activeZones.any { z ->
            z.type == "RESTRICTED" && ControlPlusRepository.haversineMeters(lat, lng, z.lat, z.lng) <= z.radiusMeters
        }
        val safeZones = activeZones.filter { it.type == "SAFE" }
        val insideSafe = if (insideRestricted) false
        else if (safeZones.isEmpty()) true
        else safeZones.any { z -> ControlPlusRepository.haversineMeters(lat, lng, z.lat, z.lng) <= z.radiusMeters }

        val nextTrail = (device.routeHistory + LocationWaypoint(
            lat = lat,
            lng = lng,
            speedKmh = speedKmh,
            accuracy = 4,
            timestampMs = System.currentTimeMillis(),
            label = label
        )).takeLast(50)

        updateDevice(device.id) {
            it.copy(
                online = true,
                lat = lat,
                lng = lng,
                accuracy = 4,
                speedKmh = speedKmh,
                locationLabel = label,
                insideSafeZone = insideSafe,
                routeHistory = nextTrail
            )
        }

        if (!insideSafe) {
            createAlert(
                SafetyAlert(
                    id = "geo-${System.currentTimeMillis()}",
                    ownerId = "local",
                    deviceId = device.id,
                    profileName = device.profileName,
                    appName = "GPS Sync",
                    sender = label,
                    snippet = "Device moved outside safe perimeter near $label.",
                    category = "GEOFENCE",
                    severity = "CRITICAL",
                    acknowledged = false
                )
            )
        }
    }

    fun syncRealTelemetry(
        device: ManagedDevice,
        lat: Double,
        lng: Double,
        accuracyMeters: Int,
        speedKmh: Double,
        locationLabel: String,
        batteryPercent: Int,
        charging: Boolean,
        networkType: String,
        activeApp: String
    ) {
        val activeZones = _geofences.value.filter { it.active }
        val insideRestricted = activeZones.any { z ->
            z.type == "RESTRICTED" && ControlPlusRepository.haversineMeters(lat, lng, z.lat, z.lng) <= z.radiusMeters
        }
        val safeZones = activeZones.filter { it.type == "SAFE" }
        val insideSafe = if (insideRestricted) false
        else if (safeZones.isEmpty()) true
        else safeZones.any { z -> ControlPlusRepository.haversineMeters(lat, lng, z.lat, z.lng) <= z.radiusMeters }

        val lastPt = device.routeHistory.lastOrNull()
        val movedMeters = if (lastPt != null) ControlPlusRepository.haversineMeters(lastPt.lat, lastPt.lng, lat, lng) else 999.0
        val nextTrail = if (movedMeters >= 12.0 || device.routeHistory.isEmpty()) {
            (device.routeHistory + LocationWaypoint(
                lat = lat,
                lng = lng,
                speedKmh = speedKmh,
                accuracy = accuracyMeters,
                timestampMs = System.currentTimeMillis(),
                label = locationLabel
            )).takeLast(50)
        } else {
            device.routeHistory
        }

        updateDevice(device.id) {
            it.copy(
                online = true,
                battery = batteryPercent.coerceIn(0, 100),
                charging = charging,
                networkType = networkType,
                activeApp = activeApp,
                lat = lat,
                lng = lng,
                accuracy = accuracyMeters,
                speedKmh = speedKmh,
                locationLabel = locationLabel,
                insideSafeZone = insideSafe,
                routeHistory = nextTrail
            )
        }
    }

    fun addGeofence(zone: GeofenceZone) {
        _geofences.update { listOf(zone) + it }
    }

    fun toggleGeofence(zoneId: String) {
        _geofences.update { list -> list.map { if (it.id == zoneId) it.copy(active = !it.active) else it } }
    }

    fun deleteGeofence(zoneId: String) {
        _geofences.update { list -> list.filterNot { it.id == zoneId } }
    }

    fun createAlert(alert: SafetyAlert) {
        _alerts.update { listOf(alert) + it }
    }

    fun acknowledgeAlert(alertId: String) {
        _alerts.update { list -> list.map { if (it.id == alertId) it.copy(acknowledged = true) else it } }
    }

    fun updateSettings(customKeywords: List<String>, quadSlots: List<String>) {
        _settings.update {
            it.copy(
                customKeywords = customKeywords.take(50),
                quadSlots = quadSlots.distinct().take(4)
            )
        }
    }
}
