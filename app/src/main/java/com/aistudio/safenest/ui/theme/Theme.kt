package com.aistudio.safenest.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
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
 * Flagship Prismatic Rainbow Crystal Palette.
 * Strictly ZERO black and ZERO blue anywhere — built from warm opal-pearl surfaces,
 * deep royal plum-amethyst readable inks, and vibrant rainbow crystal jewel tones
 * (Ruby Rose, Sunset Orange, Solar Gold, Emerald Mint, Hot Magenta, Royal Violet).
 */
object CrystalColors {
    // Warm Opal-Pearl Canvas & Surfaces (Zero blue tint, Zero black)
    val PearlBgTop = Color(0xFFFFF2F8)
    val PearlBgMid = Color(0xFFFFFAF0)
    val PearlBgBot = Color(0xFFF1FFF7)
    val PorcelainBg = Color(0xFFFFF7FB)
    val PorcelainSurface = Color(0xFFFFFFFF)
    val PorcelainSoft = Color(0xFFFFF3FA)
    val BorderLight = Color(0xFFF4D6EC)
    val BorderGold = Color(0xFFFCE3B4)

    // Rainbow Spectrum Jewel 1: Ruby Rose (Red)
    val RubyBright = Color(0xFFFF3B6B)
    val RubyPrimary = Color(0xFFE61952)
    val RubyDeep = Color(0xFFB80A42)
    val RubySoftBg = Color(0xFFFFE4EC)

    // Rainbow Spectrum Jewel 2: Sunset Tangerine (Orange)
    val OrangeBright = Color(0xFFFF7A1A)
    val OrangePrimary = Color(0xFFF25C05)
    val OrangeDeep = Color(0xFFC84300)
    val OrangeSoftBg = Color(0xFFFFEDD5)

    // Rainbow Spectrum Jewel 3: Solar Amber (Yellow/Gold)
    val GoldBright = Color(0xFFFFBE0B)
    val GoldPrimary = Color(0xFFECA000)
    val GoldDeep = Color(0xFFC27200)
    val GoldSoftBg = Color(0xFFFEF3C7)

    // Rainbow Spectrum Jewel 4: Emerald Mint (Green)
    val EmeraldBright = Color(0xFF14D688)
    val EmeraldPrimary = Color(0xFF0BB570)
    val EmeraldDeep = Color(0xFF048752)
    val EmeraldSoftBg = Color(0xFFD1FAE5)

    // Rainbow Spectrum Jewel 5: Electric Magenta (Pink-Magenta)
    val MagentaBright = Color(0xFFFF2E97)
    val MagentaPrimary = Color(0xFFE1157E)
    val MagentaDeep = Color(0xFFB00B61)
    val MagentaSoftBg = Color(0xFFFCE7F3)

    // Rainbow Spectrum Jewel 6: Royal Orchid (Pure Orchid-Plum, R >= B, Zero Blue)
    val VioletBright = Color(0xFFD926C8)
    val VioletPrimary = Color(0xFFB81CA8)
    val VioletDeep = Color(0xFF8C1480)
    val VioletSoftBg = Color(0xFFFCE4FA)

    // Warm Rose-Quartz Neutral (replaces dull slate/gray — zero black, zero blue)
    val QuartzBright = Color(0xFFC486AE)
    val QuartzDeep = Color(0xFF8C4975)

    // High-Contrast Deep Plum Typography Inks (Zero black, Zero blue)
    val InkPrimary = Color(0xFF471054)
    val InkSecondary = Color(0xFF82387B)
    val InkMuted = Color(0xFFA25595)

    // Rich Translucent Plum Scrim & Glass Overlay (Zero black, Zero blue)
    val ScrimPlum = Color(0x666E1762)
    val GlassPlumDark = Color(0xEC751567)

    // Full Rainbow Spectrum List for Prismatic Gradients & Borders
    val RainbowSpectrum = listOf(
        RubyBright,
        OrangeBright,
        GoldBright,
        EmeraldBright,
        MagentaBright,
        VioletBright
    )

    val RainbowHeroGradient = listOf(
        RubyBright,
        OrangePrimary,
        MagentaPrimary,
        VioletDeep
    )
}

private val ControlRainbowScheme = lightColorScheme(
    primary = CrystalColors.MagentaPrimary,
    onPrimary = Color.White,
    primaryContainer = CrystalColors.MagentaSoftBg,
    onPrimaryContainer = CrystalColors.MagentaDeep,
    secondary = CrystalColors.OrangePrimary,
    onSecondary = Color.White,
    secondaryContainer = CrystalColors.OrangeSoftBg,
    onSecondaryContainer = CrystalColors.OrangeDeep,
    tertiary = CrystalColors.EmeraldPrimary,
    onTertiary = Color.White,
    tertiaryContainer = CrystalColors.EmeraldSoftBg,
    onTertiaryContainer = CrystalColors.EmeraldDeep,
    background = CrystalColors.PorcelainBg,
    onBackground = CrystalColors.InkPrimary,
    surface = CrystalColors.PorcelainSurface,
    onSurface = CrystalColors.InkPrimary,
    surfaceVariant = CrystalColors.PorcelainSoft,
    onSurfaceVariant = CrystalColors.InkSecondary,
    outline = CrystalColors.BorderLight,
    error = CrystalColors.RubyDeep,
    onError = Color.White
)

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
fun ControlPlusTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = ControlRainbowScheme,
        typography = ControlTypography,
        content = content
    )
}
