package com.aistudio.safenest.data.repository

import android.content.Context
import com.aistudio.safenest.R
import com.aistudio.safenest.data.firebase.OperationType
import com.aistudio.safenest.data.firebase.handleFirestoreError
import com.aistudio.safenest.data.model.AppUsageEntry
import com.aistudio.safenest.data.model.CallLogEntry
import com.aistudio.safenest.data.model.ContactEntry
import com.aistudio.safenest.data.model.ContactTrustStatus
import com.aistudio.safenest.data.model.ControlMode
import com.aistudio.safenest.data.model.ControlSettings
import com.aistudio.safenest.data.model.DeviceRestrictions
import com.aistudio.safenest.data.model.GeofenceZone
import com.aistudio.safenest.data.model.LocationWaypoint
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.data.model.SafetyAlert
import com.aistudio.safenest.data.model.WebFilterPolicy
import com.aistudio.safenest.data.model.toControlSettings
import com.aistudio.safenest.data.model.toGeofenceZone
import com.aistudio.safenest.data.model.toManagedDevice
import com.aistudio.safenest.data.model.toSafetyAlert
import com.google.firebase.Firebase
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.emitAll
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

class ControlPlusRepository(
    private val db: FirebaseFirestore,
    private val auth: FirebaseAuth = Firebase.auth
) {
    constructor(context: Context) : this(
        FirebaseFirestore.getInstance(
            context.applicationContext.getString(R.string.firestore_database_id)
        )
    )

    private fun requireUid(expectedUid: String? = null): String {
        val uid = auth.currentUser?.uid
            ?: throw IllegalStateException("Google Sign-In required before accessing Firestore.")
        if (expectedUid != null && uid != expectedUid) {
            throw IllegalStateException("Authenticated user mismatch; refusing cross-user access.")
        }
        return uid
    }

    private fun sanitizeId(raw: String, prefix: String): String {
        val cleaned = raw.replace(Regex("[^a-zA-Z0-9_\\-]"), "-")
            .trim('-')
            .take(100)
        return cleaned.ifBlank { "$prefix-${System.currentTimeMillis()}" }
    }

    suspend fun ensureUserProfile(
        uid: String,
        name: String,
        email: String,
        avatarUrl: String?
    ): Result<Unit> {
        val docPath = "users/$uid"
        return try {
            val verifiedUid = requireUid(uid)
            val userRef = db.collection("users").document(verifiedUid)
            val snap = userRef.get().await()
            val safeName = name.trim().ifBlank { "Control+ Admin" }.take(100)
            val safeEmail = email.trim().ifBlank { "user@controlplus.app" }.take(160)
            val safeAvatar = avatarUrl?.trim()?.take(512)?.takeIf { it.isNotBlank() }

            if (!snap.exists()) {
                val payload = buildMap<String, Any> {
                    put("uid", verifiedUid)
                    put("name", safeName)
                    put("email", safeEmail)
                    if (safeAvatar != null) put("avatarUrl", safeAvatar)
                    put("createdAt", FieldValue.serverTimestamp())
                    put("updatedAt", FieldValue.serverTimestamp())
                }
                userRef.set(payload).await()
            } else {
                val update = buildMap<String, Any> {
                    put("name", safeName)
                    if (safeAvatar != null) put("avatarUrl", safeAvatar)
                    put("updatedAt", FieldValue.serverTimestamp())
                }
                userRef.update(update).await()
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, docPath)
            Result.failure(e)
        }
    }

    suspend fun seedInitialWorkspaceIfEmpty(uid: String): Result<Unit> {
        val settingsPath = "users/$uid/settings/control"
        return try {
            val verifiedUid = requireUid(uid)
            val existingSettings = db.collection("users").document(verifiedUid)
                .collection("settings").document("control").get().await()
            if (!existingSettings.exists()) {
                updateSettings(
                    uid = verifiedUid,
                    customKeywords = listOf("otp", "password", "urgent"),
                    quadSlots = emptyList()
                )
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, settingsPath)
            Result.failure(e)
        }
    }

    fun observeDevices(uid: String): Flow<List<ManagedDevice>> = flow {
        val verifiedUid = requireUid(uid)
        val path = "users/$verifiedUid/devices"
        emitAll(
            db.collection("users").document(verifiedUid).collection("devices")
                .snapshots()
                .map { snap ->
                    snap.documents.mapNotNull { it.toManagedDevice() }
                        .sortedByDescending { it.updatedAt ?: Timestamp(0, 0) }
                }
                .catch { error ->
                    logListenerErrorIfSignedIn(error, verifiedUid, OperationType.LIST, path)
                    throw error
                }
        )
    }

    fun observeGeofences(uid: String): Flow<List<GeofenceZone>> = flow {
        val verifiedUid = requireUid(uid)
        val path = "users/$verifiedUid/geofences"
        emitAll(
            db.collection("users").document(verifiedUid).collection("geofences")
                .snapshots()
                .map { snap ->
                    snap.documents.mapNotNull { it.toGeofenceZone() }
                        .sortedByDescending { it.createdAt ?: Timestamp(0, 0) }
                }
                .catch { error ->
                    logListenerErrorIfSignedIn(error, verifiedUid, OperationType.LIST, path)
                    throw error
                }
        )
    }

    fun observeAlerts(uid: String): Flow<List<SafetyAlert>> = flow {
        val verifiedUid = requireUid(uid)
        val path = "users/$verifiedUid/alerts"
        emitAll(
            db.collection("users").document(verifiedUid).collection("alerts")
                .snapshots()
                .map { snap ->
                    snap.documents.mapNotNull { it.toSafetyAlert() }
                        .sortedByDescending { it.createdAt ?: Timestamp(0, 0) }
                }
                .catch { error ->
                    logListenerErrorIfSignedIn(error, verifiedUid, OperationType.LIST, path)
                    throw error
                }
        )
    }

    fun observeSettings(uid: String): Flow<ControlSettings> = flow {
        val verifiedUid = requireUid(uid)
        val path = "users/$verifiedUid/settings/control"
        emitAll(
            db.collection("users").document(verifiedUid)
                .collection("settings").document("control")
                .snapshots()
                .map { snap -> snap.toControlSettings() ?: ControlSettings(ownerId = verifiedUid) }
                .catch { error ->
                    logListenerErrorIfSignedIn(error, verifiedUid, OperationType.GET, path)
                    throw error
                }
        )
    }

    suspend fun addDevice(uid: String, device: ManagedDevice): Result<Unit> {
        val safeId = sanitizeId(device.id.ifBlank { "dev-${System.currentTimeMillis()}" }, "dev")
        val path = "users/$uid/devices/$safeId"
        return try {
            val verifiedUid = requireUid(uid)
            val payload = mapOf(
                "id" to safeId,
                "ownerId" to verifiedUid,
                "profileName" to device.profileName.trim().ifBlank { "Managed Device" }.take(80),
                "phone" to device.phone.trim().take(32),
                "deviceModel" to device.deviceModel.trim().ifBlank { "Android Phone" }.take(80),
                "groupId" to device.groupId.trim().ifBlank { "grp-primary" }.take(64),
                "groupName" to device.groupName.trim().ifBlank { "Primary Fleet" }.take(80),
                "online" to device.online,
                "battery" to device.battery.coerceIn(0, 100),
                "charging" to device.charging,
                "networkType" to (if (device.networkType in listOf("5G", "4G", "Wi-Fi", "Offline")) device.networkType else "5G"),
                "activeApp" to device.activeApp.trim().take(80),
                "screenLocked" to device.screenLocked,
                "alarmRinging" to device.alarmRinging,
                "ambientAudioActive" to device.ambientAudioActive,
                "activeMode" to device.activeMode.name,
                "dailyScreenTimeLimitMin" to device.dailyScreenTimeLimitMin.coerceIn(15, 720),
                "lat" to device.lat.coerceIn(-90.0, 90.0),
                "lng" to device.lng.coerceIn(-180.0, 180.0),
                "accuracy" to device.accuracy.coerceIn(0, 10000),
                "speedKmh" to device.speedKmh.coerceIn(0.0, 500.0),
                "locationLabel" to device.locationLabel.trim().take(160),
                "insideSafeZone" to device.insideSafeZone,
                "restrictions" to device.restrictions.toMap(),
                "webFilter" to device.webFilter.toMap(),
                "apps" to device.apps.take(50).map { it.toMap() },
                "contacts" to device.contacts.take(100).map { it.toMap() },
                "callLogs" to device.callLogs.take(100).map { it.toMap() },
                "routeHistory" to device.routeHistory.take(50).map { it.toMap() },
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            db.collection("users").document(verifiedUid)
                .collection("devices").document(safeId)
                .set(payload).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun sendRemoteCommand(
        uid: String,
        device: ManagedDevice,
        screenLocked: Boolean = device.screenLocked,
        alarmRinging: Boolean = device.alarmRinging,
        ambientAudioActive: Boolean = device.ambientAudioActive,
        activeMode: ControlMode = device.activeMode,
        apps: List<AppUsageEntry> = device.apps
    ): Result<Unit> {
        val path = "users/$uid/devices/${device.id}"
        return try {
            val verifiedUid = requireUid(uid)
            db.collection("users").document(verifiedUid)
                .collection("devices").document(device.id)
                .update(
                    mapOf(
                        "screenLocked" to screenLocked,
                        "alarmRinging" to alarmRinging,
                        "ambientAudioActive" to ambientAudioActive,
                        "activeMode" to activeMode.name,
                        "apps" to apps.take(50).map { it.toMap() },
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    /**
     * Pushes REAL Android hardware telemetry (LocationManager GPS + BatteryManager + ConnectivityManager)
     * to Firestore using the exact allowlisted Telemetry action keys in firestore.rules.
     */
    suspend fun syncRealDeviceTelemetry(
        uid: String,
        device: ManagedDevice,
        lat: Double,
        lng: Double,
        accuracyMeters: Int,
        speedKmh: Double,
        locationLabel: String,
        batteryPercent: Int,
        charging: Boolean,
        networkType: String,
        activeApp: String,
        geofences: List<GeofenceZone>
    ): Result<Unit> {
        val path = "users/$uid/devices/${device.id}"
        return try {
            val verifiedUid = requireUid(uid)
            val safeLat = lat.coerceIn(-90.0, 90.0)
            val safeLng = lng.coerceIn(-180.0, 180.0)
            val safeAcc = accuracyMeters.coerceIn(0, 10000)
            val safeSpeed = speedKmh.coerceIn(0.0, 500.0)
            val safeLabel = locationLabel.trim().ifBlank { "Live GPS Fix" }.take(160)
            val safeNet = if (networkType in listOf("5G", "4G", "Wi-Fi", "Offline")) networkType else "Wi-Fi"

            val activeZones = geofences.filter { it.active }
            val insideRestricted = activeZones.any { z ->
                z.type == "RESTRICTED" && haversineMeters(safeLat, safeLng, z.lat, z.lng) <= z.radiusMeters
            }
            val safeZones = activeZones.filter { it.type == "SAFE" }
            val insideSafe = if (insideRestricted) {
                false
            } else if (safeZones.isEmpty()) {
                true
            } else {
                safeZones.any { z -> haversineMeters(safeLat, safeLng, z.lat, z.lng) <= z.radiusMeters }
            }

            // Append to movement history only if moved >= 12m from last logged point or history is empty
            val lastPt = device.routeHistory.lastOrNull()
            val movedMeters = if (lastPt != null) haversineMeters(lastPt.lat, lastPt.lng, safeLat, safeLng) else 999.0
            val updatedTrail = if (movedMeters >= 12.0 || device.routeHistory.isEmpty()) {
                (device.routeHistory + LocationWaypoint(
                    lat = safeLat,
                    lng = safeLng,
                    speedKmh = safeSpeed,
                    accuracy = safeAcc,
                    timestampMs = System.currentTimeMillis(),
                    label = safeLabel
                )).takeLast(50)
            } else {
                device.routeHistory
            }

            db.collection("users").document(verifiedUid)
                .collection("devices").document(device.id)
                .update(
                    mapOf(
                        "online" to true,
                        "battery" to batteryPercent.coerceIn(0, 100),
                        "charging" to charging,
                        "networkType" to safeNet,
                        "activeApp" to activeApp.trim().ifBlank { "Control+ Sync" }.take(80),
                        "lat" to safeLat,
                        "lng" to safeLng,
                        "accuracy" to safeAcc,
                        "speedKmh" to safeSpeed,
                        "locationLabel" to safeLabel,
                        "insideSafeZone" to insideSafe,
                        "routeHistory" to updatedTrail.map { it.toMap() },
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()

            val matchedSafeZone = safeZones.firstOrNull { z ->
                haversineMeters(safeLat, safeLng, z.lat, z.lng) <= z.radiusMeters
            }
            val matchedRestrictedZone = activeZones.firstOrNull { z ->
                z.type == "RESTRICTED" && haversineMeters(safeLat, safeLng, z.lat, z.lng) <= z.radiusMeters
            }

            if (!insideSafe && device.insideSafeZone) {
                createAlert(
                    verifiedUid,
                    SafetyAlert(
                        id = "geo-dep-${System.currentTimeMillis()}",
                        ownerId = verifiedUid,
                        deviceId = device.id,
                        profileName = device.profileName,
                        appName = "Place Guard",
                        sender = matchedRestrictedZone?.name ?: safeLabel,
                        snippet = if (insideRestricted) {
                            "Entered restricted zone '${matchedRestrictedZone?.name ?: "Alert Zone"}' at $safeLabel."
                        } else {
                            "Departed safe zone perimeter near $safeLabel."
                        },
                        category = "GEOFENCE",
                        severity = "CRITICAL",
                        acknowledged = false
                    )
                )
            } else if (insideSafe && !device.insideSafeZone && device.restrictions.arrivalAlertsEnabled && matchedSafeZone != null) {
                createAlert(
                    verifiedUid,
                    SafetyAlert(
                        id = "geo-arr-${System.currentTimeMillis()}",
                        ownerId = verifiedUid,
                        deviceId = device.id,
                        profileName = device.profileName,
                        appName = "Place Guard",
                        sender = matchedSafeZone.name,
                        snippet = "Arrived safely at '${matchedSafeZone.name}' ($safeLabel).",
                        category = "GEOFENCE",
                        severity = "INFO",
                        acknowledged = false
                    )
                )
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun applySafetyPreset(
        uid: String,
        device: ManagedDevice,
        activeMode: ControlMode,
        screenLocked: Boolean,
        restrictions: DeviceRestrictions,
        webFilter: WebFilterPolicy,
        apps: List<AppUsageEntry>
    ): Result<Unit> {
        val path = "users/$uid/devices/${device.id}"
        return try {
            val verifiedUid = requireUid(uid)
            db.collection("users").document(verifiedUid)
                .collection("devices").document(device.id)
                .update(
                    mapOf(
                        "activeMode" to activeMode.name,
                        "screenLocked" to screenLocked,
                        "restrictions" to restrictions.toMap(),
                        "webFilter" to webFilter.toMap(),
                        "apps" to apps.take(50).map { it.toMap() },
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun updateAppsAndPolicy(
        uid: String,
        device: ManagedDevice,
        apps: List<AppUsageEntry> = device.apps,
        dailyScreenTimeLimitMin: Int = device.dailyScreenTimeLimitMin,
        restrictions: DeviceRestrictions = device.restrictions,
        webFilter: WebFilterPolicy = device.webFilter
    ): Result<Unit> {
        val path = "users/$uid/devices/${device.id}"
        return try {
            val verifiedUid = requireUid(uid)
            db.collection("users").document(verifiedUid)
                .collection("devices").document(device.id)
                .update(
                    mapOf(
                        "dailyScreenTimeLimitMin" to dailyScreenTimeLimitMin.coerceIn(15, 720),
                        "restrictions" to restrictions.toMap(),
                        "webFilter" to webFilter.toMap(),
                        "apps" to apps.take(50).map { it.toMap() },
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun updateContactsAndCalls(
        uid: String,
        device: ManagedDevice,
        contacts: List<ContactEntry>,
        callLogs: List<CallLogEntry> = device.callLogs
    ): Result<Unit> {
        val path = "users/$uid/devices/${device.id}"
        return try {
            val verifiedUid = requireUid(uid)
            db.collection("users").document(verifiedUid)
                .collection("devices").document(device.id)
                .update(
                    mapOf(
                        "contacts" to contacts.take(100).map { it.toMap() },
                        "callLogs" to callLogs.take(100).map { it.toMap() },
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun deleteDevice(uid: String, deviceId: String): Result<Unit> {
        val path = "users/$uid/devices/$deviceId"
        return try {
            val verifiedUid = requireUid(uid)
            db.collection("users").document(verifiedUid)
                .collection("devices").document(deviceId)
                .delete().await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, path)
            Result.failure(e)
        }
    }

    suspend fun addGeofence(uid: String, zone: GeofenceZone): Result<Unit> {
        val safeId = sanitizeId(zone.id.ifBlank { "zone-${System.currentTimeMillis()}" }, "zone")
        val path = "users/$uid/geofences/$safeId"
        return try {
            val verifiedUid = requireUid(uid)
            val payload = mapOf(
                "id" to safeId,
                "ownerId" to verifiedUid,
                "name" to zone.name.trim().ifBlank { "Safe Zone" }.take(100),
                "lat" to zone.lat.coerceIn(-90.0, 90.0),
                "lng" to zone.lng.coerceIn(-180.0, 180.0),
                "radiusMeters" to zone.radiusMeters.coerceIn(25, 50000),
                "type" to if (zone.type == "RESTRICTED") "RESTRICTED" else "SAFE",
                "groupId" to zone.groupId.trim().ifBlank { "ALL" }.take(64),
                "active" to zone.active,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            db.collection("users").document(verifiedUid)
                .collection("geofences").document(safeId)
                .set(payload).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun toggleGeofence(uid: String, zone: GeofenceZone): Result<Unit> {
        val path = "users/$uid/geofences/${zone.id}"
        return try {
            val verifiedUid = requireUid(uid)
            db.collection("users").document(verifiedUid)
                .collection("geofences").document(zone.id)
                .update(
                    mapOf(
                        "active" to !zone.active,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun deleteGeofence(uid: String, zoneId: String): Result<Unit> {
        val path = "users/$uid/geofences/$zoneId"
        return try {
            val verifiedUid = requireUid(uid)
            db.collection("users").document(verifiedUid)
                .collection("geofences").document(zoneId)
                .delete().await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, path)
            Result.failure(e)
        }
    }

    suspend fun createAlert(uid: String, alert: SafetyAlert): Result<Unit> {
        val safeId = sanitizeId(alert.id.ifBlank { "alrt-${System.currentTimeMillis()}" }, "alrt")
        val path = "users/$uid/alerts/$safeId"
        return try {
            val verifiedUid = requireUid(uid)
            val payload = mapOf(
                "id" to safeId,
                "ownerId" to verifiedUid,
                "deviceId" to sanitizeId(alert.deviceId.ifBlank { "dev-alpha-01" }, "dev"),
                "profileName" to alert.profileName.trim().ifBlank { "Device" }.take(80),
                "appName" to alert.appName.trim().ifBlank { "Control+" }.take(64),
                "sender" to alert.sender.trim().ifBlank { "System" }.take(120),
                "snippet" to alert.snippet.trim().ifBlank { "Activity logged" }.take(400),
                "category" to (if (alert.category in listOf("KEYWORD", "GEOFENCE", "APP_BLOCK", "BATTERY", "COMMAND", "SOS")) alert.category else "COMMAND"),
                "severity" to (if (alert.severity in listOf("CRITICAL", "HIGH", "MEDIUM", "INFO")) alert.severity else "INFO"),
                "acknowledged" to false,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            db.collection("users").document(verifiedUid)
                .collection("alerts").document(safeId)
                .set(payload).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun acknowledgeAlert(uid: String, alertId: String): Result<Unit> {
        val path = "users/$uid/alerts/$alertId"
        return try {
            val verifiedUid = requireUid(uid)
            val ref = db.collection("users").document(verifiedUid)
                .collection("alerts").document(alertId)
            val snap = ref.get().await()
            if (!snap.exists() || snap.getBoolean("acknowledged") == true) return Result.success(Unit)
            ref.update(
                mapOf(
                    "acknowledged" to true,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun updateSettings(
        uid: String,
        customKeywords: List<String>,
        quadSlots: List<String>
    ): Result<Unit> {
        val path = "users/$uid/settings/control"
        return try {
            val verifiedUid = requireUid(uid)
            val ref = db.collection("users").document(verifiedUid)
                .collection("settings").document("control")
            val snap = ref.get().await()
            val cleanKeywords = customKeywords.map { it.trim().take(48) }.filter { it.isNotBlank() }.take(50)
            val cleanSlots = quadSlots.map { sanitizeId(it, "dev") }.distinct().take(4)

            if (!snap.exists()) {
                ref.set(
                    mapOf(
                        "ownerId" to verifiedUid,
                        "customKeywords" to cleanKeywords,
                        "quadSlots" to cleanSlots,
                        "createdAt" to FieldValue.serverTimestamp(),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            } else {
                ref.update(
                    mapOf(
                        "customKeywords" to cleanKeywords,
                        "quadSlots" to cleanSlots,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    private fun logListenerErrorIfSignedIn(
        error: Throwable,
        uid: String,
        op: OperationType,
        path: String
    ) {
        val firestoreError = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
        if (firestoreError == null && error is CancellationException) return
        val ex = firestoreError ?: (error as? Exception) ?: return
        if (auth.currentUser?.uid == uid) {
            handleFirestoreError(ex, op, path)
        }
    }

    companion object {
        fun haversineMeters(lat1: Double, lng1: Double, lat2: Double, lng2: Double): Double {
            val r = 6371000.0
            val dLat = Math.toRadians(lat2 - lat1)
            val dLng = Math.toRadians(lng2 - lng1)
            val a = sin(dLat / 2) * sin(dLat / 2) +
                cos(Math.toRadians(lat1)) * cos(Math.toRadians(lat2)) *
                sin(dLng / 2) * sin(dLng / 2)
            return r * 2 * atan2(sqrt(a), sqrt(1 - a))
        }
    }
}
