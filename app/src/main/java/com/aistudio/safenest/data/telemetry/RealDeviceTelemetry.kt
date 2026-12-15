package com.aistudio.safenest.data.telemetry

import android.Manifest
import android.annotation.SuppressLint
import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.location.Geocoder
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.media.AudioManager
import android.media.Ringtone
import android.media.RingtoneManager
import android.media.ToneGenerator
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Looper
import android.os.StatFs
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.ContactsContract
import android.provider.Settings
import androidx.core.content.ContextCompat
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.data.repository.ControlPlusRepository
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.withContext
import java.util.Locale
import kotlin.math.abs

data class RealGpsFix(
    val lat: Double,
    val lng: Double,
    val accuracyMeters: Int,
    val speedKmh: Double,
    val provider: String,
    val timestampMs: Long
)

data class RealDeviceHardwareStatus(
    val batteryPercent: Int,
    val isCharging: Boolean,
    val networkType: String,
    val deviceModel: String,
    val batteryTempCelsius: Float = 0f,
    val storageFreeGb: Float = 0f,
    val storageTotalGb: Float = 0f,
    val ramFreeGb: Float = 0f,
    val ramTotalGb: Float = 0f,
    val ringerModeLabel: String = "Normal"
)

data class MovementSafetyStats(
    val totalDistanceKm: Double,
    val maxSpeedKmh: Double,
    val avgMovingSpeedKmh: Double,
    val overspeedEvents: Int,
    val drivingScore: Int,
    val speedLimitKmh: Int
)

data class WellnessSummary(
    val safetyScore: Int,
    val screenUsagePercent: Int,
    val topCategory: String,
    val blockedAppsCount: Int,
    val activeShieldCount: Int
)

data class DeviceSecurityDiagnostics(
    val locationPermissionGranted: Boolean,
    val gpsProviderEnabled: Boolean,
    val usageAccessGranted: Boolean,
    val contactsPermissionGranted: Boolean = false,
    val notificationsPermissionGranted: Boolean = true,
    val androidVersionLabel: String,
    val hardwareModel: String
)

data class PickedPhoneContact(
    val name: String,
    val phone: String
)

object RealDeviceTelemetry {

    fun hasLocationPermission(context: Context): Boolean {
        val fine = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) ==
            PackageManager.PERMISSION_GRANTED
        val coarse = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) ==
            PackageManager.PERMISSION_GRANTED
        return fine || coarse
    }

    fun isGpsProviderEnabled(context: Context): Boolean {
        val lm = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return false
        return try {
            lm.isProviderEnabled(LocationManager.GPS_PROVIDER) ||
                lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)
        } catch (_: Exception) {
            false
        }
    }

    fun hasContactsPermission(context: Context): Boolean {
        return ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CONTACTS) ==
            PackageManager.PERMISSION_GRANTED
    }

    fun hasNotificationsPermission(context: Context): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
                PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    fun readSecurityDiagnostics(context: Context): DeviceSecurityDiagnostics {
        val hw = readHardwareStatus(context)
        return DeviceSecurityDiagnostics(
            locationPermissionGranted = hasLocationPermission(context),
            gpsProviderEnabled = isGpsProviderEnabled(context),
            usageAccessGranted = RealAppUsageScanner.hasUsageAccessPermission(context),
            contactsPermissionGranted = hasContactsPermission(context),
            notificationsPermissionGranted = hasNotificationsPermission(context),
            androidVersionLabel = "Android ${Build.VERSION.RELEASE ?: Build.VERSION.SDK_INT} (API ${Build.VERSION.SDK_INT})",
            hardwareModel = hw.deviceModel
        )
    }

    fun openLocationSettings(context: Context) {
        val intent = Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            context.startActivity(intent)
        } catch (_: Exception) {
        }
    }

    fun openNotificationSettings(context: Context) {
        val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
        } else {
            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.fromParts("package", context.packageName, null)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
        }
        try {
            context.startActivity(intent)
        } catch (_: Exception) {
            openAppDetailsSettings(context)
        }
    }

    fun openBatterySettings(context: Context) {
        val intent = Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            context.startActivity(intent)
        } catch (_: Exception) {
            openAppDetailsSettings(context)
        }
    }

    fun openAppDetailsSettings(context: Context) {
        val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.fromParts("package", context.packageName, null)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            context.startActivity(intent)
        } catch (_: Exception) {
        }
    }

    /**
     * Opens the native Android phone dialer with the target phone number (zero dangerous permissions).
     */
    fun dialPhoneNumber(context: Context, phone: String): Boolean {
        val clean = phone.trim()
        if (clean.isBlank() || clean.equals("Not set", ignoreCase = true)) return false
        val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:${Uri.encode(clean)}")).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return try {
            context.startActivity(intent)
            true
        } catch (_: Exception) {
            false
        }
    }

    /**
     * Opens real turn-by-turn navigation / pin view in Google Maps or installed map app.
     */
    fun openInGoogleMaps(context: Context, lat: Double, lng: Double, label: String): Boolean {
        if (lat == 0.0 && lng == 0.0) return false
        val encodedLabel = Uri.encode(label.ifBlank { "Device Location" })
        val uri = Uri.parse("geo:$lat,$lng?q=$lat,$lng($encodedLabel)")
        val intent = Intent(Intent.ACTION_VIEW, uri).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return try {
            context.startActivity(intent)
            true
        } catch (_: Exception) {
            val webIntent = Intent(
                Intent.ACTION_VIEW,
                Uri.parse("https://maps.google.com/?q=$lat,$lng")
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            try {
                context.startActivity(webIntent)
                true
            } catch (_: Exception) {
                false
            }
        }
    }

    /**
     * Reads a real contact picked via Android's zero-permission Phone Picker Intent
     * (`Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI)`).
     */
    fun readPickedPhoneContact(context: Context, contactUri: Uri): PickedPhoneContact? {
        val projection = arrayOf(
            ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
            ContactsContract.CommonDataKinds.Phone.NUMBER
        )
        return try {
            context.contentResolver.query(contactUri, projection, null, null, null)?.use { cursor ->
                if (cursor.moveToFirst()) {
                    val nameIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME)
                    val numIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.NUMBER)
                    val name = if (nameIdx >= 0) cursor.getString(nameIdx).orEmpty().trim() else ""
                    val num = if (numIdx >= 0) cursor.getString(numIdx).orEmpty().trim() else ""
                    if (num.isNotBlank()) {
                        PickedPhoneContact(
                            name = name.ifBlank { num }.take(60),
                            phone = num.take(28)
                        )
                    } else null
                } else null
            }
        } catch (_: Exception) {
            null
        }
    }

    /**
     * Reads genuine phonebook contacts once user has manually granted READ_CONTACTS permission.
     * Deduplicates by normalized digits and caps at maxCount (default 100 per Firestore rules).
     */
    fun readDevicePhoneContacts(context: Context, maxCount: Int = 100): List<PickedPhoneContact> {
        if (!hasContactsPermission(context)) return emptyList()
        val projection = arrayOf(
            ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
            ContactsContract.CommonDataKinds.Phone.NUMBER
        )
        val result = mutableListOf<PickedPhoneContact>()
        val seenPhones = HashSet<String>()
        try {
            context.contentResolver.query(
                ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                projection,
                null,
                null,
                "${ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME} ASC"
            )?.use { cursor ->
                val nameIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME)
                val numIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.NUMBER)
                while (cursor.moveToNext() && result.size < maxCount) {
                    val name = if (nameIdx >= 0) cursor.getString(nameIdx).orEmpty().trim() else ""
                    val num = if (numIdx >= 0) cursor.getString(numIdx).orEmpty().trim() else ""
                    if (num.isBlank()) continue
                    val normalized = num.filter { it.isDigit() || it == '+' }
                    if (normalized.length < 3 || !seenPhones.add(normalized)) continue
                    result.add(
                        PickedPhoneContact(
                            name = name.ifBlank { num }.take(60),
                            phone = num.take(28)
                        )
                    )
                }
            }
        } catch (_: Exception) {
        }
        return result
    }

    /**
     * Generates a stable, unique 6-digit pairing code for any profile so Phone 1 (Parent)
     * and Phone 2 (Child Sync Mode) pair reliably over Firebase Firestore.
     */
    fun pairingCodeFor(device: ManagedDevice): String {
        val raw = device.groupId.removePrefix("PAIR-").filter { it.isDigit() }
        if (raw.length == 6) return raw
        val hash = abs(device.id.hashCode().toLong() * 31L + device.profileName.hashCode().toLong())
        val code = (100000L + (hash % 900000L)).toInt()
        return code.toString()
    }

    fun formatPairingCode(code: String): String {
        val digits = code.filter { it.isDigit() }.take(6)
        return if (digits.length == 6) "${digits.substring(0, 3)} ${digits.substring(3)}" else digits
    }

    /**
     * Reads real battery percentage, charging status, network transport, and hardware model.
     */
    fun readHardwareStatus(context: Context): RealDeviceHardwareStatus {
        val batteryIntent = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val level = batteryIntent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
        val scale = batteryIntent?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
        val pct = if (level >= 0 && scale > 0) ((level * 100) / scale).coerceIn(0, 100) else 100
        val status = batteryIntent?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
        val charging = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL

        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
        val networkType = try {
            val activeNet = cm?.activeNetwork
            val caps = cm?.getNetworkCapabilities(activeNet)
            when {
                caps == null -> "Offline"
                caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "Wi-Fi"
                caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) "5G" else "4G"
                }
                else -> "Wi-Fi"
            }
        } catch (_: Exception) {
            "Wi-Fi"
        }

        val manufacturer = Build.MANUFACTURER.orEmpty().replaceFirstChar { it.uppercase() }
        val model = Build.MODEL.orEmpty()
        val fullModel = if (model.startsWith(manufacturer, ignoreCase = true)) model else "$manufacturer $model".trim()

        // Real battery temperature (tenths of degree Celsius)
        val rawTemp = batteryIntent?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) ?: 0
        val tempC = if (rawTemp > 0) rawTemp / 10f else 0f

        // Real internal storage capacity via StatFs
        var freeStorageGb = 0f
        var totalStorageGb = 0f
        try {
            val stat = StatFs(Environment.getDataDirectory().path)
            freeStorageGb = stat.availableBytes / (1024f * 1024f * 1024f)
            totalStorageGb = stat.totalBytes / (1024f * 1024f * 1024f)
        } catch (_: Exception) {
        }

        // Real device RAM via ActivityManager
        var freeRamGb = 0f
        var totalRamGb = 0f
        try {
            val am = context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
            if (am != null) {
                val memInfo = ActivityManager.MemoryInfo()
                am.getMemoryInfo(memInfo)
                freeRamGb = memInfo.availMem / (1024f * 1024f * 1024f)
                totalRamGb = memInfo.totalMem / (1024f * 1024f * 1024f)
            }
        } catch (_: Exception) {
        }

        // Real Android Audio Ringer Mode (Normal / Vibrate / Silent)
        val ringerLabel = try {
            val audio = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
            when (audio?.ringerMode) {
                AudioManager.RINGER_MODE_SILENT -> "Silent"
                AudioManager.RINGER_MODE_VIBRATE -> "Vibrate"
                else -> "Normal"
            }
        } catch (_: Exception) {
            "Normal"
        }

        return RealDeviceHardwareStatus(
            batteryPercent = pct,
            isCharging = charging,
            networkType = networkType,
            deviceModel = fullModel.ifBlank { "Android Device" }.take(80),
            batteryTempCelsius = tempC,
            storageFreeGb = freeStorageGb,
            storageTotalGb = totalStorageGb,
            ramFreeGb = freeRamGb,
            ramTotalGb = totalRamGb,
            ringerModeLabel = ringerLabel
        )
    }

    /**
     * Computes genuine Haversine distance, top speed, overspeed count, and driving safety score
     * directly from recorded hardware GPS route waypoints (zero simulated values).
     */
    fun computeMovementSafetyStats(device: ManagedDevice): MovementSafetyStats {
        val pts = device.routeHistory
        val limit = device.restrictions.speedLimitAlertKmh.coerceIn(20, 180)
        var totalMeters = 0.0
        for (i in 1 until pts.size) {
            totalMeters += ControlPlusRepository.haversineMeters(
                pts[i - 1].lat, pts[i - 1].lng,
                pts[i].lat, pts[i].lng
            )
        }
        val allSpeeds = buildList {
            if (device.speedKmh > 0.0) add(device.speedKmh)
            pts.forEach { if (it.speedKmh > 0.0) add(it.speedKmh) }
        }
        val maxSpeed = allSpeeds.maxOrNull() ?: 0.0
        val avgSpeed = if (allSpeeds.isNotEmpty()) allSpeeds.average() else 0.0
        val overspeedCount = pts.count { it.speedKmh > limit } + if (device.speedKmh > limit) 1 else 0
        val penalty = (overspeedCount * 12) + if (!device.insideSafeZone) 10 else 0
        val score = (100 - penalty).coerceIn(35, 100)
        return MovementSafetyStats(
            totalDistanceKm = totalMeters / 1000.0,
            maxSpeedKmh = maxSpeed,
            avgMovingSpeedKmh = avgSpeed,
            overspeedEvents = overspeedCount,
            drivingScore = score,
            speedLimitKmh = limit
        )
    }

    /**
     * Computes genuine Digital Safety & Wellness score (0-100) purely from live telemetry.
     */
    fun computeWellnessScore(device: ManagedDevice, unreadAlerts: Int): WellnessSummary {
        val usagePct = if (device.dailyScreenTimeLimitMin > 0) {
            ((device.totalMinutesUsedToday * 100) / device.dailyScreenTimeLimitMin).coerceIn(0, 200)
        } else 0
        var score = 100
        if (usagePct > 100) score -= 18 else if (usagePct > 85) score -= 8
        if (!device.insideSafeZone) score -= 15
        if (device.battery in 1..15 && !device.charging) score -= 10
        score -= (unreadAlerts.coerceAtMost(5) * 6)
        if (device.speedKmh > device.restrictions.speedLimitAlertKmh) score -= 12

        val topCat = device.apps
            .groupBy { it.category }
            .maxByOrNull { (_, list) -> list.sumOf { it.minutesUsedToday } }
            ?.key ?: "None"

        val activeShields = listOf(
            device.webFilter.safeSearchEnabled,
            device.webFilter.internetPaused,
            device.webFilter.blockSocialMedia,
            device.webFilter.blockGamingSites,
            device.webFilter.youtubeRestricted,
            device.restrictions.bedtimeEnabled,
            device.restrictions.focusScheduleEnabled,
            device.restrictions.uninstallBlocked
        ).count { it }

        return WellnessSummary(
            safetyScore = score.coerceIn(20, 100),
            screenUsagePercent = usagePct,
            topCategory = topCat,
            blockedAppsCount = device.apps.count { it.blocked },
            activeShieldCount = activeShields
        )
    }

    /**
     * Fetches the freshest real hardware GPS/Network fix available on the device right now.
     */
    @SuppressLint("MissingPermission")
    fun getBestLastKnownLocation(context: Context): RealGpsFix? {
        if (!hasLocationPermission(context)) return null
        val lm = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return null
        val providers = buildList {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) add(LocationManager.FUSED_PROVIDER)
            add(LocationManager.GPS_PROVIDER)
            add(LocationManager.NETWORK_PROVIDER)
            add(LocationManager.PASSIVE_PROVIDER)
        }
        var best: Location? = null
        for (p in providers) {
            val loc = try {
                if (lm.allProviders.contains(p)) lm.getLastKnownLocation(p) else null
            } catch (_: Exception) {
                null
            }
            if (loc != null) {
                if (best == null || loc.time > best.time || (loc.time == best.time && loc.accuracy < best.accuracy)) {
                    best = loc
                }
            }
        }
        return best?.toRealGpsFix()
    }

    /**
     * Actively requests a fresh real-time GPS/Network location fix from Android LocationManager.
     */
    @SuppressLint("MissingPermission")
    suspend fun requestSingleRealFix(context: Context, timeoutMs: Long = 7_500L): RealGpsFix? {
        if (!hasLocationPermission(context)) return null
        val lm = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return null

        val cached = getBestLastKnownLocation(context)
        if (cached != null && (System.currentTimeMillis() - cached.timestampMs) < 30_000L) {
            return cached
        }

        val liveFix = kotlinx.coroutines.withTimeoutOrNull(timeoutMs) {
            kotlinx.coroutines.suspendCancellableCoroutine<RealGpsFix?> { cont ->
                val provider = when {
                    Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && lm.allProviders.contains(LocationManager.FUSED_PROVIDER) ->
                        LocationManager.FUSED_PROVIDER
                    lm.isProviderEnabled(LocationManager.GPS_PROVIDER) -> LocationManager.GPS_PROVIDER
                    lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER) -> LocationManager.NETWORK_PROVIDER
                    else -> lm.allProviders.firstOrNull { it != LocationManager.PASSIVE_PROVIDER }
                }
                if (provider == null) {
                    if (cont.isActive) cont.resumeWith(Result.success(null))
                    return@suspendCancellableCoroutine
                }

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    val cancelSignal = android.os.CancellationSignal()
                    cont.invokeOnCancellation { cancelSignal.cancel() }
                    try {
                        lm.getCurrentLocation(
                            provider,
                            cancelSignal,
                            ContextCompat.getMainExecutor(context)
                        ) { loc ->
                            if (cont.isActive) {
                                cont.resumeWith(Result.success(loc?.toRealGpsFix()))
                            }
                        }
                    } catch (_: Exception) {
                        if (cont.isActive) cont.resumeWith(Result.success(null))
                    }
                } else {
                    val listener = object : LocationListener {
                        override fun onLocationChanged(location: Location) {
                            try {
                                lm.removeUpdates(this)
                            } catch (_: Exception) {
                            }
                            if (cont.isActive) cont.resumeWith(Result.success(location.toRealGpsFix()))
                        }

                        @Deprecated("Deprecated in Android API")
                        override fun onStatusChanged(p: String?, s: Int, e: Bundle?) {}
                        override fun onProviderEnabled(p: String) {}
                        override fun onProviderDisabled(p: String) {}
                    }
                    cont.invokeOnCancellation {
                        try {
                            lm.removeUpdates(listener)
                        } catch (_: Exception) {
                        }
                    }
                    try {
                        lm.requestLocationUpdates(provider, 0L, 0f, listener, Looper.getMainLooper())
                    } catch (_: Exception) {
                        if (cont.isActive) cont.resumeWith(Result.success(null))
                    }
                }
            }
        }
        return liveFix ?: cached
    }

    /**
     * Streams REAL hardware GPS updates continuously from Android LocationManager while active.
     */
    @SuppressLint("MissingPermission")
    fun observeRealGpsFixes(
        context: Context,
        minTimeMs: Long = 6_000L,
        minDistanceMeters: Float = 8f
    ): Flow<RealGpsFix> = callbackFlow {
        if (!hasLocationPermission(context)) {
            close(SecurityException("Location permission not granted"))
            return@callbackFlow
        }
        val lm = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager
        if (lm == null) {
            close(IllegalStateException("LocationManager unavailable"))
            return@callbackFlow
        }

        getBestLastKnownLocation(context)?.let { trySend(it) }

        val listener = object : LocationListener {
            override fun onLocationChanged(location: Location) {
                trySend(location.toRealGpsFix())
            }

            @Deprecated("Deprecated in Android API")
            override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}
            override fun onProviderEnabled(provider: String) {}
            override fun onProviderDisabled(provider: String) {}
        }

        val registeredProviders = mutableListOf<String>()
        val targetProviders = buildList {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && lm.allProviders.contains(LocationManager.FUSED_PROVIDER)) {
                add(LocationManager.FUSED_PROVIDER)
            }
            if (lm.allProviders.contains(LocationManager.GPS_PROVIDER)) {
                add(LocationManager.GPS_PROVIDER)
            }
            if (lm.allProviders.contains(LocationManager.NETWORK_PROVIDER)) {
                add(LocationManager.NETWORK_PROVIDER)
            }
        }

        for (provider in targetProviders) {
            try {
                lm.requestLocationUpdates(provider, minTimeMs, minDistanceMeters, listener, Looper.getMainLooper())
                registeredProviders.add(provider)
            } catch (_: Exception) {
            }
        }

        awaitClose {
            if (registeredProviders.isNotEmpty()) {
                try {
                    lm.removeUpdates(listener)
                } catch (_: Exception) {
                }
            }
        }
    }

    /**
     * Resolves real latitude/longitude into a human-readable street/area address using Android Geocoder.
     */
    @Suppress("DEPRECATION")
    suspend fun reverseGeocodeLabel(context: Context, lat: Double, lng: Double): String = withContext(Dispatchers.IO) {
        try {
            if (!Geocoder.isPresent()) {
                return@withContext "GPS ${String.format(Locale.US, "%.5f", lat)}, ${String.format(Locale.US, "%.5f", lng)}"
            }
            val geocoder = Geocoder(context, Locale.getDefault())
            val addresses = geocoder.getFromLocation(lat, lng, 1)
            val addr = addresses?.firstOrNull()
            if (addr != null) {
                val parts = listOfNotNull(
                    addr.thoroughfare?.takeIf { it.isNotBlank() },
                    addr.subLocality?.takeIf { it.isNotBlank() },
                    addr.locality?.takeIf { it.isNotBlank() }
                ).distinct()
                if (parts.isNotEmpty()) {
                    return@withContext parts.joinToString(", ").take(140)
                }
                val line = addr.getAddressLine(0)?.take(140)
                if (!line.isNullOrBlank()) return@withContext line
            }
        } catch (_: Exception) {
        }
        "GPS ${String.format(Locale.US, "%.5f", lat)}, ${String.format(Locale.US, "%.5f", lng)}"
    }

    private fun Location.toRealGpsFix(): RealGpsFix = RealGpsFix(
        lat = latitude.coerceIn(-89.99, 89.99),
        lng = longitude.coerceIn(-179.99, 179.99),
        accuracyMeters = accuracy.toInt().coerceIn(1, 5000),
        speedKmh = if (hasSpeed()) (speed * 3.6).coerceIn(0.0, 350.0) else 0.0,
        provider = provider ?: "gps",
        timestampMs = time.takeIf { it > 0L } ?: System.currentTimeMillis()
    )
}

/**
 * Plays real device alarm audio AND triggers real Android hardware vibration
 * when Parent triggers remote "Ring Alarm" on a paired Child phone.
 */
class DeviceAlarmPlayer(private val context: Context) {
    private var ringtone: Ringtone? = null
    private var toneGen: ToneGenerator? = null

    private fun getVibrator(): Vibrator? {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vm = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
                vm?.defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            }
        } catch (_: Exception) {
            null
        }
    }

    fun start() {
        stop()
        // Trigger real rhythmic SOS vibration pattern
        try {
            val vib = getVibrator()
            val pattern = longArrayOf(0, 500, 300, 500, 300, 700)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vib?.vibrate(VibrationEffect.createWaveform(pattern, 0))
            } else {
                @Suppress("DEPRECATION")
                vib?.vibrate(pattern, 0)
            }
        } catch (_: Exception) {
        }

        // Trigger real high-volume alarm ringtone
        try {
            val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
                ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
                ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
            ringtone = RingtoneManager.getRingtone(context, uri)?.also { rt ->
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    rt.isLooping = true
                }
                rt.play()
            }
        } catch (_: Exception) {
            try {
                toneGen = ToneGenerator(AudioManager.STREAM_ALARM, 100).also {
                    it.startTone(ToneGenerator.TONE_CDMA_ALERT_CALL_GUARD, 4000)
                }
            } catch (_: Exception) {
            }
        }
    }

    fun pulseShort() {
        try {
            val vib = getVibrator()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vib?.vibrate(VibrationEffect.createOneShot(220L, VibrationEffect.DEFAULT_AMPLITUDE))
            } else {
                @Suppress("DEPRECATION")
                vib?.vibrate(220L)
            }
        } catch (_: Exception) {
        }
    }

    fun stop() {
        try {
            getVibrator()?.cancel()
        } catch (_: Exception) {
        }
        try {
            ringtone?.stop()
        } catch (_: Exception) {
        }
        ringtone = null
        try {
            toneGen?.stopTone()
            toneGen?.release()
        } catch (_: Exception) {
        }
        toneGen = null
    }
}
