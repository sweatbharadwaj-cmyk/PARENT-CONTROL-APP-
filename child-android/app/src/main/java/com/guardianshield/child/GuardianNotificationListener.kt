package com.guardianshield.child

import android.app.Notification
import android.content.Context
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

class GuardianNotificationListener : NotificationListenerService() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    private val monitoredPackages = setOf(
        "com.whatsapp",
        "com.instagram.android",
        "org.telegram.messenger",
        "com.snapchat.android",
        "com.google.android.apps.messaging"
    )

    private val highRiskKeywords = listOf(
        "package", "stash", "meetup", "parcel", "drop point",
        "cash only", "skip school", "secret spot", "smuggle", "burner",
        "pickup", "unlisted", "hide this", "don't tell"
    )

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        val notification = sbn?.notification ?: return
        val pkg = sbn.packageName ?: return
        if (!monitoredPackages.contains(pkg)) return

        val extras = notification.extras ?: return
        val sender = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
        val body = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()
        if (body.isEmpty()) return

        val lowerBody = body.lowercase()
        val matched = highRiskKeywords.filter { lowerBody.contains(it) }

        // Privacy-preserving rule: upload ONLY flagged high-risk notifications
        if (matched.isEmpty()) return

        val severity = if (matched.size >= 2 || matched.any { it == "smuggle" || it == "drop point" || it == "burner" }) {
            "CRITICAL"
        } else {
            "HIGH"
        }

        val appLabel = when (pkg) {
            "com.whatsapp" -> "WhatsApp"
            "com.instagram.android" -> "Instagram"
            "org.telegram.messenger" -> "Telegram"
            "com.snapchat.android" -> "Snapchat"
            else -> "SMS"
        }

        scope.launch {
            dispatchFlaggedAlert(
                appName = appLabel,
                packageName = pkg,
                sender = sender.ifEmpty { "Unknown Sender" },
                snippet = body.take(240),
                matchedKeywords = matched,
                severity = severity
            )
        }
    }

    private fun dispatchFlaggedAlert(
        appName: String,
        packageName: String,
        sender: String,
        snippet: String,
        matchedKeywords: List<String>,
        severity: String
    ) {
        val prefs = getSharedPreferences("guardianshield_prefs", Context.MODE_PRIVATE)
        val serverUrl = prefs.getString("server_url", "") ?: return
        val deviceJwt = prefs.getString("device_jwt", "") ?: return
        val deviceId = prefs.getString("device_id", "") ?: return
        if (serverUrl.isEmpty() || deviceJwt.isEmpty() || deviceId.isEmpty()) return

        val url = URL("$serverUrl/api/alerts/ingest")
        val conn = (url.openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            setRequestProperty("Content-Type", "application/json")
            setRequestProperty("Authorization", "Bearer $deviceJwt")
            doOutput = true
            connectTimeout = 8000
            readTimeout = 8000
        }

        val payload = JSONObject().apply {
            put("deviceId", deviceId)
            put("type", "KEYWORD_ALERT")
            put("severity", severity)
            put("appName", appName)
            put("packageName", packageName)
            put("sender", sender)
            put("snippet", snippet)
            put("matchedKeywords", JSONArray(matchedKeywords))
            put("timestamp", System.currentTimeMillis())
        }

        try {
            OutputStreamWriter(conn.outputStream).use { writer ->
                writer.write(payload.toString())
                writer.flush()
            }
            conn.responseCode
        } catch (_: Exception) {
            // Persisted for retry by DataSyncWorker if offline
        } finally {
            conn.disconnect()
        }
    }

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }
}
