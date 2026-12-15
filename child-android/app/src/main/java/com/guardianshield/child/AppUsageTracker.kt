package com.guardianshield.child

import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import java.util.Calendar

data class AppUsageItem(
    val packageName: String,
    val appName: String,
    val minutesUsed: Int
)

class AppUsageTracker(private val context: Context) {

    private val usageStatsManager =
        context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager

    private val friendlyNames = mapOf(
        "com.snapchat.android" to "Snapchat",
        "com.instagram.android" to "Instagram",
        "com.whatsapp" to "WhatsApp",
        "org.telegram.messenger" to "Telegram",
        "com.google.android.youtube" to "YouTube",
        "com.dts.freefireth" to "Free Fire",
        "com.android.chrome" to "Chrome"
    )

    fun getForegroundPackageName(): String? {
        val endTime = System.currentTimeMillis()
        val beginTime = endTime - 30_000L
        val events = usageStatsManager.queryEvents(beginTime, endTime)
        val event = UsageEvents.Event()
        var latestPkg: String? = null
        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            if (event.eventType == UsageEvents.Event.ACTIVITY_RESUMED) {
                latestPkg = event.packageName
            }
        }
        return latestPkg
    }

    fun collectDailyUsageSummary(): List<AppUsageItem> {
        val cal = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, 0)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val stats = usageStatsManager.queryUsageStats(
            UsageStatsManager.INTERVAL_DAILY,
            cal.timeInMillis,
            System.currentTimeMillis()
        ) ?: return emptyList()

        return stats
            .filter { it.totalTimeInForeground > 60_000L }
            .sortedByDescending { it.totalTimeInForeground }
            .take(15)
            .map { stat ->
                val minutes = (stat.totalTimeInForeground / 60_000L).toInt()
                val label = friendlyNames[stat.packageName]
                    ?: stat.packageName.substringAfterLast('.').replaceFirstChar { it.uppercase() }
                AppUsageItem(stat.packageName, label, minutes)
            }
    }
}
