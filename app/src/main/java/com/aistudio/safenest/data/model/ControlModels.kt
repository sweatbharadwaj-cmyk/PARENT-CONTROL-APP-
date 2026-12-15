package com.aistudio.safenest.data.model

import androidx.annotation.Keep
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.IgnoreExtraProperties

enum class ControlMode(val label: String, val subtitle: String) {
    NORMAL("Normal", "Standard monitoring"),
    RESTRICTED("Restricted", "Limit & filter active"),
    LOCKDOWN("Lockdown", "Full device lock");

    companion object {
        fun fromRaw(raw: String?): ControlMode =
            entries.firstOrNull { it.name == raw } ?: NORMAL
    }
}

enum class ContactTrustStatus(val wireValue: String, val label: String) {
    TRUSTED("trusted", "Trusted"),
    WATCH("watch", "Watchlist"),
    BLOCKED("blocked", "Blocked");

    companion object {
        fun fromRaw(raw: String?): ContactTrustStatus =
            entries.firstOrNull { it.wireValue.equals(raw, ignoreCase = true) || it.name.equals(raw, ignoreCase = true) }
                ?: TRUSTED
    }
}

@Keep
@IgnoreExtraProperties
data class AppUsageEntry(
    val id: String = "",
    val packageName: String = "",
    val appName: String = "",
    val category: String = "Social",
    val minutesUsedToday: Int = 0,
    val dailyLimitMinutes: Int = 60,
    val blocked: Boolean = false,
    val runningNow: Boolean = false,
    val lastActiveLabel: String = "Just now"
) {
    fun toMap(): Map<String, Any> = mapOf(
        "id" to id,
        "packageName" to packageName,
        "appName" to appName,
        "category" to category,
        "minutesUsedToday" to minutesUsedToday,
        "dailyLimitMinutes" to dailyLimitMinutes,
        "blocked" to blocked,
        "runningNow" to runningNow,
        "lastActiveLabel" to lastActiveLabel
    )

    companion object {
        fun fromMap(map: Map<*, *>): AppUsageEntry = AppUsageEntry(
            id = (map["id"] as? String).orEmpty().ifBlank { "app-${(map["packageName"] as? String).orEmpty()}" },
            packageName = (map["packageName"] as? String).orEmpty(),
            appName = (map["appName"] as? String).orEmpty().ifBlank { "Unknown App" },
            category = (map["category"] as? String).orEmpty().ifBlank { "App" },
            minutesUsedToday = (map["minutesUsedToday"] as? Number)?.toInt() ?: 0,
            dailyLimitMinutes = (map["dailyLimitMinutes"] as? Number)?.toInt() ?: 60,
            blocked = map["blocked"] as? Boolean ?: false,
            runningNow = map["runningNow"] as? Boolean ?: false,
            lastActiveLabel = (map["lastActiveLabel"] as? String).orEmpty().ifBlank { "Today" }
        )
    }
}

@Keep
@IgnoreExtraProperties
data class ContactEntry(
    val id: String = "",
    val name: String = "",
    val phone: String = "",
    val trustStatus: ContactTrustStatus = ContactTrustStatus.TRUSTED,
    val category: String = "General",
    val callCount: Int = 0,
    val lastContactedLabel: String = "Today",
    val riskNote: String = ""
) {
    fun toMap(): Map<String, Any> = mapOf(
        "id" to id,
        "name" to name,
        "phone" to phone,
        "trustStatus" to trustStatus.wireValue,
        "category" to category,
        "callCount" to callCount,
        "lastContactedLabel" to lastContactedLabel,
        "riskNote" to riskNote
    )

    companion object {
        fun fromMap(map: Map<*, *>): ContactEntry = ContactEntry(
            id = (map["id"] as? String).orEmpty().ifBlank { "ct-${(map["phone"] as? String).orEmpty()}" },
            name = (map["name"] as? String).orEmpty().ifBlank { "Unknown Contact" },
            phone = (map["phone"] as? String).orEmpty(),
            trustStatus = ContactTrustStatus.fromRaw(map["trustStatus"] as? String),
            category = (map["category"] as? String).orEmpty().ifBlank { "General" },
            callCount = (map["callCount"] as? Number)?.toInt() ?: 0,
            lastContactedLabel = (map["lastContactedLabel"] as? String).orEmpty().ifBlank { "Today" },
            riskNote = (map["riskNote"] as? String).orEmpty()
        )
    }
}

@Keep
@IgnoreExtraProperties
data class CallLogEntry(
    val id: String = "",
    val phone: String = "",
    val displayName: String = "",
    val direction: String = "INCOMING",
    val durationSec: Int = 0,
    val timestampLabel: String = "Today",
    val unsaved: Boolean = false,
    val locationLabel: String = ""
) {
    fun toMap(): Map<String, Any> = mapOf(
        "id" to id,
        "phone" to phone,
        "displayName" to displayName,
        "direction" to direction,
        "durationSec" to durationSec,
        "timestampLabel" to timestampLabel,
        "unsaved" to unsaved,
        "locationLabel" to locationLabel
    )

    companion object {
        fun fromMap(map: Map<*, *>): CallLogEntry = CallLogEntry(
            id = (map["id"] as? String).orEmpty(),
            phone = (map["phone"] as? String).orEmpty(),
            displayName = (map["displayName"] as? String).orEmpty().ifBlank { "Unknown" },
            direction = (map["direction"] as? String).orEmpty().ifBlank { "INCOMING" },
            durationSec = (map["durationSec"] as? Number)?.toInt() ?: 0,
            timestampLabel = (map["timestampLabel"] as? String).orEmpty().ifBlank { "Today" },
            unsaved = map["unsaved"] as? Boolean ?: false,
            locationLabel = (map["locationLabel"] as? String).orEmpty()
        )
    }
}

@Keep
@IgnoreExtraProperties
data class LocationWaypoint(
    val lat: Double = 28.6139,
    val lng: Double = 77.2090,
    val speedKmh: Double = 0.0,
    val accuracy: Int = 5,
    val timestampMs: Long = 0L,
    val label: String = "Live Position"
) {
    fun toMap(): Map<String, Any> = mapOf(
        "lat" to lat,
        "lng" to lng,
        "speedKmh" to speedKmh,
        "accuracy" to accuracy,
        "timestampMs" to timestampMs,
        "label" to label
    )

    companion object {
        fun fromMap(map: Map<*, *>): LocationWaypoint = LocationWaypoint(
            lat = (map["lat"] as? Number)?.toDouble() ?: 28.6139,
            lng = (map["lng"] as? Number)?.toDouble() ?: 77.2090,
            speedKmh = (map["speedKmh"] as? Number)?.toDouble() ?: 0.0,
            accuracy = (map["accuracy"] as? Number)?.toInt() ?: 5,
            timestampMs = (map["timestampMs"] as? Number)?.toLong() ?: System.currentTimeMillis(),
            label = (map["label"] as? String).orEmpty().ifBlank { "Waypoint" }
        )
    }
}

@Keep
@IgnoreExtraProperties
data class DeviceRestrictions(
    val uninstallBlocked: Boolean = true,
    val cameraDisabled: Boolean = false,
    val usbTransferDisabled: Boolean = true,
    val factoryResetDisabled: Boolean = true,
    val localDnsVpnActive: Boolean = true,
    val bedtimeEnabled: Boolean = false,
    val bedtimeStartHour: Int = 22,
    val bedtimeEndHour: Int = 7,
    val focusScheduleEnabled: Boolean = false,
    val focusStartHour: Int = 9,
    val focusEndHour: Int = 15,
    val speedLimitAlertKmh: Int = 80,
    val lowBatteryAlertThreshold: Int = 20,
    val arrivalAlertsEnabled: Boolean = true,
    val autoAlertNewApps: Boolean = true,
    val crashDetectionEnabled: Boolean = true,
    val weekendBonusMinutes: Int = 30
) {
    fun isBedtimeActiveAt(hour24: Int): Boolean {
        if (!bedtimeEnabled) return false
        return if (bedtimeStartHour > bedtimeEndHour) {
            hour24 >= bedtimeStartHour || hour24 < bedtimeEndHour
        } else {
            hour24 in bedtimeStartHour until bedtimeEndHour
        }
    }

    fun isFocusActiveAt(hour24: Int): Boolean {
        if (!focusScheduleEnabled) return false
        return if (focusStartHour > focusEndHour) {
            hour24 >= focusStartHour || hour24 < focusEndHour
        } else {
            hour24 in focusStartHour until focusEndHour
        }
    }

    fun toMap(): Map<String, Any> = mapOf(
        "uninstallBlocked" to uninstallBlocked,
        "cameraDisabled" to cameraDisabled,
        "usbTransferDisabled" to usbTransferDisabled,
        "factoryResetDisabled" to factoryResetDisabled,
        "localDnsVpnActive" to localDnsVpnActive,
        "bedtimeEnabled" to bedtimeEnabled,
        "bedtimeStartHour" to bedtimeStartHour,
        "bedtimeEndHour" to bedtimeEndHour,
        "focusScheduleEnabled" to focusScheduleEnabled,
        "focusStartHour" to focusStartHour,
        "focusEndHour" to focusEndHour,
        "speedLimitAlertKmh" to speedLimitAlertKmh,
        "lowBatteryAlertThreshold" to lowBatteryAlertThreshold,
        "arrivalAlertsEnabled" to arrivalAlertsEnabled,
        "autoAlertNewApps" to autoAlertNewApps,
        "crashDetectionEnabled" to crashDetectionEnabled,
        "weekendBonusMinutes" to weekendBonusMinutes
    )

    companion object {
        fun formatHour(hour24: Int): String {
            val h = ((hour24 % 24) + 24) % 24
            val suffix = if (h >= 12) "PM" else "AM"
            val h12 = when {
                h == 0 -> 12
                h > 12 -> h - 12
                else -> h
            }
            return "$h12:00 $suffix"
        }

        fun fromMap(map: Map<*, *>?): DeviceRestrictions {
            if (map == null) return DeviceRestrictions()
            return DeviceRestrictions(
                uninstallBlocked = map["uninstallBlocked"] as? Boolean ?: true,
                cameraDisabled = map["cameraDisabled"] as? Boolean ?: false,
                usbTransferDisabled = map["usbTransferDisabled"] as? Boolean ?: true,
                factoryResetDisabled = map["factoryResetDisabled"] as? Boolean ?: true,
                localDnsVpnActive = map["localDnsVpnActive"] as? Boolean ?: true,
                bedtimeEnabled = map["bedtimeEnabled"] as? Boolean ?: false,
                bedtimeStartHour = (map["bedtimeStartHour"] as? Number)?.toInt()?.coerceIn(0, 23) ?: 22,
                bedtimeEndHour = (map["bedtimeEndHour"] as? Number)?.toInt()?.coerceIn(0, 23) ?: 7,
                focusScheduleEnabled = map["focusScheduleEnabled"] as? Boolean ?: false,
                focusStartHour = (map["focusStartHour"] as? Number)?.toInt()?.coerceIn(0, 23) ?: 9,
                focusEndHour = (map["focusEndHour"] as? Number)?.toInt()?.coerceIn(0, 23) ?: 15,
                speedLimitAlertKmh = (map["speedLimitAlertKmh"] as? Number)?.toInt()?.coerceIn(20, 180) ?: 80,
                lowBatteryAlertThreshold = (map["lowBatteryAlertThreshold"] as? Number)?.toInt()?.coerceIn(10, 40) ?: 20,
                arrivalAlertsEnabled = map["arrivalAlertsEnabled"] as? Boolean ?: true,
                autoAlertNewApps = map["autoAlertNewApps"] as? Boolean ?: true,
                crashDetectionEnabled = map["crashDetectionEnabled"] as? Boolean ?: true,
                weekendBonusMinutes = (map["weekendBonusMinutes"] as? Number)?.toInt()?.coerceIn(0, 180) ?: 30
            )
        }
    }
}

@Keep
@IgnoreExtraProperties
data class WebFilterPolicy(
    val safeSearchEnabled: Boolean = true,
    val blockedDomains: List<String> = emptyList(),
    val internetPaused: Boolean = false,
    val blockSocialMedia: Boolean = false,
    val blockGamingSites: Boolean = false,
    val blockVideoStreams: Boolean = false,
    val youtubeRestricted: Boolean = true
) {
    fun toMap(): Map<String, Any> = mapOf(
        "safeSearchEnabled" to safeSearchEnabled,
        "blockedDomains" to blockedDomains.take(30),
        "internetPaused" to internetPaused,
        "blockSocialMedia" to blockSocialMedia,
        "blockGamingSites" to blockGamingSites,
        "blockVideoStreams" to blockVideoStreams,
        "youtubeRestricted" to youtubeRestricted
    )

    companion object {
        fun fromMap(map: Map<*, *>?): WebFilterPolicy {
            if (map == null) return WebFilterPolicy()
            val domains = (map["blockedDomains"] as? List<*>)?.mapNotNull { it as? String } ?: emptyList()
            return WebFilterPolicy(
                safeSearchEnabled = map["safeSearchEnabled"] as? Boolean ?: true,
                blockedDomains = domains,
                internetPaused = map["internetPaused"] as? Boolean ?: false,
                blockSocialMedia = map["blockSocialMedia"] as? Boolean ?: false,
                blockGamingSites = map["blockGamingSites"] as? Boolean ?: false,
                blockVideoStreams = map["blockVideoStreams"] as? Boolean ?: false,
                youtubeRestricted = map["youtubeRestricted"] as? Boolean ?: true
            )
        }
    }
}

@Keep
@IgnoreExtraProperties
data class ManagedDevice(
    val id: String = "",
    val ownerId: String = "",
    val profileName: String = "",
    val phone: String = "",
    val deviceModel: String = "Android Phone",
    val groupId: String = "grp-primary",
    val groupName: String = "Primary Fleet",
    val online: Boolean = true,
    val battery: Int = 85,
    val charging: Boolean = false,
    val networkType: String = "5G",
    val activeApp: String = "WhatsApp",
    val screenLocked: Boolean = false,
    val alarmRinging: Boolean = false,
    val ambientAudioActive: Boolean = false,
    val activeMode: ControlMode = ControlMode.NORMAL,
    val dailyScreenTimeLimitMin: Int = 180,
    val lat: Double = 28.6139,
    val lng: Double = 77.2090,
    val accuracy: Int = 5,
    val speedKmh: Double = 0.0,
    val locationLabel: String = "Live Position",
    val insideSafeZone: Boolean = true,
    val restrictions: DeviceRestrictions = DeviceRestrictions(),
    val webFilter: WebFilterPolicy = WebFilterPolicy(),
    val apps: List<AppUsageEntry> = emptyList(),
    val contacts: List<ContactEntry> = emptyList(),
    val callLogs: List<CallLogEntry> = emptyList(),
    val routeHistory: List<LocationWaypoint> = emptyList(),
    val createdAt: Timestamp? = null,
    val updatedAt: Timestamp? = null
) {
    val totalMinutesUsedToday: Int
        get() = apps.sumOf { it.minutesUsedToday }
}

@Keep
@IgnoreExtraProperties
data class GeofenceZone(
    val id: String = "",
    val ownerId: String = "",
    val name: String = "",
    val lat: Double = 28.6139,
    val lng: Double = 77.2090,
    val radiusMeters: Int = 500,
    val type: String = "SAFE",
    val groupId: String = "ALL",
    val active: Boolean = true,
    val createdAt: Timestamp? = null,
    val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class SafetyAlert(
    val id: String = "",
    val ownerId: String = "",
    val deviceId: String = "",
    val profileName: String = "",
    val appName: String = "",
    val sender: String = "",
    val snippet: String = "",
    val category: String = "COMMAND",
    val severity: String = "INFO",
    val acknowledged: Boolean = false,
    val createdAt: Timestamp? = null,
    val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class ControlSettings(
    val ownerId: String = "",
    val customKeywords: List<String> = emptyList(),
    val quadSlots: List<String> = emptyList(),
    val createdAt: Timestamp? = null,
    val updatedAt: Timestamp? = null
)

sealed interface UiState<out T> {
    data object Loading : UiState<Nothing>
    data class Success<T>(val data: T) : UiState<T>
    data class Error(val message: String) : UiState<Nothing>
}

// ==================== SAFE FIRESTORE SNAPSHOT MAPPERS ====================

fun DocumentSnapshot.toManagedDevice(): ManagedDevice? {
    val data = getData(DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) ?: return null
    val docId = (data["id"] as? String)?.ifBlank { id } ?: id
    val appsRaw = (data["apps"] as? List<*>)?.mapNotNull { (it as? Map<*, *>)?.let(AppUsageEntry::fromMap) } ?: emptyList()
    val contactsRaw = (data["contacts"] as? List<*>)?.mapNotNull { (it as? Map<*, *>)?.let(ContactEntry::fromMap) } ?: emptyList()
    val callsRaw = (data["callLogs"] as? List<*>)?.mapNotNull { (it as? Map<*, *>)?.let(CallLogEntry::fromMap) } ?: emptyList()
    val routeRaw = (data["routeHistory"] as? List<*>)?.mapNotNull { (it as? Map<*, *>)?.let(LocationWaypoint::fromMap) } ?: emptyList()

    return ManagedDevice(
        id = docId,
        ownerId = (data["ownerId"] as? String).orEmpty(),
        profileName = (data["profileName"] as? String)?.ifBlank { "Device $docId" } ?: "Device $docId",
        phone = (data["phone"] as? String).orEmpty(),
        deviceModel = (data["deviceModel"] as? String).orEmpty().ifBlank { "Android Device" },
        groupId = (data["groupId"] as? String).orEmpty().ifBlank { "grp-primary" },
        groupName = (data["groupName"] as? String).orEmpty().ifBlank { "Primary Fleet" },
        online = data["online"] as? Boolean ?: true,
        battery = (data["battery"] as? Number)?.toInt()?.coerceIn(0, 100) ?: 80,
        charging = data["charging"] as? Boolean ?: false,
        networkType = (data["networkType"] as? String).orEmpty().ifBlank { "5G" },
        activeApp = (data["activeApp"] as? String).orEmpty().ifBlank { "Home" },
        screenLocked = data["screenLocked"] as? Boolean ?: false,
        alarmRinging = data["alarmRinging"] as? Boolean ?: false,
        ambientAudioActive = data["ambientAudioActive"] as? Boolean ?: false,
        activeMode = ControlMode.fromRaw(data["activeMode"] as? String),
        dailyScreenTimeLimitMin = (data["dailyScreenTimeLimitMin"] as? Number)?.toInt()?.coerceIn(15, 720) ?: 180,
        lat = (data["lat"] as? Number)?.toDouble() ?: 28.6139,
        lng = (data["lng"] as? Number)?.toDouble() ?: 77.2090,
        accuracy = (data["accuracy"] as? Number)?.toInt() ?: 5,
        speedKmh = (data["speedKmh"] as? Number)?.toDouble() ?: 0.0,
        locationLabel = (data["locationLabel"] as? String).orEmpty().ifBlank { "Live Location" },
        insideSafeZone = data["insideSafeZone"] as? Boolean ?: true,
        restrictions = DeviceRestrictions.fromMap(data["restrictions"] as? Map<*, *>),
        webFilter = WebFilterPolicy.fromMap(data["webFilter"] as? Map<*, *>),
        apps = appsRaw,
        contacts = contactsRaw,
        callLogs = callsRaw,
        routeHistory = routeRaw,
        createdAt = data["createdAt"] as? Timestamp,
        updatedAt = data["updatedAt"] as? Timestamp
    )
}

fun DocumentSnapshot.toGeofenceZone(): GeofenceZone? {
    val data = getData(DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) ?: return null
    val docId = (data["id"] as? String)?.ifBlank { id } ?: id
    return GeofenceZone(
        id = docId,
        ownerId = (data["ownerId"] as? String).orEmpty(),
        name = (data["name"] as? String).orEmpty().ifBlank { "Zone" },
        lat = (data["lat"] as? Number)?.toDouble() ?: 28.6139,
        lng = (data["lng"] as? Number)?.toDouble() ?: 77.2090,
        radiusMeters = (data["radiusMeters"] as? Number)?.toInt()?.coerceIn(25, 50000) ?: 500,
        type = if (data["type"] == "RESTRICTED") "RESTRICTED" else "SAFE",
        groupId = (data["groupId"] as? String).orEmpty().ifBlank { "ALL" },
        active = data["active"] as? Boolean ?: true,
        createdAt = data["createdAt"] as? Timestamp,
        updatedAt = data["updatedAt"] as? Timestamp
    )
}

fun DocumentSnapshot.toSafetyAlert(): SafetyAlert? {
    val data = getData(DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) ?: return null
    val docId = (data["id"] as? String)?.ifBlank { id } ?: id
    return SafetyAlert(
        id = docId,
        ownerId = (data["ownerId"] as? String).orEmpty(),
        deviceId = (data["deviceId"] as? String).orEmpty(),
        profileName = (data["profileName"] as? String).orEmpty().ifBlank { "Device" },
        appName = (data["appName"] as? String).orEmpty().ifBlank { "Control+" },
        sender = (data["sender"] as? String).orEmpty().ifBlank { "System" },
        snippet = (data["snippet"] as? String).orEmpty(),
        category = (data["category"] as? String).orEmpty().ifBlank { "COMMAND" },
        severity = (data["severity"] as? String).orEmpty().ifBlank { "INFO" },
        acknowledged = data["acknowledged"] as? Boolean ?: false,
        createdAt = data["createdAt"] as? Timestamp,
        updatedAt = data["updatedAt"] as? Timestamp
    )
}

fun DocumentSnapshot.toControlSettings(): ControlSettings? {
    val data = getData(DocumentSnapshot.ServerTimestampBehavior.ESTIMATE) ?: return null
    return ControlSettings(
        ownerId = (data["ownerId"] as? String).orEmpty(),
        customKeywords = (data["customKeywords"] as? List<*>)?.mapNotNull { it as? String } ?: emptyList(),
        quadSlots = (data["quadSlots"] as? List<*>)?.mapNotNull { it as? String } ?: emptyList(),
        createdAt = data["createdAt"] as? Timestamp,
        updatedAt = data["updatedAt"] as? Timestamp
    )
}
