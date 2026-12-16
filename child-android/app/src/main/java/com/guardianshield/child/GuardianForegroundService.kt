package com.guardianshield.child

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.location.Location
import android.media.Ringtone
import android.media.RingtoneManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.BatteryManager
import android.os.Build
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat
import com.google.android.gms.location.FusedLocationProviderClient
import com.google.android.gms.location.LocationCallback
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationResult
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import io.socket.client.Ack
import io.socket.client.IO
import io.socket.client.Socket
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

class GuardianForegroundService : Service() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private lateinit var fusedLocationClient: FusedLocationProviderClient
    private lateinit var appUsageTracker: AppUsageTracker
    private lateinit var devicePolicyManager: DevicePolicyManager
    private lateinit var adminComponent: ComponentName

    private var socket: Socket? = null
    private var activeRingtone: Ringtone? = null
    private var lastLocation: Location? = null
    private var lastTelemetrySentAt = 0L

    private val blockedPackages = mutableSetOf<String>()

    companion object {
        const val CHANNEL_ID = "guardianshield_protection_channel"
        const val NOTIFICATION_ID = 1001
        private const val MIN_DISTANCE_METERS = 1f
        private const val MAX_TELEMETRY_INTERVAL_MS = 15_000L
    }

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        startForeground(NOTIFICATION_ID, buildPersistentNotification())

        fusedLocationClient = LocationServices.getFusedLocationProviderClient(this)
        appUsageTracker = AppUsageTracker(this)
        devicePolicyManager = getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
        adminComponent = ComponentName(this, GuardianDeviceAdmin::class.java)

        connectSocket()
        startLocationUpdates()
        startForegroundAppWatcher()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        stopAlarm()
        socket?.disconnect()
        socket?.off()
        serviceScope.cancel()
        super.onDestroy()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "GuardianShield Family Protection",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Active transparent parental safety monitoring"
                setShowBadge(false)
            }
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(channel)
        }
    }

    private fun buildPersistentNotification(): Notification {
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Device Protected by GuardianShield")
            .setContentText("Location safety, screen time & alert monitoring active")
            .setSmallIcon(android.R.drawable.ic_lock_lock)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }

    private fun connectSocket() {
        val prefs = getSharedPreferences("guardianshield_prefs", Context.MODE_PRIVATE)
        val serverUrl = prefs.getString("server_url", "")?.trim().orEmpty()
        val deviceToken = prefs.getString("device_jwt", "")?.trim().orEmpty()
        val deviceId = prefs.getString("device_id", "")?.trim().orEmpty()
        if (serverUrl.isEmpty() || deviceToken.isEmpty() || deviceId.isEmpty()) return

        val options = IO.Options.builder()
            .setAuth(mapOf("token" to deviceToken, "role" to "child", "deviceId" to deviceId))
            .setReconnection(true)
            .setReconnectionDelay(2000)
            .build()

        socket = IO.socket(serverUrl, options).apply {
            on(Socket.EVENT_CONNECT) {
                emit("child:join", JSONObject().put("deviceId", deviceId))
                emitTelemetry(force = true)
            }

            on("parent:command") { args ->
                if (args.isEmpty()) return@on
                val payload = args[0] as? JSONObject ?: return@on
                val ack = args.lastOrNull() as? Ack
                handleParentCommand(payload, ack)
            }

            on("device:lock") { args ->
                val ack = args.lastOrNull() as? Ack
                executeLockDevice(ack)
            }

            on("device:ring") { args ->
                val ack = args.lastOrNull() as? Ack
                executeRingAlarm(ack)
            }

            on("device:restrictions") { args ->
                val payload = args.firstOrNull() as? JSONObject ?: return@on
                applyRestrictionsPayload(payload)
            }

            on("app:block") { args ->
                val payload = args.firstOrNull() as? JSONObject ?: return@on
                val ack = args.lastOrNull() as? Ack
                val packageName = payload.optString("packageName")
                val blocked = payload.optBoolean("blocked", false)
                val hidden = payload.optBoolean("hidden", false)
                val suspended = payload.optBoolean("suspended", false)
                if (packageName.isNotEmpty()) {
                    if (blocked) blockedPackages.add(packageName) else blockedPackages.remove(packageName)
                    val controller = DeviceOwnerController(applicationContext)
                    if (controller.isDeviceOwner()) {
                        controller.setAppHidden(packageName, hidden)
                        controller.setAppSuspended(packageName, suspended)
                    }
                }
                ack?.call(JSONObject().put("ok", true).put("status", "EXECUTED").put("packageName", packageName))
            }

            connect()
        }
    }

    private fun applyRestrictionsPayload(payload: JSONObject) {
        val stealthHidden = payload.optBoolean("stealthAppHidden", false)
        StealthLauncherHelper.setAppIconHidden(applicationContext, stealthHidden)

        val adminPin = payload.optString("stealthAccessCode", "")
        if (adminPin.isNotEmpty()) {
            getSharedPreferences("guardianshield_prefs", Context.MODE_PRIVATE)
                .edit()
                .putString("parent_admin_pin", adminPin)
                .apply()
        }

        val vpnActive = payload.optBoolean("localDnsVpnActive", true)
        val prefs = getSharedPreferences("guardianshield_prefs", Context.MODE_PRIVATE)
        prefs.edit()
            .putBoolean("vpn_internet_paused", payload.optBoolean("internetPaused", false))
            .putBoolean("vpn_safe_search", payload.optBoolean("safeSearchEnabled", true))
            .putBoolean("vpn_block_social", payload.optBoolean("blockSocialMedia", false))
            .putBoolean("vpn_block_gaming", payload.optBoolean("blockGamingSites", false))
            .putBoolean("vpn_block_video", payload.optBoolean("blockVideoStreams", false))
            .apply()

        val vpnIntent = Intent(applicationContext, LocalDnsVpnService::class.java).apply {
            action = if (vpnActive) LocalDnsVpnService.ACTION_RELOAD_RULES else LocalDnsVpnService.ACTION_STOP
        }
        try {
            startService(vpnIntent)
        } catch (_: Exception) {
        }

        if (payload.optBoolean("autoPauseMedia", false)) {
            ScreenTimeKioskGuard(applicationContext).autoPauseBackgroundMedia()
        }

        val controller = DeviceOwnerController(applicationContext)
        controller.applyHardwareRestrictions(
            disableCamera = payload.optBoolean("cameraDisabled", false),
            disableUsb = payload.optBoolean("usbTransferDisabled", true),
            disableCalls = payload.optBoolean("outgoingCallsDisabled", false),
            disableSms = payload.optBoolean("smsDisabled", false),
            disableFactoryReset = payload.optBoolean("factoryResetDisabled", true),
            disableSafeBoot = payload.optBoolean("safeBootDisabled", true),
            uninstallBlocked = payload.optBoolean("uninstallBlocked", true)
        )
    }

    private fun handleParentCommand(payload: JSONObject, ack: Ack?) {
        val command = payload.optString("command")
        when (command) {
            "LOCK_DEVICE" -> executeLockDevice(ack)
            "UNLOCK_DEVICE" -> {
                ack?.call(JSONObject().put("ok", true).put("status", "DEVICE_UNLOCKED"))
            }
            "RING_ALARM" -> executeRingAlarm(ack)
            "STOP_ALARM" -> {
                stopAlarm()
                ack?.call(JSONObject().put("ok", true).put("status", "ALARM_STOPPED"))
            }
            "BLOCK_APP" -> {
                val pkg = payload.optString("packageName")
                val blocked = payload.optBoolean("blocked", true)
                if (pkg.isNotEmpty()) {
                    if (blocked) blockedPackages.add(pkg) else blockedPackages.remove(pkg)
                }
                ack?.call(JSONObject().put("ok", true).put("status", "APP_POLICY_UPDATED"))
            }
            "REQUEST_GPS_PING" -> {
                try {
                    fusedLocationClient.getCurrentLocation(Priority.PRIORITY_HIGH_ACCURACY, null)
                        .addOnSuccessListener { loc ->
                            if (loc != null) {
                                lastLocation = loc
                            }
                            emitTelemetry(force = true)
                            ack?.call(JSONObject().put("ok", true).put("status", "HIGH_ACCURACY_GPS_PINGED"))
                        }
                } catch (_: SecurityException) {
                    ack?.call(JSONObject().put("ok", false).put("error", "LOCATION_PERMISSION_MISSING"))
                }
            }
            else -> ack?.call(JSONObject().put("ok", false).put("error", "UNSUPPORTED_ON_CHILD"))
        }
    }

    private fun executeLockDevice(ack: Ack?) {
        if (devicePolicyManager.isAdminActive(adminComponent)) {
            devicePolicyManager.lockNow()
            ack?.call(JSONObject().put("ok", true).put("status", "DEVICE_LOCKED"))
        } else {
            ack?.call(JSONObject().put("ok", false).put("error", "DEVICE_ADMIN_NOT_ACTIVE"))
        }
    }

    private fun executeRingAlarm(ack: Ack?) {
        try {
            val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
                ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
            activeRingtone?.stop()
            activeRingtone = RingtoneManager.getRingtone(applicationContext, uri)?.apply {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    isLooping = true
                }
                play()
            }
            ack?.call(JSONObject().put("ok", true).put("status", "ALARM_RINGING"))
        } catch (ex: Exception) {
            ack?.call(JSONObject().put("ok", false).put("error", ex.message ?: "RING_FAILED"))
        }
    }

    private fun stopAlarm() {
        activeRingtone?.stop()
        activeRingtone = null
    }

    private fun startLocationUpdates() {
        val request = LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 5_000L)
            .setMinUpdateIntervalMillis(2_000L)
            .setMinUpdateDistanceMeters(MIN_DISTANCE_METERS)
            .setWaitForAccurateLocation(true)
            .build()

        val callback = object : LocationCallback() {
            override fun onLocationResult(result: LocationResult) {
                val loc = result.lastLocation ?: return
                val movedMeters = lastLocation?.distanceTo(loc) ?: Float.MAX_VALUE
                val elapsed = System.currentTimeMillis() - lastTelemetrySentAt
                if (movedMeters >= MIN_DISTANCE_METERS || elapsed >= MAX_TELEMETRY_INTERVAL_MS) {
                    lastLocation = loc
                    emitTelemetry(force = false)
                }
            }
        }

        try {
            fusedLocationClient.requestLocationUpdates(request, callback, Looper.getMainLooper())
        } catch (_: SecurityException) {
            // Permission will be requested via MainPairingActivity
        }
    }

    private fun startForegroundAppWatcher() {
        serviceScope.launch {
            while (isActive) {
                val activePkg = appUsageTracker.getForegroundPackageName()
                if (activePkg != null && blockedPackages.contains(activePkg)) {
                    val overlayIntent = Intent(applicationContext, AppBlockOverlayActivity::class.java).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
                        putExtra("blocked_package", activePkg)
                    }
                    startActivity(overlayIntent)
                }
                delay(2_500L)
            }
        }
    }

    private fun emitTelemetry(force: Boolean) {
        val now = System.currentTimeMillis()
        if (!force && now - lastTelemetrySentAt < 10_000L) return
        lastTelemetrySentAt = now

        val prefs = getSharedPreferences("guardianshield_prefs", Context.MODE_PRIVATE)
        val deviceId = prefs.getString("device_id", "") ?: ""
        if (deviceId.isEmpty()) return

        val (batteryLevel, isCharging) = readBatteryState()
        val networkType = readNetworkType()
        val activeApp = appUsageTracker.getForegroundPackageName() ?: "com.android.launcher3"
        val usageSummary = appUsageTracker.collectDailyUsageSummary()

        val payload = JSONObject().apply {
            put("deviceId", deviceId)
            put("battery", batteryLevel)
            put("charging", isCharging)
            put("networkType", networkType)
            put("activeApp", activeApp)
            put("timestamp", now)
            lastLocation?.let { loc ->
                put("lat", loc.latitude)
                put("lng", loc.longitude)
                put("accuracy", loc.accuracy)
                put("speedKmh", (loc.speed * 3.6f).coerceAtLeast(0f))
            }
            val appsArray = JSONArray()
            usageSummary.forEach { entry ->
                appsArray.put(
                    JSONObject()
                        .put("packageName", entry.packageName)
                        .put("appName", entry.appName)
                        .put("minutesUsed", entry.minutesUsed)
                )
            }
            put("appUsage", appsArray)
        }

        socket?.emit("telemetry:update", payload)
    }

    private fun readBatteryState(): Pair<Int, Boolean> {
        val intent = registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val level = intent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: 100
        val scale = intent?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
        val status = intent?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
        val isCharging = status == BatteryManager.BATTERY_STATUS_CHARGING ||
            status == BatteryManager.BATTERY_STATUS_FULL
        val pct = if (scale > 0) ((level * 100f) / scale).toInt().coerceIn(0, 100) else 100
        return pct to isCharging
    }

    private fun readNetworkType(): String {
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val network = cm.activeNetwork ?: return "Offline"
        val caps = cm.getNetworkCapabilities(network) ?: return "Offline"
        return when {
            caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "Wi-Fi"
            caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "5G"
            else -> "Online"
        }
    }
}
