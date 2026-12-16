package com.guardianshield.child

import android.Manifest
import android.app.Activity
import android.app.AppOpsManager
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.net.VpnService
import android.os.Build
import android.os.Bundle
import android.os.Process
import android.provider.Settings
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit

class MainPairingActivity : AppCompatActivity() {

    private val activityScope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    private lateinit var tvStatusSummary: TextView
    private lateinit var tvPermissionChecklist: TextView
    private lateinit var layoutPairingForm: LinearLayout
    private lateinit var layoutActiveDashboard: LinearLayout
    private lateinit var layoutAdminReset: LinearLayout
    private lateinit var tvPairedInfo: TextView

    private val runtimePermLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        val grantedCount = grants.values.count { it }
        Toast.makeText(
            this,
            "Granted $grantedCount permission(s). Enable Background GPS ('Allow all the time') if prompted.",
            Toast.LENGTH_LONG
        ).show()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            requestBackgroundLocationIfNeeded()
        }
        refreshPermissionChecklist()
    }

    private val vpnConsentLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            startLocalDnsVpnService()
            Toast.makeText(this, "Acutis Local DNS Firewall started.", Toast.LENGTH_SHORT).show()
        } else {
            Toast.makeText(this, "VPN firewall consent was declined.", Toast.LENGTH_SHORT).show()
        }
        refreshPermissionChecklist()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main_pairing)

        tvStatusSummary = findViewById(R.id.tvStatusSummary)
        tvPermissionChecklist = findViewById(R.id.tvPermissionChecklist)
        layoutPairingForm = findViewById(R.id.layoutPairingForm)
        layoutActiveDashboard = findViewById(R.id.layoutActiveDashboard)
        layoutAdminReset = findViewById(R.id.layoutAdminReset)
        tvPairedInfo = findViewById(R.id.tvPairedInfo)

        val prefs = getSharedPreferences("guardianshield_prefs", Context.MODE_PRIVATE)
        val etServerUrl = findViewById<EditText>(R.id.etServerUrl)
        val savedUrl = prefs.getString("server_url", "").orEmpty()
        etServerUrl.setText(
            savedUrl.ifEmpty { "https://ais-pre-uqh3te7idheqjgcbao4raf-706008723861.asia-east1.run.app" }
        )

        findViewById<Button>(R.id.btnPairDevice).setOnClickListener {
            pairWithServer()
        }
        findViewById<Button>(R.id.btnSendSos).setOnClickListener {
            sendEmergencySos()
        }
        findViewById<Button>(R.id.btnSyncNow).setOnClickListener {
            WorkManager.getInstance(this).enqueue(OneTimeWorkRequestBuilder<DataSyncWorker>().build())
            Toast.makeText(this, "Syncing contacts, call logs & app usage...", Toast.LENGTH_SHORT).show()
        }

        findViewById<Button>(R.id.btnGrantRuntimePerms).setOnClickListener {
            requestCoreRuntimePermissions()
        }
        findViewById<Button>(R.id.btnUsageAccess).setOnClickListener {
            openUsageStatsSettings()
        }
        findViewById<Button>(R.id.btnOverlayPerm).setOnClickListener {
            openOverlaySettings()
        }
        findViewById<Button>(R.id.btnNotificationAccess).setOnClickListener {
            openNotificationAccessSettings()
        }
        findViewById<Button>(R.id.btnDeviceAdmin).setOnClickListener {
            requestDeviceAdminActivation()
        }
        findViewById<Button>(R.id.btnEnableVpnFirewall).setOnClickListener {
            requestAndStartLocalVpn()
        }
        findViewById<Button>(R.id.btnUnpairWithPin).setOnClickListener {
            val entered = findViewById<EditText>(R.id.etVerifyPin).text.toString()
            if (verifyParentPinForAdmin(entered)) {
                prefs.edit()
                    .remove("device_jwt")
                    .remove("device_id")
                    .apply()
                stopService(Intent(this, GuardianForegroundService::class.java))
                stopService(Intent(this, LocalDnsVpnService::class.java).apply {
                    action = LocalDnsVpnService.ACTION_STOP
                })
                refreshUiState()
                Toast.makeText(this, "Admin PIN verified — device unpaired.", Toast.LENGTH_SHORT).show()
            } else {
                Toast.makeText(this, "Invalid Parent Admin PIN.", Toast.LENGTH_SHORT).show()
            }
        }

        refreshUiState()
        refreshPermissionChecklist()
        if (!prefs.getString("device_jwt", "").isNullOrEmpty() &&
            !prefs.getString("device_id", "").isNullOrEmpty()
        ) {
            startProtectionPipeline()
        }
    }

    override fun onResume() {
        super.onResume()
        refreshUiState()
        refreshPermissionChecklist()
    }

    private fun refreshPermissionChecklist() {
        val gpsOk = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        val bgGpsOk = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED
        } else true
        val usageOk = hasUsageStatsPermission()
        val overlayOk = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) Settings.canDrawOverlays(this) else true
        val notifOk = NotificationManagerCompat.getEnabledListenerPackages(this).contains(packageName)
        val dpm = getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
        val adminOk = dpm.isAdminActive(ComponentName(this, GuardianDeviceAdmin::class.java))
        val vpnOk = VpnService.prepare(this) == null

        fun mark(ok: Boolean) = if (ok) "READY" else "PENDING"

        tvPermissionChecklist.text = buildString {
            appendLine("GPS Location: ${mark(gpsOk)}  ·  Background GPS: ${mark(bgGpsOk)}")
            appendLine("Usage Stats: ${mark(usageOk)}  ·  Display Overlay: ${mark(overlayOk)}")
            appendLine("Notification Scan: ${mark(notifOk)}  ·  Device Admin: ${mark(adminOk)}")
            append("Acutis Local DNS VPN: ${mark(vpnOk)}")
        }
    }

    private fun hasUsageStatsPermission(): Boolean {
        val appOps = getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            appOps.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), packageName)
        } else {
            @Suppress("DEPRECATION")
            appOps.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), packageName)
        }
        return mode == AppOpsManager.MODE_ALLOWED
    }

    private fun requestAndStartLocalVpn() {
        val prep = VpnService.prepare(this)
        if (prep != null) {
            vpnConsentLauncher.launch(prep)
        } else {
            startLocalDnsVpnService()
            Toast.makeText(this, "Acutis Local DNS Firewall active.", Toast.LENGTH_SHORT).show()
            refreshPermissionChecklist()
        }
    }

    private fun startLocalDnsVpnService() {
        val intent = Intent(this, LocalDnsVpnService::class.java).apply {
            action = LocalDnsVpnService.ACTION_START
        }
        startService(intent)
    }

    private fun refreshUiState() {
        val prefs = getSharedPreferences("guardianshield_prefs", Context.MODE_PRIVATE)
        val token = prefs.getString("device_jwt", "").orEmpty()
        val deviceId = prefs.getString("device_id", "").orEmpty()
        val childName = prefs.getString("child_name", "Child Device").orEmpty()
        val serverUrl = prefs.getString("server_url", "").orEmpty()
        val isPaired = token.isNotEmpty() && deviceId.isNotEmpty()

        layoutPairingForm.visibility = if (isPaired) View.GONE else View.VISIBLE
        layoutActiveDashboard.visibility = if (isPaired) View.VISIBLE else View.GONE
        layoutAdminReset.visibility = if (isPaired) View.VISIBLE else View.GONE

        if (isPaired) {
            tvStatusSummary.text = "Connected to $serverUrl · Background protection active"
            tvPairedInfo.text = "Protected Child: $childName ($deviceId)"
        } else {
            tvStatusSummary.text =
                "Not paired yet. Register Parent account on web first, then sign in here."
        }
    }

    private fun pairWithServer() {
        val serverUrl = findViewById<EditText>(R.id.etServerUrl).text.toString().trim().trimEnd('/')
        val identifier = findViewById<EditText>(R.id.etParentIdentifier).text.toString().trim()
        val password = findViewById<EditText>(R.id.etParentPassword).text.toString()
        val childName = findViewById<EditText>(R.id.etChildName).text.toString().trim()
        val childPhone = findViewById<EditText>(R.id.etChildPhone).text.toString().trim()
        val pairingCode = findViewById<EditText>(R.id.etPairingCode).text.toString().trim().uppercase()
        val adminPin = findViewById<EditText>(R.id.etAdminPin).text.toString().trim().ifEmpty { "2468" }

        if (!serverUrl.startsWith("https://")) {
            Toast.makeText(this, "Enter a valid HTTPS Server URL.", Toast.LENGTH_LONG).show()
            return
        }
        if (identifier.isEmpty() || password.length < 6 || childName.length < 2 || childPhone.isEmpty()) {
            Toast.makeText(this, "Fill in Parent credentials, Child Name, and Mobile Number.", Toast.LENGTH_LONG).show()
            return
        }

        val btn = findViewById<Button>(R.id.btnPairDevice)
        btn.isEnabled = false
        tvStatusSummary.text = "Authenticating & pairing with server..."

        activityScope.launch {
            val result = withContext(Dispatchers.IO) {
                try {
                    val loginBody = JSONObject()
                        .put("identifier", identifier)
                        .put("password", password)
                    val loginResp = postJson("$serverUrl/api/auth/login", loginBody, null)
                    if (!loginResp.optBoolean("ok", false)) {
                        return@withContext Pair(false, loginResp.optString("error", "Parent login failed"))
                    }
                    val token = loginResp.optString("token")
                    if (token.isEmpty()) {
                        return@withContext Pair(false, "Server did not return auth token")
                    }

                    val pairBody = JSONObject()
                        .put("code", pairingCode.ifEmpty { "GRP-FAM101" })
                        .put("childName", childName)
                        .put("phone", childPhone)
                        .put("deviceModel", "${Build.MANUFACTURER} ${Build.MODEL}")
                    val pairResp = postJson("$serverUrl/api/fleet/pair", pairBody, token)
                    if (!pairResp.optBoolean("ok", false)) {
                        return@withContext Pair(false, pairResp.optString("error", "Pairing failed"))
                    }

                    val deviceObj = pairResp.optJSONObject("device")
                    val deviceId = deviceObj?.optString("id").orEmpty()
                    if (deviceId.isEmpty()) {
                        return@withContext Pair(false, "Invalid device payload from server")
                    }

                    getSharedPreferences("guardianshield_prefs", Context.MODE_PRIVATE).edit()
                        .putString("server_url", serverUrl)
                        .putString("device_jwt", token)
                        .putString("device_id", deviceId)
                        .putString("child_name", childName)
                        .putString("parent_admin_pin", adminPin)
                        .apply()

                    Pair(true, deviceId)
                } catch (ex: Exception) {
                    Pair(false, ex.message ?: "Network error")
                }
            }

            btn.isEnabled = true
            if (result.first) {
                startProtectionPipeline()
                refreshUiState()
                Toast.makeText(this@MainPairingActivity, "Paired as ${result.second}", Toast.LENGTH_LONG).show()
            } else {
                tvStatusSummary.text = "Pairing failed: ${result.second}"
                Toast.makeText(this@MainPairingActivity, result.second, Toast.LENGTH_LONG).show()
            }
        }
    }

    private fun sendEmergencySos() {
        val prefs = getSharedPreferences("guardianshield_prefs", Context.MODE_PRIVATE)
        val serverUrl = prefs.getString("server_url", "").orEmpty()
        val token = prefs.getString("device_jwt", "").orEmpty()
        val deviceId = prefs.getString("device_id", "").orEmpty()
        val childName = prefs.getString("child_name", "Child").orEmpty()
        if (serverUrl.isEmpty() || token.isEmpty() || deviceId.isEmpty()) return

        activityScope.launch {
            val ok = withContext(Dispatchers.IO) {
                try {
                    val body = JSONObject().put("note", "Emergency SOS pressed on $childName's Android device")
                    val resp = postJson("$serverUrl/api/devices/$deviceId/sos", body, token)
                    resp.optBoolean("ok", false)
                } catch (_: Exception) {
                    false
                }
            }
            Toast.makeText(
                this@MainPairingActivity,
                if (ok) "Emergency SOS sent to Parent Console!" else "Failed to send SOS — check internet.",
                Toast.LENGTH_LONG
            ).show()
        }
    }

    private fun postJson(urlStr: String, body: JSONObject, bearerToken: String?): JSONObject {
        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            setRequestProperty("Content-Type", "application/json")
            if (!bearerToken.isNullOrEmpty()) {
                setRequestProperty("Authorization", "Bearer $bearerToken")
            }
            doOutput = true
            connectTimeout = 12_000
            readTimeout = 12_000
        }
        return try {
            OutputStreamWriter(conn.outputStream).use { it.write(body.toString()) }
            val stream = if (conn.responseCode in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.let { BufferedReader(InputStreamReader(it)).readText() }?.trim().orEmpty()
            if (text.startsWith("{")) JSONObject(text)
            else JSONObject().put("ok", false).put("error", "HTTP ${conn.responseCode}: ${text.take(120)}")
        } finally {
            conn.disconnect()
        }
    }

    private fun requestCoreRuntimePermissions() {
        val perms = mutableListOf(
            Manifest.permission.ACCESS_FINE_LOCATION,
            Manifest.permission.ACCESS_COARSE_LOCATION,
            Manifest.permission.READ_CONTACTS,
            Manifest.permission.READ_CALL_LOG,
            Manifest.permission.READ_SMS,
            Manifest.permission.READ_PHONE_STATE
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            perms.add(Manifest.permission.POST_NOTIFICATIONS)
        }
        runtimePermLauncher.launch(perms.toTypedArray())
    }

    private fun requestBackgroundLocationIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            requestPermissions(arrayOf(Manifest.permission.ACCESS_BACKGROUND_LOCATION), 202)
        }
    }

    fun requestDeviceAdminActivation() {
        val adminComponent = ComponentName(this, GuardianDeviceAdmin::class.java)
        val intent = Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN).apply {
            putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, adminComponent)
            putExtra(
                DevicePolicyManager.EXTRA_ADD_EXPLANATION,
                "Allows Control+ Parent Console to lock the device remotely and protect against unauthorized uninstall."
            )
        }
        startActivity(intent)
    }

    fun openUsageStatsSettings() {
        startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
    }

    fun openOverlaySettings() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(this)) {
            startActivity(
                Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:$packageName")
                )
            )
        } else {
            Toast.makeText(this, "Overlay permission already enabled.", Toast.LENGTH_SHORT).show()
        }
    }

    fun openNotificationAccessSettings() {
        startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
    }

    fun verifyParentPinForAdmin(enteredPin: String): Boolean {
        val prefs = getSharedPreferences("guardianshield_prefs", Context.MODE_PRIVATE)
        val savedPin = prefs.getString("parent_admin_pin", "2468") ?: "2468"
        return enteredPin.trim() == savedPin
    }

    fun startProtectionPipeline() {
        ContextCompat.startForegroundService(
            this,
            Intent(this, GuardianForegroundService::class.java)
        )
        if (VpnService.prepare(this) == null) {
            startLocalDnsVpnService()
        }
        val syncRequest = PeriodicWorkRequestBuilder<DataSyncWorker>(15, TimeUnit.MINUTES).build()
        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
            "guardianshield_periodic_sync",
            ExistingPeriodicWorkPolicy.UPDATE,
            syncRequest
        )
    }

    override fun onDestroy() {
        activityScope.cancel()
        super.onDestroy()
    }
}
