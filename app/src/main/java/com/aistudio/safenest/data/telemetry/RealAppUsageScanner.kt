package com.aistudio.safenest.data.telemetry

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import android.os.Process
import android.provider.Settings
import com.aistudio.safenest.data.model.AppUsageEntry
import com.aistudio.safenest.data.model.WebFilterPolicy
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

data class RealAppScanResult(
    val usageAccessGranted: Boolean,
    val foregroundAppName: String,
    val foregroundPackageName: String,
    val apps: List<AppUsageEntry>,
    val totalMinutesToday: Int,
    val blockedViolationApp: AppUsageEntry?,
    val newlyInstalledApps: List<NewlyInstalledAppInfo> = emptyList()
)

data class DailyScreenTimePoint(
    val dayLabel: String,
    val minutes: Int,
    val isToday: Boolean
)

data class NewlyInstalledAppInfo(
    val appName: String,
    val packageName: String,
    val category: String,
    val installedAgoLabel: String
)

data class ScreenTimeWeeklyReport(
    val usageAccessGranted: Boolean,
    val dailyPoints: List<DailyScreenTimePoint>,
    val weeklyTotalMinutes: Int,
    val dailyAverageMinutes: Int,
    val screenPickupsToday: Int,
    val appLaunchesToday: Int,
    val peakHourLabel: String,
    val newlyInstalledApps: List<NewlyInstalledAppInfo>
)

data class DomainSafetyResult(
    val allowed: Boolean,
    val normalizedHost: String,
    val reason: String
)

/**
 * Real Android OS Screen-Time, Installed App Scanner, Acutis-Style DNS/Web Filter Evaluator,
 * and Watch-Keyword Engine (ZERO mock apps or hardcoded usage counters).
 */
object RealAppUsageScanner {

    fun hasUsageAccessPermission(context: Context): Boolean {
        val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as? AppOpsManager ?: return false
        val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            appOps.unsafeCheckOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.packageName
            )
        } else {
            @Suppress("DEPRECATION")
            appOps.checkOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.packageName
            )
        }
        return mode == AppOpsManager.MODE_ALLOWED
    }

    fun openUsageAccessSettings(context: Context) {
        val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            context.startActivity(intent)
        } catch (_: Exception) {
            val fallback = Intent(Settings.ACTION_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            try {
                context.startActivity(fallback)
            } catch (_: Exception) {
            }
        }
    }

    /**
     * Reads REAL installed launchable apps via PackageManager (<queries> compliant) and
     * merges REAL today's screen-time minutes + active foreground app from UsageStatsManager.
     */
    suspend fun scanDeviceAppsAndUsage(
        context: Context,
        existingRules: List<AppUsageEntry>
    ): RealAppScanResult = withContext(Dispatchers.IO) {
        val pm = context.packageManager
        val hasUsage = hasUsageAccessPermission(context)
        val existingByPkg = existingRules.associateBy { it.packageName }
        val existingByName = existingRules.associateBy { it.appName.lowercase(Locale.ROOT) }

        val usageByPackage = mutableMapOf<String, Pair<Int, Long>>()
        var foregroundPkg = context.packageName
        var foregroundAppName = "Control+"

        if (hasUsage) {
            try {
                val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager
                if (usm != null) {
                    val now = System.currentTimeMillis()
                    val cal = Calendar.getInstance().apply {
                        set(Calendar.HOUR_OF_DAY, 0)
                        set(Calendar.MINUTE, 0)
                        set(Calendar.SECOND, 0)
                        set(Calendar.MILLISECOND, 0)
                    }
                    val startOfDay = cal.timeInMillis
                    val stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, startOfDay, now).orEmpty()
                    for (s in stats) {
                        val pkg = s.packageName ?: continue
                        val mins = (s.totalTimeInForeground / 60_000L).toInt().coerceAtLeast(0)
                        val prev = usageByPackage[pkg]
                        val mergedMins = maxOf(prev?.first ?: 0, mins)
                        val mergedLast = maxOf(prev?.second ?: 0L, s.lastTimeUsed)
                        usageByPackage[pkg] = mergedMins to mergedLast
                    }

                    // Determine the real latest foreground app from UsageEvents over the last 15 minutes
                    val events = usm.queryEvents(now - 15 * 60_000L, now)
                    val ev = UsageEvents.Event()
                    var latestTs = 0L
                    while (events.hasNextEvent()) {
                        events.getNextEvent(ev)
                        val isResumed = ev.eventType == UsageEvents.Event.ACTIVITY_RESUMED ||
                            (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q && ev.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND)
                        if (isResumed && ev.timeStamp >= latestTs && !ev.packageName.isNullOrBlank()) {
                            latestTs = ev.timeStamp
                            foregroundPkg = ev.packageName
                        }
                    }
                }
            } catch (_: Exception) {
            }
        }

        // Query real launchable apps using Play-compliant ACTION_MAIN/CATEGORY_LAUNCHER filter
        val launcherIntent = Intent(Intent.ACTION_MAIN, null).apply {
            addCategory(Intent.CATEGORY_LAUNCHER)
        }
        val resolvedActivities = try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pm.queryIntentActivities(launcherIntent, PackageManager.ResolveInfoFlags.of(0L))
            } else {
                @Suppress("DEPRECATION")
                pm.queryIntentActivities(launcherIntent, 0)
            }
        } catch (_: Exception) {
            emptyList()
        }

        val timeFmt = SimpleDateFormat("hh:mm a", Locale.getDefault())
        val scannedByPkg = linkedMapOf<String, AppUsageEntry>()

        for (ri in resolvedActivities) {
            val appInfo = ri.activityInfo?.applicationInfo ?: continue
            val pkg = appInfo.packageName ?: continue
            if (pkg == context.packageName) continue
            val label = try {
                ri.loadLabel(pm)?.toString()?.trim().orEmpty()
            } catch (_: Exception) {
                ""
            }.ifBlank { pkg.substringAfterLast('.') }.take(40)

            val prevRule = existingByPkg[pkg] ?: existingByName[label.lowercase(Locale.ROOT)]
            val usagePair = usageByPackage[pkg]
            val minsUsed = usagePair?.first ?: prevRule?.minutesUsedToday ?: 0
            val lastUsedMs = usagePair?.second ?: 0L
            val lastLabel = when {
                pkg == foregroundPkg -> "Active now"
                lastUsedMs > 0L -> timeFmt.format(Date(lastUsedMs))
                else -> prevRule?.lastActiveLabel?.ifBlank { "Installed" } ?: "Installed"
            }

            if (pkg == foregroundPkg) {
                foregroundAppName = label
            }

            scannedByPkg[pkg] = AppUsageEntry(
                id = prevRule?.id?.ifBlank { "app-${pkg.replace('.', '-')}" } ?: "app-${pkg.replace('.', '-')}",
                packageName = pkg,
                appName = label,
                category = prevRule?.category?.ifBlank { classifyAppCategory(pkg, label, appInfo) }
                    ?: classifyAppCategory(pkg, label, appInfo),
                minutesUsedToday = minsUsed,
                dailyLimitMinutes = prevRule?.dailyLimitMinutes ?: 60,
                blocked = prevRule?.blocked ?: false,
                runningNow = pkg == foregroundPkg,
                lastActiveLabel = lastLabel
            )
        }

        // Preserve any manually added parent policies not currently present on this phone
        for (rule in existingRules) {
            if (rule.packageName.isNotBlank() && !scannedByPkg.containsKey(rule.packageName)) {
                val usagePair = usageByPackage[rule.packageName]
                scannedByPkg[rule.packageName] = rule.copy(
                    minutesUsedToday = usagePair?.first ?: rule.minutesUsedToday,
                    runningNow = rule.packageName == foregroundPkg
                )
            }
        }

        val finalList = scannedByPkg.values
            .sortedByDescending { (if (it.runningNow) 100_000 else 0) + (if (it.blocked) 5_000 else 0) + it.minutesUsedToday }
            .take(50)

        val violation = finalList.firstOrNull {
            it.runningNow && (it.blocked || (it.dailyLimitMinutes > 0 && it.minutesUsedToday >= it.dailyLimitMinutes))
        }

        val newlyInstalled = detectNewlyInstalledApps(context, withinDays = 7)

        RealAppScanResult(
            usageAccessGranted = hasUsage,
            foregroundAppName = foregroundAppName,
            foregroundPackageName = foregroundPkg,
            apps = finalList,
            totalMinutesToday = finalList.sumOf { it.minutesUsedToday },
            blockedViolationApp = violation,
            newlyInstalledApps = newlyInstalled
        )
    }

    /**
     * Reads REAL apps installed within the last [withinDays] days using PackageManager.firstInstallTime.
     */
    fun detectNewlyInstalledApps(context: Context, withinDays: Int = 7): List<NewlyInstalledAppInfo> {
        val pm = context.packageManager
        val cutoffMs = System.currentTimeMillis() - withinDays * 24L * 3600_000L
        val launcherIntent = Intent(Intent.ACTION_MAIN, null).apply {
            addCategory(Intent.CATEGORY_LAUNCHER)
        }
        val resolved = try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pm.queryIntentActivities(launcherIntent, PackageManager.ResolveInfoFlags.of(0L))
            } else {
                @Suppress("DEPRECATION")
                pm.queryIntentActivities(launcherIntent, 0)
            }
        } catch (_: Exception) {
            emptyList()
        }
        val found = mutableListOf<Pair<Long, NewlyInstalledAppInfo>>()
        val seen = HashSet<String>()
        for (ri in resolved) {
            val appInfo = ri.activityInfo?.applicationInfo ?: continue
            val pkg = appInfo.packageName ?: continue
            if (pkg == context.packageName || !seen.add(pkg)) continue
            if ((appInfo.flags and ApplicationInfo.FLAG_SYSTEM) != 0) continue
            val installMs = try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    pm.getPackageInfo(pkg, PackageManager.PackageInfoFlags.of(0L)).firstInstallTime
                } else {
                    @Suppress("DEPRECATION")
                    pm.getPackageInfo(pkg, 0).firstInstallTime
                }
            } catch (_: Exception) {
                0L
            }
            if (installMs >= cutoffMs) {
                val label = try {
                    ri.loadLabel(pm)?.toString()?.trim().orEmpty()
                } catch (_: Exception) {
                    ""
                }.ifBlank { pkg.substringAfterLast('.') }.take(40)
                val hoursAgo = ((System.currentTimeMillis() - installMs) / 3600_000L).coerceAtLeast(0L)
                val agoLabel = when {
                    hoursAgo < 1L -> "Just installed"
                    hoursAgo < 24L -> "${hoursAgo}h ago"
                    else -> "${hoursAgo / 24L}d ago"
                }
                found.add(
                    installMs to NewlyInstalledAppInfo(
                        appName = label,
                        packageName = pkg,
                        category = classifyAppCategory(pkg, label, appInfo),
                        installedAgoLabel = agoLabel
                    )
                )
            }
        }
        return found.sortedByDescending { it.first }.map { it.second }.take(8)
    }

    /**
     * Builds a 100% REAL 7-day screen-time trend, today's screen pickups, app launch count,
     * peak usage hour, and newly installed apps directly from UsageStatsManager & PackageManager.
     */
    suspend fun readWeeklyAnalytics(context: Context): ScreenTimeWeeklyReport = withContext(Dispatchers.IO) {
        val hasUsage = hasUsageAccessPermission(context)
        val dayFmt = SimpleDateFormat("EEE", Locale.getDefault())
        val dailyPoints = mutableListOf<DailyScreenTimePoint>()
        var pickupsToday = 0
        var launchesToday = 0
        var peakHourLabel = "--"

        val usm = if (hasUsage) context.getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager else null
        val now = System.currentTimeMillis()

        for (daysAgo in 6 downTo 0) {
            val startCal = Calendar.getInstance().apply {
                add(Calendar.DAY_OF_YEAR, -daysAgo)
                set(Calendar.HOUR_OF_DAY, 0)
                set(Calendar.MINUTE, 0)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
            }
            val startMs = startCal.timeInMillis
            val endMs = if (daysAgo == 0) now else startMs + 24L * 3600_000L - 1L
            var totalDayMins = 0
            if (usm != null) {
                try {
                    val stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, startMs, endMs).orEmpty()
                    val byPkg = HashMap<String, Long>()
                    for (s in stats) {
                        val pkg = s.packageName ?: continue
                        if (pkg == context.packageName) continue
                        val t = s.totalTimeInForeground.coerceAtLeast(0L)
                        byPkg[pkg] = maxOf(byPkg[pkg] ?: 0L, t)
                    }
                    totalDayMins = (byPkg.values.sum() / 60_000L).toInt().coerceIn(0, 1440)
                } catch (_: Exception) {
                }
            }
            dailyPoints.add(
                DailyScreenTimePoint(
                    dayLabel = dayFmt.format(Date(startMs)),
                    minutes = totalDayMins,
                    isToday = daysAgo == 0
                )
            )
        }

        if (usm != null) {
            try {
                val startOfDay = Calendar.getInstance().apply {
                    set(Calendar.HOUR_OF_DAY, 0)
                    set(Calendar.MINUTE, 0)
                    set(Calendar.SECOND, 0)
                    set(Calendar.MILLISECOND, 0)
                }.timeInMillis
                val events = usm.queryEvents(startOfDay, now)
                val ev = UsageEvents.Event()
                val hourBuckets = IntArray(24)
                val cal = Calendar.getInstance()
                while (events.hasNextEvent()) {
                    events.getNextEvent(ev)
                    when (ev.eventType) {
                        UsageEvents.Event.SCREEN_INTERACTIVE,
                        UsageEvents.Event.KEYGUARD_HIDDEN -> {
                            pickupsToday++
                        }
                        UsageEvents.Event.ACTIVITY_RESUMED -> {
                            if (ev.packageName != context.packageName) {
                                launchesToday++
                                cal.timeInMillis = ev.timeStamp
                                hourBuckets[cal.get(Calendar.HOUR_OF_DAY)]++
                            }
                        }
                    }
                }
                val bestHour = hourBuckets.indices.maxByOrNull { hourBuckets[it] }
                if (bestHour != null && hourBuckets[bestHour] > 0) {
                    val suffix = if (bestHour >= 12) "PM" else "AM"
                    val h12 = when {
                        bestHour == 0 -> 12
                        bestHour > 12 -> bestHour - 12
                        else -> bestHour
                    }
                    peakHourLabel = "$h12 $suffix"
                }
            } catch (_: Exception) {
            }
        }

        val weeklyTotal = dailyPoints.sumOf { it.minutes }
        val nonZeroDays = dailyPoints.count { it.minutes > 0 }.coerceAtLeast(1)
        val newlyInstalled = detectNewlyInstalledApps(context, withinDays = 7)

        ScreenTimeWeeklyReport(
            usageAccessGranted = hasUsage,
            dailyPoints = dailyPoints,
            weeklyTotalMinutes = weeklyTotal,
            dailyAverageMinutes = weeklyTotal / nonZeroDays,
            screenPickupsToday = pickupsToday,
            appLaunchesToday = launchesToday,
            peakHourLabel = peakHourLabel,
            newlyInstalledApps = newlyInstalled
        )
    }

    private fun classifyAppCategory(pkg: String, label: String, info: ApplicationInfo): String {
        val hay = "$pkg $label".lowercase(Locale.ROOT)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            when (info.category) {
                ApplicationInfo.CATEGORY_GAME -> return "Gaming"
                ApplicationInfo.CATEGORY_SOCIAL -> return "Social"
                ApplicationInfo.CATEGORY_VIDEO -> return "Video"
                ApplicationInfo.CATEGORY_AUDIO -> return "Audio"
                ApplicationInfo.CATEGORY_PRODUCTIVITY -> return "Study"
                ApplicationInfo.CATEGORY_MAPS -> return "Maps"
            }
        }
        return when {
            hay.contains("whatsapp") || hay.contains("telegram") || hay.contains("signal") || hay.contains("messaging") -> "Messaging"
            hay.contains("instagram") || hay.contains("snapchat") || hay.contains("facebook") || hay.contains("tiktok") || hay.contains("reddit") -> "Social"
            hay.contains("youtube") || hay.contains("netflix") || hay.contains("hotstar") || hay.contains("primevideo") -> "Video"
            hay.contains("game") || hay.contains("pubg") || hay.contains("bgmi") || hay.contains("roblox") || hay.contains("freefire") -> "Gaming"
            hay.contains("chrome") || hay.contains("firefox") || hay.contains("browser") || hay.contains("opera") -> "Browser"
            hay.contains("spotify") || hay.contains("music") -> "Audio"
            hay.contains("classroom") || hay.contains("khan") || hay.contains("duolingo") || hay.contains("docs") -> "Study"
            else -> "App"
        }
    }

    private val defaultRestrictedTokens = listOf(
        "porn", "xxx", "bet365", "casino", "gambl", "adult", "nsfw", "darkweb"
    )
    private val socialMediaTokens = listOf(
        "instagram.com", "facebook.com", "tiktok.com", "snapchat.com", "reddit.com", "x.com", "twitter.com", "threads.net"
    )
    private val gamingSiteTokens = listOf(
        "roblox.com", "poki.com", "miniclip.com", "twitch.tv", "steampowered.com", "epicgames.com", "crazygames.com"
    )
    private val videoStreamTokens = listOf(
        "netflix.com", "primevideo.com", "hotstar.com", "vimeo.com", "dailymotion.com", "disneyplus.com"
    )

    /**
     * Real DNS / Web Filter policy evaluator against Pause Internet, custom blockedDomains,
     * SafeSearch, and Category Shields (Social, Gaming, Video, YouTube Restricted).
     */
    fun evaluateDomainSafety(rawInput: String, policy: WebFilterPolicy): DomainSafetyResult {
        val cleaned = rawInput.trim()
            .lowercase(Locale.ROOT)
            .removePrefix("https://")
            .removePrefix("http://")
            .removePrefix("www.")
            .substringBefore("?")
            .trim()
        val hostOnly = cleaned.substringBefore("/")
        if (hostOnly.isBlank()) {
            return DomainSafetyResult(true, "", "Enter a domain or URL to inspect.")
        }
        if (policy.internetPaused) {
            return DomainSafetyResult(
                allowed = false,
                normalizedHost = hostOnly,
                reason = "Blocked — Web Access is Paused by Admin"
            )
        }
        val matchedCustom = policy.blockedDomains.firstOrNull { domain ->
            val d = domain.trim().lowercase(Locale.ROOT).removePrefix("www.")
            d.isNotBlank() && (hostOnly == d || hostOnly.endsWith(".$d") || hostOnly.contains(d))
        }
        if (matchedCustom != null) {
            return DomainSafetyResult(
                allowed = false,
                normalizedHost = hostOnly,
                reason = "Blocked by custom domain rule: $matchedCustom"
            )
        }
        if (policy.safeSearchEnabled) {
            val matchedSafe = defaultRestrictedTokens.firstOrNull { hostOnly.contains(it) }
            if (matchedSafe != null) {
                return DomainSafetyResult(
                    allowed = false,
                    normalizedHost = hostOnly,
                    reason = "Blocked by SafeSearch category guard ($matchedSafe)"
                )
            }
        }
        if (policy.blockSocialMedia) {
            val matchedSocial = socialMediaTokens.firstOrNull { hostOnly == it || hostOnly.endsWith(".$it") }
            if (matchedSocial != null) {
                return DomainSafetyResult(
                    allowed = false,
                    normalizedHost = hostOnly,
                    reason = "Blocked by Social Media Shield ($matchedSocial)"
                )
            }
        }
        if (policy.blockGamingSites) {
            val matchedGame = gamingSiteTokens.firstOrNull { hostOnly == it || hostOnly.endsWith(".$it") }
            if (matchedGame != null) {
                return DomainSafetyResult(
                    allowed = false,
                    normalizedHost = hostOnly,
                    reason = "Blocked by Gaming Sites Shield ($matchedGame)"
                )
            }
        }
        if (policy.blockVideoStreams) {
            val matchedVideo = videoStreamTokens.firstOrNull { hostOnly == it || hostOnly.endsWith(".$it") }
            if (matchedVideo != null) {
                return DomainSafetyResult(
                    allowed = false,
                    normalizedHost = hostOnly,
                    reason = "Blocked by Video Streaming Shield ($matchedVideo)"
                )
            }
        }
        if (policy.youtubeRestricted && (hostOnly.contains("youtube.com") || hostOnly == "youtu.be") && cleaned.contains("/shorts")) {
            return DomainSafetyResult(
                allowed = false,
                normalizedHost = hostOnly,
                reason = "Blocked by YouTube Restricted Mode (Shorts filtered)"
            )
        }
        return DomainSafetyResult(
            allowed = true,
            normalizedHost = hostOnly,
            reason = "Allowed — passed all active web & category shields"
        )
    }

    /**
     * Real watch-keyword scanner for safety rules.
     */
    fun scanTextForWatchKeywords(text: String, keywords: List<String>): List<String> {
        val lower = text.lowercase(Locale.ROOT)
        return keywords.filter { kw ->
            val clean = kw.trim().lowercase(Locale.ROOT)
            clean.isNotBlank() && lower.contains(clean)
        }
    }
}
