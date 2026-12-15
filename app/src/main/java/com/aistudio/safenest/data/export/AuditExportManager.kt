package com.aistudio.safenest.data.export

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.net.Uri
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.data.model.SafetyAlert
import java.io.File

object AuditExportManager {

    private fun csvEscape(value: String): String {
        val escaped = value.replace("\"", "\"\"")
        return "\"$escaped\""
    }

    fun buildContactsCsvContent(device: ManagedDevice): String {
        val sb = StringBuilder()
        sb.appendLine("Device,Profile,Contact Name,Phone Number,Status,Category,Call Count,Last Contacted,Notes")
        for (c in device.contacts) {
            sb.append(csvEscape(device.deviceModel)).append(',')
            sb.append(csvEscape(device.profileName)).append(',')
            sb.append(csvEscape(c.name)).append(',')
            sb.append(csvEscape(c.phone)).append(',')
            sb.append(csvEscape(c.trustStatus.label)).append(',')
            sb.append(csvEscape(c.category)).append(',')
            sb.append(c.callCount).append(',')
            sb.append(csvEscape(c.lastContactedLabel)).append(',')
            sb.appendLine(csvEscape(c.riskNote))
        }
        return sb.toString()
    }

    fun buildCallsAndAppsCsvContent(device: ManagedDevice): String {
        val sb = StringBuilder()
        sb.appendLine("Section,Name,Identifier,Status,Metric,Timestamp,Location")
        for (call in device.callLogs) {
            sb.append("CALL_LOG,")
            sb.append(csvEscape(call.displayName)).append(',')
            sb.append(csvEscape(call.phone)).append(',')
            sb.append(csvEscape(if (call.unsaved) "${call.direction} (UNSAVED)" else call.direction)).append(',')
            sb.append(csvEscape("${call.durationSec}s")).append(',')
            sb.append(csvEscape(call.timestampLabel)).append(',')
            sb.appendLine(csvEscape(call.locationLabel))
        }
        for (app in device.apps) {
            sb.append("APP_USAGE,")
            sb.append(csvEscape(app.appName)).append(',')
            sb.append(csvEscape(app.packageName)).append(',')
            sb.append(csvEscape(if (app.blocked) "BLOCKED" else if (app.runningNow) "ACTIVE" else "ALLOWED")).append(',')
            sb.append(csvEscape("${app.minutesUsedToday}/${app.dailyLimitMinutes} min")).append(',')
            sb.append(csvEscape(app.lastActiveLabel)).append(',')
            sb.appendLine(csvEscape(app.category))
        }
        return sb.toString()
    }

    fun writeContactsCsvToUri(context: Context, uri: Uri, device: ManagedDevice): Result<Int> {
        return runCatching {
            val content = buildContactsCsvContent(device)
            context.contentResolver.openOutputStream(uri)?.use { out ->
                out.write(content.toByteArray(Charsets.UTF_8))
                out.flush()
            } ?: error("Unable to open destination file stream")
            device.contacts.size
        }
    }

    fun writeFullAuditCsvToUri(context: Context, uri: Uri, device: ManagedDevice): Result<Int> {
        return runCatching {
            val content = buildCallsAndAppsCsvContent(device)
            context.contentResolver.openOutputStream(uri)?.use { out ->
                out.write(content.toByteArray(Charsets.UTF_8))
                out.flush()
            } ?: error("Unable to open destination file stream")
            device.callLogs.size + device.apps.size
        }
    }

    /**
     * Generates a real, standards-compliant SQLite3 `.db` file containing Contacts, Call Logs,
     * WhatsApp / Message Alerts, App Usage, and GPS Movement Route History, then writes it to the
     * user's chosen download destination URI.
     */
    fun writeWhatsAppAuditSqliteDbToUri(
        context: Context,
        uri: Uri,
        device: ManagedDevice,
        alerts: List<SafetyAlert>
    ): Result<Long> {
        val tempFile = File(context.cacheDir, "controlplus_export_${System.currentTimeMillis()}.db")
        return try {
            if (tempFile.exists()) tempFile.delete()
            val sqlite = SQLiteDatabase.openOrCreateDatabase(tempFile, null)
            try {
                sqlite.beginTransaction()
                sqlite.execSQL(
                    """
                    CREATE TABLE device_profile (
                        id TEXT PRIMARY KEY,
                        profile_name TEXT,
                        phone TEXT,
                        device_model TEXT,
                        active_mode TEXT,
                        battery INTEGER,
                        network_type TEXT,
                        location_label TEXT,
                        lat REAL,
                        lng REAL,
                        exported_at INTEGER
                    );
                    """.trimIndent()
                )
                sqlite.execSQL(
                    """
                    CREATE TABLE contacts (
                        id TEXT PRIMARY KEY,
                        name TEXT,
                        phone TEXT,
                        trust_status TEXT,
                        category TEXT,
                        call_count INTEGER,
                        last_contacted TEXT,
                        risk_note TEXT
                    );
                    """.trimIndent()
                )
                sqlite.execSQL(
                    """
                    CREATE TABLE call_logs (
                        id TEXT PRIMARY KEY,
                        phone TEXT,
                        display_name TEXT,
                        direction TEXT,
                        duration_sec INTEGER,
                        timestamp_label TEXT,
                        unsaved INTEGER,
                        location_label TEXT
                    );
                    """.trimIndent()
                )
                sqlite.execSQL(
                    """
                    CREATE TABLE whatsapp_and_message_audit (
                        id TEXT PRIMARY KEY,
                        device_id TEXT,
                        app_name TEXT,
                        sender TEXT,
                        snippet TEXT,
                        category TEXT,
                        severity TEXT,
                        acknowledged INTEGER
                    );
                    """.trimIndent()
                )
                sqlite.execSQL(
                    """
                    CREATE TABLE app_usage (
                        id TEXT PRIMARY KEY,
                        package_name TEXT,
                        app_name TEXT,
                        category TEXT,
                        minutes_used INTEGER,
                        daily_limit INTEGER,
                        blocked INTEGER,
                        running_now INTEGER,
                        last_active TEXT
                    );
                    """.trimIndent()
                )
                sqlite.execSQL(
                    """
                    CREATE TABLE location_movement (
                        seq INTEGER PRIMARY KEY AUTOINCREMENT,
                        lat REAL,
                        lng REAL,
                        speed_kmh REAL,
                        accuracy INTEGER,
                        label TEXT,
                        timestamp_ms INTEGER
                    );
                    """.trimIndent()
                )

                sqlite.insert("device_profile", null, ContentValues().apply {
                    put("id", device.id)
                    put("profile_name", device.profileName)
                    put("phone", device.phone)
                    put("device_model", device.deviceModel)
                    put("active_mode", device.activeMode.name)
                    put("battery", device.battery)
                    put("network_type", device.networkType)
                    put("location_label", device.locationLabel)
                    put("lat", device.lat)
                    put("lng", device.lng)
                    put("exported_at", System.currentTimeMillis())
                })

                device.contacts.forEach { c ->
                    sqlite.insert("contacts", null, ContentValues().apply {
                        put("id", c.id)
                        put("name", c.name)
                        put("phone", c.phone)
                        put("trust_status", c.trustStatus.wireValue)
                        put("category", c.category)
                        put("call_count", c.callCount)
                        put("last_contacted", c.lastContactedLabel)
                        put("risk_note", c.riskNote)
                    })
                }

                device.callLogs.forEach { call ->
                    sqlite.insert("call_logs", null, ContentValues().apply {
                        put("id", call.id)
                        put("phone", call.phone)
                        put("display_name", call.displayName)
                        put("direction", call.direction)
                        put("duration_sec", call.durationSec)
                        put("timestamp_label", call.timestampLabel)
                        put("unsaved", if (call.unsaved) 1 else 0)
                        put("location_label", call.locationLabel)
                    })
                }

                alerts.filter { it.deviceId == device.id || it.deviceId.isBlank() }.forEach { alert ->
                    sqlite.insert("whatsapp_and_message_audit", null, ContentValues().apply {
                        put("id", alert.id)
                        put("device_id", alert.deviceId)
                        put("app_name", alert.appName)
                        put("sender", alert.sender)
                        put("snippet", alert.snippet)
                        put("category", alert.category)
                        put("severity", alert.severity)
                        put("acknowledged", if (alert.acknowledged) 1 else 0)
                    })
                }

                device.apps.forEach { app ->
                    sqlite.insert("app_usage", null, ContentValues().apply {
                        put("id", app.id)
                        put("package_name", app.packageName)
                        put("app_name", app.appName)
                        put("category", app.category)
                        put("minutes_used", app.minutesUsedToday)
                        put("daily_limit", app.dailyLimitMinutes)
                        put("blocked", if (app.blocked) 1 else 0)
                        put("running_now", if (app.runningNow) 1 else 0)
                        put("last_active", app.lastActiveLabel)
                    })
                }

                device.routeHistory.forEach { pt ->
                    sqlite.insert("location_movement", null, ContentValues().apply {
                        put("lat", pt.lat)
                        put("lng", pt.lng)
                        put("speed_kmh", pt.speedKmh)
                        put("accuracy", pt.accuracy)
                        put("label", pt.label)
                        put("timestamp_ms", pt.timestampMs)
                    })
                }

                sqlite.setTransactionSuccessful()
            } finally {
                sqlite.endTransaction()
                sqlite.close()
            }

            val bytes = tempFile.readBytes()
            context.contentResolver.openOutputStream(uri)?.use { out ->
                out.write(bytes)
                out.flush()
            } ?: error("Unable to open destination .db file stream")
            Result.success(bytes.size.toLong())
        } catch (e: Exception) {
            Result.failure(e)
        } finally {
            tempFile.delete()
            File("${tempFile.absolutePath}-journal").delete()
            File("${tempFile.absolutePath}-wal").delete()
            File("${tempFile.absolutePath}-shm").delete()
        }
    }
}
