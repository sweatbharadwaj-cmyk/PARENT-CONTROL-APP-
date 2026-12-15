package com.guardianshield.child

import android.content.Context
import android.provider.CallLog
import android.provider.ContactsContract
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import org.json.JSONArray
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

class DataSyncWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        val prefs = applicationContext.getSharedPreferences("guardianshield_prefs", Context.MODE_PRIVATE)
        val serverUrl = prefs.getString("server_url", "") ?: return Result.success()
        val deviceJwt = prefs.getString("device_jwt", "") ?: return Result.success()
        val deviceId = prefs.getString("device_id", "") ?: return Result.success()

        if (serverUrl.isEmpty() || deviceJwt.isEmpty() || deviceId.isEmpty()) {
            return Result.success()
        }

        val contacts = readContactsSample()
        val recentCalls = readRecentCallsSample()
        val appUsage = AppUsageTracker(applicationContext).collectDailyUsageSummary()

        val payload = JSONObject().apply {
            put("deviceId", deviceId)
            put("contacts", contacts)
            put("callLogs", recentCalls)
            put("appUsage", JSONArray().apply {
                appUsage.forEach {
                    put(
                        JSONObject()
                            .put("packageName", it.packageName)
                            .put("appName", it.appName)
                            .put("minutesUsed", it.minutesUsed)
                    )
                }
            })
            put("syncedAt", System.currentTimeMillis())
        }

        return try {
            val conn = (URL("$serverUrl/api/devices/$deviceId/sync-metadata").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Authorization", "Bearer $deviceJwt")
                doOutput = true
                connectTimeout = 10_000
                readTimeout = 10_000
            }
            OutputStreamWriter(conn.outputStream).use { it.write(payload.toString()) }
            val code = conn.responseCode
            conn.disconnect()
            if (code in 200..299) Result.success() else Result.retry()
        } catch (_: Exception) {
            Result.retry()
        }
    }

    private fun readContactsSample(): JSONArray {
        val list = JSONArray()
        val cursor = try {
            applicationContext.contentResolver.query(
                ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                arrayOf(
                    ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                    ContactsContract.CommonDataKinds.Phone.NUMBER
                ),
                null,
                null,
                null
            )
        } catch (_: SecurityException) {
            null
        } ?: return list

        cursor.use {
            var count = 0
            while (it.moveToNext() && count < 100) {
                val name = it.getString(0) ?: "Unnamed"
                val phone = it.getString(1) ?: ""
                list.put(JSONObject().put("name", name).put("phone", phone))
                count++
            }
        }
        return list
    }

    private fun readRecentCallsSample(): JSONArray {
        val list = JSONArray()
        val cursor = try {
            applicationContext.contentResolver.query(
                CallLog.Calls.CONTENT_URI,
                arrayOf(
                    CallLog.Calls.NUMBER,
                    CallLog.Calls.CACHED_NAME,
                    CallLog.Calls.TYPE,
                    CallLog.Calls.DURATION,
                    CallLog.Calls.DATE
                ),
                null,
                null,
                "${CallLog.Calls.DATE} DESC"
            )
        } catch (_: SecurityException) {
            null
        } ?: return list

        cursor.use {
            var count = 0
            while (it.moveToNext() && count < 40) {
                val number = it.getString(0) ?: "Unknown"
                val cachedName = it.getString(1) ?: "Unsaved Number"
                val type = it.getInt(2)
                val duration = it.getLong(3)
                val date = it.getLong(4)
                list.put(
                    JSONObject()
                        .put("phone", number)
                        .put("name", cachedName)
                        .put("direction", type)
                        .put("durationSec", duration)
                        .put("timestamp", date)
                )
                count++
            }
        }
        return list
    }
}
