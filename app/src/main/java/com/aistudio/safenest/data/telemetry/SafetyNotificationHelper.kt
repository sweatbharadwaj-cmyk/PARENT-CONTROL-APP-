package com.aistudio.safenest.data.telemetry

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import com.aistudio.safenest.R
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.data.model.SafetyAlert
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Real Android System Notification Dispatcher & Native Daily Safety Report Share Helper.
 * Uses only the already-declared POST_NOTIFICATIONS permission (Android 13+) and zero-permission ACTION_SEND.
 */
object SafetyNotificationHelper {

    private const val CHANNEL_ALERTS = "control_plus_safety_alerts"
    private const val CHANNEL_MESSAGES = "control_plus_admin_banners"

    private fun ensureChannels(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
            if (nm.getNotificationChannel(CHANNEL_ALERTS) == null) {
                nm.createNotificationChannel(
                    NotificationChannel(
                        CHANNEL_ALERTS,
                        "Safety & Movement Alerts",
                        NotificationManager.IMPORTANCE_HIGH
                    ).apply {
                        description = "Live SOS, geofence arrival/departure, overspeed, and policy alerts"
                        enableVibration(true)
                    }
                )
            }
            if (nm.getNotificationChannel(CHANNEL_MESSAGES) == null) {
                nm.createNotificationChannel(
                    NotificationChannel(
                        CHANNEL_MESSAGES,
                        "Admin Check-In Banners",
                        NotificationManager.IMPORTANCE_HIGH
                    ).apply {
                        description = "Direct check-in banners sent from Control+ Admin Console"
                        enableVibration(true)
                    }
                )
            }
        }
    }

    fun showAlertNotification(
        context: Context,
        title: String,
        body: String,
        isAdminBanner: Boolean = false,
        notificationId: Int = (System.currentTimeMillis() % 100_000L).toInt()
    ) {
        if (!RealDeviceTelemetry.hasNotificationsPermission(context)) return
        ensureChannels(context)
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        val channelId = if (isAdminBanner) CHANNEL_MESSAGES else CHANNEL_ALERTS
        val notification = NotificationCompat.Builder(context, channelId)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title.take(80))
            .setContentText(body.take(220))
            .setStyle(NotificationCompat.BigTextStyle().bigText(body.take(400)))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .build()
        try {
            nm.notify(notificationId, notification)
        } catch (_: Exception) {
        }
    }

    fun buildDailySafetyReportText(
        device: ManagedDevice,
        alerts: List<SafetyAlert>
    ): String {
        val dateFmt = SimpleDateFormat("dd MMM yyyy, hh:mm a", Locale.getDefault())
        val deviceAlerts = alerts.filter { it.deviceId == device.id }
        val unread = deviceAlerts.count { !it.acknowledged }
        val wellness = RealDeviceTelemetry.computeWellnessScore(device, unread)
        val moveStats = RealDeviceTelemetry.computeMovementSafetyStats(device)
        val trips = RealDeviceTelemetry.computeTripsAndStops(device)
        val topApps = device.apps.sortedByDescending { it.minutesUsedToday }.take(5)

        return buildString {
            appendLine("=== Control+ Daily Safety Report ===")
            appendLine("Generated: ${dateFmt.format(Date())}")
            appendLine("Profile: ${device.profileName} (${device.deviceModel})")
            appendLine("Status: ${if (device.online) "Online" else "Offline"} | Battery: ${device.battery}% (${if (device.charging) "Charging" else "On Battery"}) | Network: ${device.networkType}")
            appendLine("Mode: ${device.activeMode.label} | Screen Locked: ${if (device.screenLocked) "Yes" else "No"}")
            appendLine()
            appendLine("--- Digital Safety & Wellness ---")
            appendLine("Safety Score: ${wellness.safetyScore}/100 | Active Shields: ${wellness.activeShieldCount}")
            appendLine("Screen Time: ${device.totalMinutesUsedToday}m / ${device.dailyScreenTimeLimitMin}m (${wellness.screenUsagePercent}%)")
            appendLine("Top Category: ${wellness.topCategory} | Blocked Apps: ${wellness.blockedAppsCount}")
            if (topApps.isNotEmpty()) {
                appendLine("Top Apps Today:")
                topApps.forEach { app ->
                    val statusTag = if (app.blocked) " [BLOCKED]" else ""
                    appendLine("  • ${app.appName} (${app.category}): ${app.minutesUsedToday}m / ${app.dailyLimitMinutes}m$statusTag")
                }
            }
            appendLine()
            appendLine("--- Movement & Driving Safety ---")
            appendLine("Latest Location: ${device.locationLabel}")
            appendLine("GPS Coordinates: ${String.format(Locale.US, "%.5f", device.lat)}, ${String.format(Locale.US, "%.5f", device.lng)} (±${device.accuracy}m)")
            appendLine("Safe Zone: ${if (device.insideSafeZone) "Inside Safe Perimeter" else "Outside Safe Perimeter"}")
            appendLine("Distance Logged: ${String.format(Locale.US, "%.2f", moveStats.totalDistanceKm)} km | Top Speed: ${String.format(Locale.US, "%.1f", moveStats.maxSpeedKmh)} km/h | Driving Score: ${moveStats.drivingScore}/100")
            appendLine("Overspeed Alerts (>${moveStats.speedLimitKmh} km/h): ${moveStats.overspeedEvents}")
            if (trips.isNotEmpty()) {
                appendLine("Recent Trips & Stops:")
                trips.take(4).forEach { seg ->
                    appendLine("  • ${seg.kindLabel}: ${seg.locationSummary} (${seg.durationMinutes}m, ${String.format(Locale.US, "%.2f", seg.distanceKm)} km)")
                }
            }
            appendLine()
            appendLine("--- Recent Alerts (${deviceAlerts.size} total, $unread unread) ---")
            if (deviceAlerts.isEmpty()) {
                appendLine("  • No alerts logged.")
            } else {
                deviceAlerts.take(5).forEach { a ->
                    appendLine("  • [${a.severity}] ${a.appName}: ${a.snippet}")
                }
            }
        }
    }

    fun shareDailyReport(context: Context, device: ManagedDevice, alerts: List<SafetyAlert>) {
        val text = buildDailySafetyReportText(device, alerts)
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, "Control+ Safety Report — ${device.profileName}")
            putExtra(Intent.EXTRA_TEXT, text)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            val chooser = Intent.createChooser(intent, "Share Safety Report").apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(chooser)
        } catch (_: Exception) {
        }
    }
}
