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

object CrystalColors {
    val PorcelainBg = Color(0xFFEEF4FC)
    val PorcelainSurface = Color(0xFFFFFFFF)
    val PorcelainSoft = Color(0xFFF6F9FF)
    val CobaltBright = Color(0xFF2E8BFF)
    val CobaltPrimary = Color(0xFF0E56EB)
    val CobaltDeep = Color(0xFF063BB8)
    val CyanGlow = Color(0xFF06B6D4)
    val CyanBright = Color(0xFF38BDF8)
    val EmeraldBright = Color(0xFF10B981)
    val EmeraldDeep = Color(0xFF047857)
    val AmberBright = Color(0xFFF59E0B)
    val AmberDeep = Color(0xFFB45309)
    val CrimsonBright = Color(0xFFF43F5E)
    val CrimsonDeep = Color(0xFFBE123C)
    val IndigoBright = Color(0xFF6366F1)
    val IndigoDeep = Color(0xFF4338CA)
    val InkPrimary = Color(0xFF0B1528)
    val InkSecondary = Color(0xFF475569)
    val BorderLight = Color(0xFFDCE7F9)
}

private val ControlLightScheme = lightColorScheme(
    primary = CrystalColors.CobaltPrimary,
    onPrimary = Color.White,
    primaryContainer = Color(0xFFDBEAFE),
    onPrimaryContainer = CrystalColors.CobaltDeep,
    secondary = CrystalColors.CyanGlow,
    onSecondary = Color.White,
    secondaryContainer = Color(0xFFCFFAFE),
    onSecondaryContainer = Color(0xFF0E7490),
    tertiary = CrystalColors.IndigoBright,
    onTertiary = Color.White,
    background = CrystalColors.PorcelainBg,
    onBackground = CrystalColors.InkPrimary,
    surface = CrystalColors.PorcelainSurface,
    onSurface = CrystalColors.InkPrimary,
    surfaceVariant = CrystalColors.PorcelainSoft,
    onSurfaceVariant = CrystalColors.InkSecondary,
    outline = CrystalColors.BorderLight,
    error = CrystalColors.CrimsonDeep,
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
        colorScheme = ControlLightScheme,
        typography = ControlTypography,
        content = content
    )
}
