package com.aistudio.safenest.ui.theme

import android.content.Context
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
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
 * 5 Distinct Warm Luxe & Jewel Glass Theme Presets (Zero Black, Zero Blue, Zero Green):
 * Golden Luxe (default), Sunset Gel, Royal Orchid, Sunset Amber, and Rose Quartz.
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
    val spectrum: List<Color>,
    val isDarkTheme: Boolean = false
) {
    GOLDEN_LUXE(
        title = "Golden Luxe",
        subtitle = "Sunlit champagne gold & burnished bronze glass",
        bgTop = Color(0xFFD4A034),
        bgMid = Color(0xFFB3801D),
        bgBot = Color(0xFF7B540D),
        primary = Color(0xFFFDE68A),
        secondary = Color(0xFFFBBF24),
        primaryDeep = Color(0xFFCA8A04),
        ice = Color(0xFFFEF3C7),
        orb1 = Color(0x56FDE047),
        orb2 = Color(0x48F59E0B),
        orb3 = Color(0x3CFDE68A),
        orb4 = Color(0x42FB923C),
        heroGradient = listOf(Color(0xEB855B14), Color(0xE069460C), Color(0xD8916518), Color(0xCC5A3B09)),
        ctaGradient = listOf(Color(0xFFF6C84C), Color(0xFFD99B1E), Color(0xFFB5770C), Color(0xFF965E08)),
        spectrum = listOf(Color(0xFFFFF8DF), Color(0xFFFDE68A), Color(0xFFD8B25D), Color(0xFFFBBF24), Color(0xFFFFF8DF)),
        isDarkTheme = true
    ),
    SUNSET_GEL(
        title = "Sunset Gel",
        subtitle = "Warm crimson coral & mango amber gel",
        bgTop = Color(0xFFE05246),
        bgMid = Color(0xFFD47E18),
        bgBot = Color(0xFF9C4D0C),
        primary = Color(0xFFFDE047),
        secondary = Color(0xFFFB923C),
        primaryDeep = Color(0xFFC2410C),
        ice = Color(0xFFFEF08A),
        orb1 = Color(0x52FB7185),
        orb2 = Color(0x4AFBBF24),
        orb3 = Color(0x40FB923C),
        orb4 = Color(0x40FDE047),
        heroGradient = listOf(Color(0xEA8E2E18), Color(0xDF752812), Color(0xD6963A1A), Color(0xCC621F0E)),
        ctaGradient = listOf(Color(0xFFF97316), Color(0xFFEA580C), Color(0xFFD97706), Color(0xFFB45309)),
        spectrum = listOf(Color(0xFFFFF4D2), Color(0xFFFB923C), Color(0xFFFDE047), Color(0xFFF472B6), Color(0xFFFB7185), Color(0xFFFFF4D2)),
        isDarkTheme = true
    ),
    ROYAL_ORCHID(
        title = "Royal Orchid",
        subtitle = "Amethyst violet, rose & pearl lilac crystal",
        bgTop = Color(0xFFF0E4FF),
        bgMid = Color(0xFFFAF5FF),
        bgBot = Color(0xFFFFE9F6),
        primary = Color(0xFF9333EA),
        secondary = Color(0xFFDB2777),
        primaryDeep = Color(0xFF6B21A8),
        ice = Color(0xFFD8B4FE),
        orb1 = Color(0x58C084FC),
        orb2 = Color(0x4CF472B6),
        orb3 = Color(0x45FB7185),
        orb4 = Color(0x3CFBBF24),
        heroGradient = listOf(Color(0xC27E22CE), Color(0xB89333EA), Color(0xB5C026D3), Color(0xBCDB2777)),
        ctaGradient = listOf(Color(0xC2C084FC), Color(0xC89333EA), Color(0xC4C026D3), Color(0xCC6B21A8)),
        spectrum = listOf(Color(0xE6FFFFFF), Color(0xCCC084FC), Color(0xCCF472B6), Color(0xCCFB7185), Color(0xCCFBBF24), Color(0xE6FFFFFF))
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
        orb4 = Color(0x3CFDE047),
        heroGradient = listOf(Color(0xC2EA580C), Color(0xBAF97316), Color(0xB5F59E0B), Color(0xBCE11D48)),
        ctaGradient = listOf(Color(0xC2FB923C), Color(0xC8F97316), Color(0xC4F59E0B), Color(0xCCC2410C)),
        spectrum = listOf(Color(0xE6FFFFFF), Color(0xCCFB923C), Color(0xCCFBBF24), Color(0xCCFB7185), Color(0xCCFDE047), Color(0xE6FFFFFF))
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
        orb4 = Color(0x38FBBF24),
        heroGradient = listOf(Color(0xC2DB2777), Color(0xBAEC4899), Color(0xB5F43F5E), Color(0xBC7E22CE)),
        ctaGradient = listOf(Color(0xC2F472B6), Color(0xC8EC4899), Color(0xC4F43F5E), Color(0xCCBE185D)),
        spectrum = listOf(Color(0xE6FFFFFF), Color(0xCCF472B6), Color(0xCCFB7185), Color(0xCCC084FC), Color(0xCCFBBF24), Color(0xE6FFFFFF))
    )
}

object AppThemePrefs {
    private const val PREF_NAME = "control_plus_theme_prefs"
    private const val KEY_THEME = "selected_waterdrop_theme"

    fun load(context: Context): WaterdropThemePreset {
        val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        val saved = prefs.getString(KEY_THEME, WaterdropThemePreset.GOLDEN_LUXE.name)
        return WaterdropThemePreset.entries.firstOrNull { it.name == saved }
            ?: WaterdropThemePreset.GOLDEN_LUXE
    }

    fun save(context: Context, preset: WaterdropThemePreset) {
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_THEME, preset.name)
            .apply()
    }
}

/**
 * Reactive Multi-Theme Golden Bronze & Luminous Crystal Palette (Zero Black, Zero Blue, Zero Green).
 * Switching `activeTheme` instantly updates every screen, backdrop, hero card, pill, and button.
 */
object CrystalColors {
    var activeTheme by mutableStateOf(WaterdropThemePreset.GOLDEN_LUXE)

    val isDark: Boolean get() = activeTheme.isDarkTheme

    // Luminous Canvas & Surface Tokens (dynamic per dark bronze-gold vs light crystal theme)
    val PearlBgTop: Color get() = activeTheme.bgTop
    val PearlBgMid: Color get() = activeTheme.bgMid
    val PearlBgBot: Color get() = activeTheme.bgBot
    val PorcelainBg: Color get() = activeTheme.bgMid
    val PorcelainSurface: Color get() = if (isDark) Color(0xD6765114) else Color(0x99FFFFFF)
    val SubSurface: Color get() = if (isDark) Color(0xCC5E3F0E) else Color(0x8FFFFFFF)
    val DialogSurface: Color get() = if (isDark) Color(0xFA5B3C0C) else Color(0xF5FFF8FA)
    val PorcelainSoft: Color get() = activeTheme.ice.copy(alpha = 0.24f)
    val BorderLight: Color get() = if (isDark) Color(0x99FDE68A) else Color(0xCCFFFFFF)
    val CardBorderRim: Color get() = if (isDark) Color(0xAAD8B25D) else Color(0xCCFFFFFF)
    val BorderGold: Color get() = if (isDark) Color(0xCCF3D47E) else activeTheme.ice.copy(alpha = 0.65f)
    val GoldRimList: List<Color> = listOf(
        Color(0xFFFFF4D2),
        Color(0xFFD8B25D),
        Color(0xFF9C7222),
        Color(0xFFF3D47E)
    )

    // Pure Glass Surface Tints
    val WaterGlassLight: Color get() = if (isDark) Color(0xCC7A5416) else Color(0xB8FFFFFF)
    val WaterGlassTint: Color get() = if (isDark) Color(0x55D8B25D) else activeTheme.ice.copy(alpha = 0.34f)
    val WaterGlassEdge: Color get() = if (isDark) Color(0xFFF3D47E) else Color(0xE8FFFFFF)
    val WaterGlassCyanRim: Color get() = activeTheme.primary.copy(alpha = 0.56f)
    val WaterDropAqua: Color get() = activeTheme.primary
    val WaterDropCyan: Color get() = activeTheme.secondary
    val WaterDropSapphire: Color get() = activeTheme.primaryDeep
    val WaterDropIce: Color get() = activeTheme.ice

    // Multi-Color Jewel Accents (Amethyst, Orchid, Amber, Coral, Rose — Zero Blue/Green)
    val MagentaBright = Color(0xFFC084FC)
    val MagentaPrimary = Color(0xFF9333EA)
    val MagentaDeep = Color(0xFF6B21A8)
    val MagentaSoftBg = Color(0x30C084FC)

    val VioletBright = Color(0xFFE879F9)
    val VioletPrimary = Color(0xFFA855F7)
    val VioletDeep = Color(0xFF7E22CE)
    val VioletSoftBg = Color(0x30E879F9)

    val EmeraldBright = Color(0xFFFBBF24)
    val EmeraldPrimary = Color(0xFFF59E0B)
    val EmeraldDeep = Color(0xFFB45309)
    val EmeraldSoftBg = Color(0x33FBBF24)

    val RubyBright = Color(0xFFFB7185)
    val RubyPrimary = Color(0xFFF43F5E)
    val RubyDeep = Color(0xFFBE123C)
    val RubySoftBg = Color(0x30FB7185)

    val OrangeBright = Color(0xFFFB923C)
    val OrangePrimary = Color(0xFFF97316)
    val OrangeDeep = Color(0xFFC2410C)
    val OrangeSoftBg = Color(0x30FB923C)

    val GoldBright = Color(0xFFFDE047)
    val GoldPrimary = Color(0xFFF59E0B)
    val GoldDeep = Color(0xFFB45309)
    val GoldSoftBg = Color(0x36FDE047)

    val QuartzBright = Color(0x88FDE68A)
    val QuartzDeep = Color(0xFF785112)

    // Contrast-Aware Typography Inks (crisp on both Warm Bronze Gold & Light Crystal)
    val InkPrimary: Color get() = if (isDark) Color(0xFFFFFDF7) else Color(0xFF2D123D)
    val InkSecondary: Color get() = if (isDark) Color(0xFFF6E2B3) else Color(0xFF5D3476)
    val InkMuted: Color get() = if (isDark) Color(0xFFE0C07C) else Color(0xFF7A5292)
    val HeroWhiteBtnInk: Color = Color(0xFF1C1917)

    // Contrast-Safe Accent Text Inks
    val TextAccent: Color get() = if (isDark) Color(0xFFFDE68A) else activeTheme.primaryDeep
    val TextEmerald: Color get() = if (isDark) Color(0xFFFDE68A) else GoldDeep
    val TextRuby: Color get() = if (isDark) Color(0xFFFDA4AF) else RubyDeep
    val TextGold: Color get() = if (isDark) Color(0xFFFDE68A) else GoldDeep

    // Translucent Mist Scrim & Frosted Glass Overlays
    val ScrimPlum = Color(0x523D1645)
    val GlassPlumDark = Color(0xB85B3C0C)

    // Brushed-Gold Rim & Hero Glass Gradients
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
    val scheme = if (preset.isDarkTheme) {
        darkColorScheme(
            primary = preset.primary,
            onPrimary = Color(0xFF1C1917),
            primaryContainer = Color(0xFF785112),
            onPrimaryContainer = Color(0xFFFEF3C7),
            secondary = preset.secondary,
            onSecondary = Color(0xFF1C1917),
            secondaryContainer = Color(0xFF66440E),
            onSecondaryContainer = Color(0xFFFEF3C7),
            tertiary = CrystalColors.GoldPrimary,
            onTertiary = Color.White,
            background = preset.bgMid,
            onBackground = Color(0xFFFFFDF7),
            surface = Color(0xFF5E3F0E),
            onSurface = Color(0xFFFFFDF7),
            surfaceVariant = Color(0xFF734E12),
            onSurfaceVariant = Color(0xFFF6E2B3),
            outline = Color(0xAAD8B25D),
            error = CrystalColors.RubyBright,
            onError = Color(0xFF1C1917)
        )
    } else {
        lightColorScheme(
            primary = preset.primary,
            onPrimary = Color.White,
            primaryContainer = preset.ice.copy(alpha = 0.42f),
            onPrimaryContainer = Color(0xFF2D123D),
            secondary = preset.secondary,
            onSecondary = Color.White,
            secondaryContainer = preset.ice.copy(alpha = 0.30f),
            onSecondaryContainer = Color(0xFF2D123D),
            tertiary = CrystalColors.GoldPrimary,
            onTertiary = Color.White,
            tertiaryContainer = Color(0x55FDE68A),
            onTertiaryContainer = CrystalColors.GoldDeep,
            background = preset.bgMid,
            onBackground = Color(0xFF2D123D),
            surface = Color(0xCCFFFFFF),
            onSurface = Color(0xFF2D123D),
            surfaceVariant = preset.bgTop.copy(alpha = 0.65f),
            onSurfaceVariant = Color(0xFF5D3476),
            outline = preset.ice.copy(alpha = 0.72f),
            error = CrystalColors.RubyPrimary,
            onError = Color.White
        )
    }
    MaterialTheme(
        colorScheme = scheme,
        typography = ControlTypography,
        content = content
    )
}
