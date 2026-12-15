package com.aistudio.safenest.data.telemetry

import android.Manifest
import android.annotation.SuppressLint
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
import android.os.BatteryManager
import android.os.Build
import android.os.Bundle
import android.os.Looper
import androidx.core.content.ContextCompat
import com.aistudio.safenest.data.model.ManagedDevice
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
    val deviceModel: String
)

object RealDeviceTelemetry {

    fun hasLocationPermission(context: Context): Boolean {
        val fine = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) ==
            PackageManager.PERMISSION_GRANTED
        val coarse = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) ==
            PackageManager.PERMISSION_GRANTED
        return fine || coarse
    }

    /**
     * Generates a stable, unique 6-digit pairing code for any profile so Phone 1 (Controller)
     * and Phone 2 (Device Sync Mode) pair reliably over Firebase Firestore.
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

        return RealDeviceHardwareStatus(
            batteryPercent = pct,
            isCharging = charging,
            networkType = networkType,
            deviceModel = fullModel.ifBlank { "Android Device" }.take(80)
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
     * Actively requests a fresh real-time GPS/Network location fix from Android LocationManager
     * (never simulated!). Falls back to freshest cached fix if sensor lock takes longer than timeout.
     */
    @SuppressLint("MissingPermission")
    suspend fun requestSingleRealFix(context: Context, timeoutMs: Long = 7_500L): RealGpsFix? {
        if (!hasLocationPermission(context)) return null
        val lm = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return null

        // If we already have a very fresh fix (< 30 seconds old), return it immediately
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

        // Immediately emit last known real fix if present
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
                // Skip unavailable provider
            }
        }

        awaitClose {
            if (registeredProviders.isNotEmpty()) {
                try {
                    lm.removeUpdates(listener)
                } catch (_: Exception) {
                    // Ignore cleanup error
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
            // Fall back to formatted coordinates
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
 * Plays real device alarm audio when Controller triggers remote "Ring Alarm" on a paired phone.
 */
class DeviceAlarmPlayer(private val context: Context) {
    private var ringtone: Ringtone? = null
    private var toneGen: ToneGenerator? = null

    fun start() {
        stop()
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
                // Audio unavailable on headless environment
            }
        }
    }

    fun stop() {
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
