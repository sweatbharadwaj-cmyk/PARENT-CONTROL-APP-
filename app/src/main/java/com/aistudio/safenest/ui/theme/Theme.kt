package com.aistudio.safenest.ui.theme

import android.content.Context
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.aistudio.safenest.R

val PlusJakartaSans = FontFamily(Font(R.font.plus_jakarta_sans, FontWeight.Normal))
val DmSans = FontFamily(Font(R.font.dm_sans, FontWeight.Normal))
val JetBrainsMono = FontFamily(Font(R.font.jetbrains_mono, FontWeight.Normal))

/**
 * 5 Distinct Translucent Liquid Waterdrop Crystal Glass Theme Presets.
 * Users can switch themes live from Settings with instant full-app refraction updates.
 */
enum class WaterdropThemePreset(
    val title: String,
    val subtitle: String,
    val bgTop: Color,
    val bgMid: Color,
    val bgBot: Color,
    val primary: Color,
    val secondary: Color,
    val primaryDeep: Color,
    val ice: Color,
    val orb1: Color,
    val orb2: Color,
    val orb3: Color,
    val orb4: Color,
    val heroGradient: List<Color>,
    val ctaGradient: List<Color>,
    val spectrum: List<Color>
) {
    GLACIER_AQUA(
        title = "Glacier Aqua",
        subtitle = "Crystal sky, lavender & mint dew",
        bgTop = Color(0xFFDDF3FF),
        bgMid = Color(0xFFF2FAFF),
        bgBot = Color(0xFFE3F8F5),
        primary = Color(0xFF0EA5E9),
        secondary = Color(0xFF06B6D4),
        primaryDeep = Color(0xFF0284C7),
        ice = Color(0xFF7DD3FC),
        orb1 = Color(0x5C38BDF8),
        orb2 = Color(0x4AC084FC),
        orb3 = Color(0x4234D399),
        orb4 = Color(0x45FB923C),
        heroGradient = listOf(Color(0xC00284C7), Color(0xB80EA5E9), Color(0xB26366F1), Color(0xBC0D9488)),
        ctaGradient = listOf(Color(0xBD38BDF8), Color(0xC80EA5E9), Color(0xC406B6D4), Color(0xCC0284C7)),
        spectrum = listOf(Color(0xE6FFFFFF), Color(0xCC38BDF8), Color(0xCCC084FC), Color(0xCC34D399), Color(0xCCFB923C), Color(0xE6FFFFFF))
    ),
    EMERALD_DEW(
        title = "Emerald Dew",
        subtitle = "Fresh jade, mint & turquoise drop",
        bgTop = Color(0xFFD8FCEB),
        bgMid = Color(0xFFF0FDF9),
        bgBot = Color(0xFFDDF6FF),
        primary = Color(0xFF10B981),
        secondary = Color(0xFF14B8A6),
        primaryDeep = Color(0xFF047857),
        ice = Color(0xFF6EE7B7),
        orb1 = Color(0x5C34D399),
        orb2 = Color(0x482DD4BF),
        orb3 = Color(0x4238BDF8),
        orb4 = Color(0x40FBBF24),
        heroGradient = listOf(Color(0xC2059669), Color(0xBA10B981), Color(0xB50D9488), Color(0xBE0284C7)),
        ctaGradient = listOf(Color(0xC234D399), Color(0xC810B981), Color(0xC414B8A6), Color(0xCC047857)),
        spectrum = listOf(Color(0xE6FFFFFF), Color(0xCC34D399), Color(0xCC2DD4BF), Color(0xCC38BDF8), Color(0xCCFBBF24), Color(0xE6FFFFFF))
    ),
    ROYAL_ORCHID(
        title = "Royal Orchid",
        subtitle = "Amethyst violet, rose & crystal ice",
        bgTop = Color(0xFFF0E4FF),
        bgMid = Color(0xFFFAF5FF),
        bgBot = Color(0xFFFFE9F6),
        primary = Color(0xFF9333EA),
        secondary = Color(0xFF6366F1),
        primaryDeep = Color(0xFF6B21A8),
        ice = Color(0xFFD8B4FE),
        orb1 = Color(0x58C084FC),
        orb2 = Color(0x4C818CF8),
        orb3 = Color(0x45FB7185),
        orb4 = Color(0x3C38BDF8),
        heroGradient = listOf(Color(0xC27E22CE), Color(0xB89333EA), Color(0xB56366F1), Color(0xBCDB2777)),
        ctaGradient = listOf(Color(0xC2C084FC), Color(0xC89333EA), Color(0xC46366F1), Color(0xCC6B21A8)),
        spectrum = listOf(Color(0xE6FFFFFF), Color(0xCCC084FC), Color(0xCC818CF8), Color(0xCCFB7185), Color(0xCC38BDF8), Color(0xE6FFFFFF))
    ),
    SUNSET_AMBER(
        title = "Sunset Amber",
        subtitle = "Warm peach, sunlit gold & coral",
        bgTop = Color(0xFFFFECD6),
        bgMid = Color(0xFFFFFAF2),
        bgBot = Color(0xFFFFE4EC),
        primary = Color(0xFFF97316),
        secondary = Color(0xFFF59E0B),
        primaryDeep = Color(0xFFC2410C),
        ice = Color(0xFFFDBA74),
        orb1 = Color(0x58FB923C),
        orb2 = Color(0x4CFBBF24),
        orb3 = Color(0x48FB7185),
        orb4 = Color(0x3C34D399),
        heroGradient = listOf(Color(0xC2EA580C), Color(0xBAF97316), Color(0xB5F59E0B), Color(0xBCE11D48)),
        ctaGradient = listOf(Color(0xC2FB923C), Color(0xC8F97316), Color(0xC4F59E0B), Color(0xCCC2410C)),
        spectrum = listOf(Color(0xE6FFFFFF), Color(0xCCFB923C), Color(0xCCFBBF24), Color(0xCCFB7185), Color(0xCC34D399), Color(0xE6FFFFFF))
    ),
    ROSE_QUARTZ(
        title = "Rose Quartz",
        subtitle = "Sakura crystal, berry & lilac mist",
        bgTop = Color(0xFFFFE2EE),
        bgMid = Color(0xFFFFF5F9),
        bgBot = Color(0xFFEEE8FF),
        primary = Color(0xFFEC4899),
        secondary = Color(0xFFF43F5E),
        primaryDeep = Color(0xFFBE185D),
        ice = Color(0xFFF9A8D4),
        orb1 = Color(0x58F472B6),
        orb2 = Color(0x4CFB7185),
        orb3 = Color(0x44C084FC),
        orb4 = Color(0x3838BDF8),
        heroGradient = listOf(Color(0xC2DB2777), Color(0xBAEC4899), Color(0xB5F43F5E), Color(0xBC7E22CE)),
        ctaGradient = listOf(Color(0xC2F472B6), Color(0xC8EC4899), Color(0xC4F43F5E), Color(0xCCBE185D)),
        spectrum = listOf(Color(0xE6FFFFFF), Color(0xCCF472B6), Color(0xCCFB7185), Color(0xCCC084FC), Color(0xCC38BDF8), Color(0xE6FFFFFF))
    )
}

object AppThemePrefs {
    private const val PREF_NAME = "control_plus_theme_prefs"
    private const val KEY_THEME = "selected_waterdrop_theme"

    fun load(context: Context): WaterdropThemePreset {
        val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        val saved = prefs.getString(KEY_THEME, WaterdropThemePreset.GLACIER_AQUA.name)
        return WaterdropThemePreset.entries.firstOrNull { it.name == saved }
            ?: WaterdropThemePreset.GLACIER_AQUA
    }

    fun save(context: Context, preset: WaterdropThemePreset) {
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_THEME, preset.name)
            .apply()
    }
}

/**
 * Reactive Multi-Theme Liquid Waterdrop Crystal Glass Palette.
 * Switching `activeTheme` instantly updates every screen, backdrop, hero card, pill, and button.
 */
object CrystalColors {
    var activeTheme by mutableStateOf(WaterdropThemePreset.GLACIER_AQUA)

    // Luminous Waterdrop Atmospheric Canvas (dynamic per selected theme)
    val PearlBgTop: Color get() = activeTheme.bgTop
    val PearlBgMid: Color get() = activeTheme.bgMid
    val PearlBgBot: Color get() = activeTheme.bgBot
    val PorcelainBg: Color get() = activeTheme.bgMid
    val PorcelainSurface = Color(0x99FFFFFF)
    val PorcelainSoft: Color get() = activeTheme.ice.copy(alpha = 0.24f)
    val BorderLight = Color(0xCCFFFFFF)
    val BorderGold: Color get() = activeTheme.ice.copy(alpha = 0.65f)

    // Pure Waterdrop Glass Surface Tints (dynamic per selected theme)
    val WaterGlassLight = Color(0xB8FFFFFF)
    val WaterGlassTint: Color get() = activeTheme.ice.copy(alpha = 0.34f)
    val WaterGlassEdge = Color(0xE8FFFFFF)
    val WaterGlassCyanRim: Color get() = activeTheme.primary.copy(alpha = 0.48f)
    val WaterDropAqua: Color get() = activeTheme.primary
    val WaterDropCyan: Color get() = activeTheme.secondary
    val WaterDropSapphire: Color get() = activeTheme.primaryDeep
    val WaterDropIce: Color get() = activeTheme.ice

    // Multi-Color Translucent Waterdrop Accents (prismatic crystal dewdrop tints)
    // Lavender-Orchid Waterdrop
    val MagentaBright = Color(0xFFC084FC)
    val MagentaPrimary = Color(0xFF9333EA)
    val MagentaDeep = Color(0xFF6B21A8)
    val MagentaSoftBg = Color(0x30C084FC)

    // Indigo-Periwinkle Waterdrop
    val VioletBright = Color(0xFF818CF8)
    val VioletPrimary = Color(0xFF6366F1)
    val VioletDeep = Color(0xFF4338CA)
    val VioletSoftBg = Color(0x30818CF8)

    // Safe / Online / Mint-Emerald Waterdrop
    val EmeraldBright = Color(0xFF34D399)
    val EmeraldPrimary = Color(0xFF10B981)
    val EmeraldDeep = Color(0xFF047857)
    val EmeraldSoftBg = Color(0x3334D399)

    // Alert / Lock / Coral-Rose Waterdrop
    val RubyBright = Color(0xFFFB7185)
    val RubyPrimary = Color(0xFFF43F5E)
    val RubyDeep = Color(0xFFBE123C)
    val RubySoftBg = Color(0x30FB7185)

    // Action / Movement / Peach-Amber Waterdrop
    val OrangeBright = Color(0xFFFB923C)
    val OrangePrimary = Color(0xFFF97316)
    val OrangeDeep = Color(0xFFC2410C)
    val OrangeSoftBg = Color(0x30FB923C)

    // Warning / Battery / Sunlight-Gold Waterdrop
    val GoldBright = Color(0xFFFBBF24)
    val GoldPrimary = Color(0xFFF59E0B)
    val GoldDeep = Color(0xFFB45309)
    val GoldSoftBg = Color(0x36FBBF24)

    // Clear Frosted Neutral Waterdrop (for inactive pills & secondary controls)
    val QuartzBright = Color(0x88CBD5E1)
    val QuartzDeep = Color(0xFF475569)

    // High-Contrast Deep Ocean-Slate Typography Inks
    val InkPrimary = Color(0xFF0C2340)
    val InkSecondary = Color(0xFF365678)
    val InkMuted = Color(0xFF5D7B9A)

    // Translucent Mist Scrim & Frosted Glass Overlays
    val ScrimPlum = Color(0x520C2340)
    val GlassPlumDark = Color(0xB80B2948)

    // Prismatic Sun-Through-Waterdrop Iridescent Rim & Hero Glass Gradients
    val RainbowSpectrum: List<Color> get() = activeTheme.spectrum
    val RainbowHeroGradient: List<Color> get() = activeTheme.heroGradient
}

val ControlTypography = Typography(
    displaySmall = TextStyle(
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.ExtraBold,
        fontSize = 30.sp,
        lineHeight = 36.sp,
        letterSpacing = (-0.5).sp
    ),
    headlineMedium = TextStyle(
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.Bold,
        fontSize = 24.sp,
        lineHeight = 30.sp,
        letterSpacing = (-0.3).sp
    ),
    headlineSmall = TextStyle(
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.Bold,
        fontSize = 20.sp,
        lineHeight = 26.sp,
        letterSpacing = (-0.2).sp
    ),
    titleLarge = TextStyle(
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.Bold,
        fontSize = 18.sp,
        lineHeight = 24.sp
    ),
    titleMedium = TextStyle(
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.SemiBold,
        fontSize = 15.sp,
        lineHeight = 21.sp
    ),
    bodyLarge = TextStyle(
        fontFamily = DmSans,
        fontWeight = FontWeight.Normal,
        fontSize = 15.sp,
        lineHeight = 22.sp
    ),
    bodyMedium = TextStyle(
        fontFamily = DmSans,
        fontWeight = FontWeight.Normal,
        fontSize = 13.sp,
        lineHeight = 19.sp
    ),
    labelLarge = TextStyle(
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.Bold,
        fontSize = 13.sp,
        lineHeight = 18.sp
    ),
    labelMedium = TextStyle(
        fontFamily = JetBrainsMono,
        fontWeight = FontWeight.SemiBold,
        fontSize = 11.sp,
        lineHeight = 15.sp
    ),
    labelSmall = TextStyle(
        fontFamily = JetBrainsMono,
        fontWeight = FontWeight.Medium,
        fontSize = 10.sp,
        lineHeight = 14.sp
    )
)

@Composable
fun ControlPlusTheme(
    preset: WaterdropThemePreset = CrystalColors.activeTheme,
    content: @Composable () -> Unit
) {
    val scheme = lightColorScheme(
        primary = preset.primary,
        onPrimary = Color.White,
        primaryContainer = preset.ice.copy(alpha = 0.42f),
        onPrimaryContainer = CrystalColors.InkPrimary,
        secondary = preset.secondary,
        onSecondary = Color.White,
        secondaryContainer = preset.ice.copy(alpha = 0.30f),
        onSecondaryContainer = CrystalColors.InkPrimary,
        tertiary = CrystalColors.EmeraldPrimary,
        onTertiary = Color.White,
        tertiaryContainer = Color(0x55A7F3D0),
        onTertiaryContainer = CrystalColors.EmeraldDeep,
        background = preset.bgMid,
        onBackground = CrystalColors.InkPrimary,
        surface = Color(0xCCFFFFFF),
        onSurface = CrystalColors.InkPrimary,
        surfaceVariant = preset.bgTop.copy(alpha = 0.65f),
        onSurfaceVariant = CrystalColors.InkSecondary,
        outline = preset.ice.copy(alpha = 0.72f),
        error = CrystalColors.RubyPrimary,
        onError = Color.White
    )
    MaterialTheme(
        colorScheme = scheme,
        typography = ControlTypography,
        content = content
    )
}
