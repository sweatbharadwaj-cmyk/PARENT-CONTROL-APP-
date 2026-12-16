package com.aistudio.safenest.ui.components

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.aistudio.safenest.ui.theme.CrystalColors
import com.aistudio.safenest.ui.theme.JetBrainsMono
import kotlin.math.cos
import kotlin.math.sin

/**
 * Ambient Backdrop with starlit emerald/golden glints & brushed-gold orbital arcs in Dark Luxe mode,
 * or luminous floating waterdrop domes in Light Crystal mode.
 */
@Composable
fun WaterdropAmbientBackdrop(
    modifier: Modifier = Modifier,
    alertTint: Boolean = false
) {
    val theme = CrystalColors.activeTheme
    val isDark = theme.isDarkTheme
    Canvas(modifier = modifier.fillMaxSize()) {
        val w = size.width
        val h = size.height
        drawRect(
            brush = Brush.verticalGradient(
                colors = if (alertTint) {
                    if (isDark) listOf(Color(0xFF4C0D1D), theme.bgMid, theme.bgBot)
                    else listOf(Color(0xFFFFE4EC), theme.bgMid, theme.bgBot)
                } else {
                    listOf(theme.bgTop, theme.bgMid, theme.bgBot)
                }
            )
        )
        // Upper-left luminous dome
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(theme.orb1, theme.ice.copy(alpha = if (isDark) 0.08f else 0.14f), Color.Transparent),
                center = Offset(w * 0.14f, h * 0.08f),
                radius = w * 0.68f
            )
        )
        // Upper-right secondary light pool
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(theme.orb2, theme.orb2.copy(alpha = 0.10f), Color.Transparent),
                center = Offset(w * 0.90f, h * 0.22f),
                radius = w * 0.58f
            )
        )
        // Mid-left prism glow
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(theme.orb3, Color.Transparent),
                center = Offset(w * 0.12f, h * 0.56f),
                radius = w * 0.52f
            )
        )
        // Bottom-right caustic refraction
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(theme.orb4, theme.orb4.copy(alpha = 0.10f), Color.Transparent),
                center = Offset(w * 0.84f, h * 0.86f),
                radius = w * 0.65f
            )
        )

        if (isDark) {
            // Subtle brushed-gold orbital arcs
            drawCircle(
                color = Color(0x36F3D47E),
                radius = w * 0.28f,
                center = Offset(w * 0.88f, h * 0.14f),
                style = Stroke(width = 1.4.dp.toPx())
            )
            drawCircle(
                color = Color(0x2AF3D47E),
                radius = w * 0.20f,
                center = Offset(w * 0.08f, h * 0.74f),
                style = Stroke(width = 1.2.dp.toPx())
            )
            // Starlight dust glints & diamond sparkles
            val stars = listOf(
                Triple(0.08f, 0.12f, 2.2f),
                Triple(0.24f, 0.05f, 1.5f),
                Triple(0.45f, 0.14f, 1.9f),
                Triple(0.68f, 0.07f, 2.4f),
                Triple(0.86f, 0.18f, 1.8f),
                Triple(0.16f, 0.34f, 1.6f),
                Triple(0.58f, 0.39f, 2.1f),
                Triple(0.91f, 0.44f, 2.6f),
                Triple(0.09f, 0.62f, 2.0f),
                Triple(0.36f, 0.68f, 1.5f),
                Triple(0.75f, 0.64f, 2.2f),
                Triple(0.22f, 0.88f, 2.4f),
                Triple(0.61f, 0.91f, 1.7f),
                Triple(0.89f, 0.82f, 2.0f)
            )
            stars.forEachIndexed { idx, (sx, sy, rDp) ->
                val cx = w * sx
                val cy = h * sy
                drawCircle(
                    color = if (idx % 2 == 0) Color(0xB8FFF8DC) else Color(0x88F3D47E),
                    radius = rDp.dp.toPx(),
                    center = Offset(cx, cy)
                )
                if (idx % 4 == 0) {
                    val arm = (rDp * 3.4f).dp.toPx()
                    val diamond = Path().apply {
                        moveTo(cx, cy - arm)
                        lineTo(cx + arm * 0.24f, cy - arm * 0.24f)
                        lineTo(cx + arm, cy)
                        lineTo(cx + arm * 0.24f, cy + arm * 0.24f)
                        lineTo(cx, cy + arm)
                        lineTo(cx - arm * 0.24f, cy + arm * 0.24f)
                        lineTo(cx - arm, cy)
                        lineTo(cx - arm * 0.24f, cy - arm * 0.24f)
                        close()
                    }
                    drawPath(diamond, color = Color(0x88FFF6CF))
                }
            }
        } else {
            drawCircle(
                color = Color.White.copy(alpha = 0.42f),
                radius = w * 0.24f,
                center = Offset(w * 0.88f, h * 0.14f),
                style = Stroke(width = 1.5.dp.toPx())
            )
            drawCircle(
                color = Color.White.copy(alpha = 0.32f),
                radius = w * 0.16f,
                center = Offset(w * 0.10f, h * 0.72f),
                style = Stroke(width = 1.2.dp.toPx())
            )
        }
    }
}

/**
 * Frosted Crystal / Obsidian Gold Liquid Pill Button.
 */
@Composable
fun CrystalShineButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    topColor: Color = CrystalColors.WaterDropAqua,
    bottomColor: Color = CrystalColors.WaterDropSapphire,
    contentColor: Color? = null,
    enabled: Boolean = true,
    cornerRadius: Dp = 999.dp,
    contentPadding: PaddingValues = PaddingValues(horizontal = 16.dp, vertical = 12.dp)
) {
    val isDark = CrystalColors.isDark
    val shape = RoundedCornerShape(cornerRadius)
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (isPressed && enabled) 0.95f else 1f,
        animationSpec = spring(stiffness = Spring.StiffnessMediumLow, dampingRatio = Spring.DampingRatioMediumBouncy),
        label = "waterdropBtnScale"
    )
    val isNeutral = topColor == CrystalColors.QuartzBright || bottomColor == CrystalColors.QuartzDeep
    val isExplicitWhite = topColor == Color.White
    val alphaFactor = if (enabled) 1f else 0.50f

    val liquidTop = remember(topColor, isNeutral, isDark, isExplicitWhite) {
        when {
            isExplicitWhite -> Color.White.copy(alpha = 0.96f)
            isDark && isNeutral -> Color(0xD8875E18)
            isDark -> lerp(topColor, Color(0xFF6B4811), 0.32f).copy(alpha = 0.86f)
            isNeutral -> Color.White.copy(alpha = 0.68f)
            else -> lerp(topColor, Color.White, 0.58f).copy(alpha = 0.44f)
        }
    }
    val liquidMid = remember(topColor, bottomColor, isNeutral, isDark, isExplicitWhite) {
        when {
            isExplicitWhite -> Color(0xFFFFF8EE).copy(alpha = 0.90f)
            isDark && isNeutral -> Color(0xDE6E4A11)
            isDark -> lerp(topColor, bottomColor, 0.48f).copy(alpha = 0.82f)
            isNeutral -> Color(0xFFFFF1F8).copy(alpha = 0.46f)
            else -> lerp(topColor, bottomColor, 0.42f).copy(alpha = 0.28f)
        }
    }
    val liquidBot = remember(bottomColor, isNeutral, isDark, isExplicitWhite) {
        when {
            isExplicitWhite -> bottomColor.copy(alpha = 0.88f)
            isDark && isNeutral -> Color(0xE857390B)
            isDark -> lerp(bottomColor, Color(0xFF4D320A), 0.42f).copy(alpha = 0.90f)
            isNeutral -> Color(0xFFFCE7F3).copy(alpha = 0.52f)
            else -> lerp(bottomColor, Color.White, 0.28f).copy(alpha = 0.42f)
        }
    }

    val resolvedInk = when {
        isExplicitWhite -> CrystalColors.HeroWhiteBtnInk
        isDark && isNeutral -> Color(0xFFF1F5F9)
        isDark -> Color.White
        contentColor != null -> contentColor
        isNeutral -> CrystalColors.InkSecondary
        else -> lerp(bottomColor, CrystalColors.InkPrimary, 0.48f)
    }

    val rimBrush = if (isDark && !isExplicitWhite) {
        Brush.verticalGradient(
            colors = listOf(
                Color(0xD9F3D47E),
                topColor.copy(alpha = 0.55f),
                Color(0x99D8B25D)
            )
        )
    } else {
        Brush.verticalGradient(
            colors = listOf(
                Color.White.copy(alpha = 0.96f),
                topColor.copy(alpha = if (isNeutral) 0.32f else 0.48f),
                Color.White.copy(alpha = 0.84f)
            )
        )
    }

    Box(
        modifier = modifier
            .scale(scale)
            .defaultMinSize(minWidth = 48.dp, minHeight = 46.dp)
            .shadow(
                elevation = if (!enabled) 1.dp else if (isPressed) 3.dp else 10.dp,
                shape = shape,
                ambientColor = if (isDark) Color(0x44000000) else bottomColor.copy(alpha = 0.22f),
                spotColor = topColor.copy(alpha = 0.26f)
            )
            .clip(shape)
            .background(
                Brush.verticalGradient(
                    colors = listOf(
                        liquidTop.copy(alpha = liquidTop.alpha * alphaFactor),
                        liquidMid.copy(alpha = liquidMid.alpha * alphaFactor),
                        liquidBot.copy(alpha = liquidBot.alpha * alphaFactor)
                    )
                )
            )
            .drawWithContent {
                val inset = 2.dp.toPx()
                val cr = (minOf(size.height / 2f, cornerRadius.toPx()) - inset).coerceAtLeast(4f)
                drawRoundRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.White.copy(alpha = if (isDark && !isExplicitWhite) 0.28f else 0.82f),
                            Color.White.copy(alpha = if (isDark && !isExplicitWhite) 0.08f else 0.26f),
                            Color.Transparent
                        ),
                        startY = inset,
                        endY = size.height * 0.54f
                    ),
                    topLeft = Offset(inset * 1.5f, inset),
                    size = Size((size.width - inset * 3f).coerceAtLeast(0f), size.height * 0.48f),
                    cornerRadius = CornerRadius(cr, cr)
                )
                drawOval(
                    color = Color.White.copy(alpha = if (isDark && !isExplicitWhite) 0.48f else 0.90f),
                    topLeft = Offset(size.width * 0.08f, size.height * 0.14f),
                    size = Size(size.height * 0.22f, size.height * 0.11f)
                )
                drawRoundRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.Transparent,
                            Color.White.copy(alpha = if (isDark && !isExplicitWhite) 0.14f else 0.46f)
                        ),
                        startY = size.height * 0.68f,
                        endY = size.height - inset
                    ),
                    topLeft = Offset(inset * 2f, size.height * 0.66f),
                    size = Size((size.width - inset * 4f).coerceAtLeast(0f), size.height * 0.30f),
                    cornerRadius = CornerRadius(cr, cr)
                )
                drawContent()
            }
            .border(width = 1.4.dp, brush = rimBrush, shape = shape)
            .clickable(
                enabled = enabled,
                interactionSource = interactionSource,
                indication = ripple(color = topColor.copy(alpha = 0.28f)),
                role = Role.Button,
                onClick = onClick
            )
            .padding(contentPadding),
        contentAlignment = Alignment.Center
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.Center
        ) {
            if (icon != null) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = resolvedInk,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(Modifier.width(7.dp))
            }
            Text(
                text = text,
                color = resolvedInk,
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.ExtraBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

/**
 * Primary Liquid Action Pill CTA (Glossy Olive-Gold Pill in Emerald Jewel, Luminous Gold in Golden Luxe, Crystal Drop in Light Themes).
 */
@Composable
fun RainbowCrystalButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    enabled: Boolean = true,
    cornerRadius: Dp = 999.dp,
    contentPadding: PaddingValues = PaddingValues(horizontal = 18.dp, vertical = 13.dp)
) {
    val isDark = CrystalColors.isDark
    val ctaColors = CrystalColors.activeTheme.ctaGradient
    val avgLum = ctaColors.map { it.luminance() }.average()
    val ctaInk = if (avgLum > 0.52) CrystalColors.HeroWhiteBtnInk else Color.White
    val shape = RoundedCornerShape(cornerRadius)
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (isPressed && enabled) 0.95f else 1f,
        animationSpec = spring(stiffness = Spring.StiffnessMediumLow, dampingRatio = Spring.DampingRatioMediumBouncy),
        label = "liquidCtaScale"
    )
    Box(
        modifier = modifier
            .scale(scale)
            .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
            .shadow(
                elevation = if (isPressed) 4.dp else 14.dp,
                shape = shape,
                ambientColor = CrystalColors.WaterDropAqua.copy(alpha = 0.36f),
                spotColor = CrystalColors.WaterDropCyan.copy(alpha = 0.42f)
            )
            .clip(shape)
            .background(
                Brush.verticalGradient(colors = ctaColors)
            )
            .drawWithContent {
                val inset = 2.dp.toPx()
                val cr = (minOf(size.height / 2f, cornerRadius.toPx()) - inset).coerceAtLeast(4f)
                drawRoundRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.White.copy(alpha = 0.56f),
                            Color.White.copy(alpha = 0.14f),
                            Color.Transparent
                        ),
                        startY = inset,
                        endY = size.height * 0.56f
                    ),
                    topLeft = Offset(inset * 1.5f, inset),
                    size = Size((size.width - inset * 3f).coerceAtLeast(0f), size.height * 0.48f),
                    cornerRadius = CornerRadius(cr, cr)
                )
                drawOval(
                    color = Color.White.copy(alpha = 0.78f),
                    topLeft = Offset(size.width * 0.07f, size.height * 0.14f),
                    size = Size(size.height * 0.24f, size.height * 0.11f)
                )
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(Color.Transparent, Color(0x44FEF3C7)),
                        startY = size.height * 0.72f,
                        endY = size.height
                    )
                )
                drawContent()
            }
            .border(
                width = 1.6.dp,
                brush = Brush.verticalGradient(
                    if (isDark) CrystalColors.GoldRimList
                    else listOf(Color.White.copy(alpha = 0.96f), Color(0x88F9A8D4), Color.White.copy(alpha = 0.78f))
                ),
                shape = shape
            )
            .clickable(
                enabled = enabled,
                interactionSource = interactionSource,
                indication = ripple(color = Color.White.copy(alpha = 0.45f)),
                role = Role.Button,
                onClick = onClick
            )
            .padding(contentPadding),
        contentAlignment = Alignment.Center
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.Center
        ) {
            if (icon != null) {
                Icon(icon, contentDescription = null, tint = ctaInk, modifier = Modifier.size(19.dp))
                Spacer(Modifier.width(8.dp))
            }
            Text(
                text = text,
                color = ctaInk,
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.ExtraBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

/**
 * 360-Degree Gold-Bezeled Obsidian Orb (Dark Luxe) / Spherical Waterdrop Button (Light Crystal).
 */
@Composable
fun CrystalCircleButton(
    onClick: () -> Unit,
    contentDescriptionText: String,
    modifier: Modifier = Modifier,
    size: Dp = 48.dp,
    topColor: Color = CrystalColors.WaterDropAqua,
    bottomColor: Color = CrystalColors.WaterDropSapphire,
    badgeCount: Int = 0,
    content: @Composable () -> Unit
) {
    val isDark = CrystalColors.isDark
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (isPressed) 0.91f else 1f,
        animationSpec = spring(stiffness = Spring.StiffnessMediumLow, dampingRatio = Spring.DampingRatioMediumBouncy),
        label = "waterdropOrbScale"
    )

    Box(
        modifier = modifier
            .size(size)
            .scale(scale)
            .semantics { contentDescription = contentDescriptionText },
        contentAlignment = Alignment.Center
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .shadow(
                    elevation = if (isPressed) 3.dp else 10.dp,
                    shape = CircleShape,
                    ambientColor = if (isDark) Color(0x66000000) else bottomColor.copy(alpha = 0.28f),
                    spotColor = topColor.copy(alpha = 0.34f)
                )
                .clip(CircleShape)
                .background(
                    if (isDark) {
                        Brush.radialGradient(
                            colors = listOf(
                                lerp(topColor, Color(0xFF7B5416), 0.45f),
                                Color(0xEA63420D),
                                Color(0xFA52360A)
                            ),
                            center = Offset(24f, 18f)
                        )
                    } else {
                        Brush.radialGradient(
                            colors = listOf(
                                Color.White.copy(alpha = 0.72f),
                                topColor.copy(alpha = 0.32f),
                                bottomColor.copy(alpha = 0.56f)
                            ),
                            center = Offset(28f, 20f)
                        )
                    }
                )
                .drawWithContent {
                    drawOval(
                        brush = Brush.verticalGradient(
                            colors = listOf(
                                Color.White.copy(alpha = if (isDark) 0.34f else 0.88f),
                                Color.White.copy(alpha = if (isDark) 0.08f else 0.22f),
                                Color.Transparent
                            ),
                            startY = this.size.height * 0.04f,
                            endY = this.size.height * 0.50f
                        ),
                        topLeft = Offset(this.size.width * 0.14f, this.size.height * 0.05f),
                        size = Size(this.size.width * 0.72f, this.size.height * 0.42f)
                    )
                    drawCircle(
                        color = Color.White.copy(alpha = if (isDark) 0.55f else 0.95f),
                        radius = this.size.minDimension * 0.075f,
                        center = Offset(this.size.width * 0.28f, this.size.height * 0.24f)
                    )
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(
                                (if (isDark) Color(0x44F3D47E) else Color.White.copy(alpha = 0.62f)),
                                Color.Transparent
                            ),
                            center = Offset(this.size.width * 0.54f, this.size.height * 0.90f),
                            radius = this.size.minDimension * 0.46f
                        )
                    )
                    drawContent()
                }
                .border(
                    width = if (isDark) 1.8.dp else 1.6.dp,
                    brush = if (isDark) {
                        Brush.sweepGradient(CrystalColors.GoldRimList)
                    } else {
                        Brush.verticalGradient(
                            colors = listOf(
                                Color.White.copy(alpha = 0.98f),
                                topColor.copy(alpha = 0.45f),
                                Color.White.copy(alpha = 0.86f)
                            )
                        )
                    },
                    shape = CircleShape
                )
                .clickable(
                    interactionSource = interactionSource,
                    indication = ripple(color = Color.White.copy(alpha = 0.45f)),
                    role = Role.Button,
                    onClick = onClick
                ),
            contentAlignment = Alignment.Center
        ) {
            content()
        }

        if (badgeCount > 0) {
            Box(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .size(20.dp)
                    .shadow(5.dp, CircleShape, ambientColor = CrystalColors.RubyPrimary)
                    .clip(CircleShape)
                    .background(
                        Brush.verticalGradient(
                            listOf(Color(0xE8FB7185), Color(0xE8E11D48))
                        )
                    )
                    .border(1.4.dp, Color.White, CircleShape),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = if (badgeCount > 9) "9+" else badgeCount.toString(),
                    color = Color.White,
                    fontSize = 9.sp,
                    fontFamily = JetBrainsMono,
                    fontWeight = FontWeight.ExtraBold
                )
            }
        }
    }
}

/**
 * 360-Degree Brushed-Gold Bezeled Medallion Avatar / Icon Sphere.
 */
@Composable
fun CrystalCircleThumbnail(
    initials: String,
    topColor: Color,
    bottomColor: Color,
    modifier: Modifier = Modifier,
    size: Dp = 46.dp,
    icon: ImageVector? = null
) {
    val isDark = CrystalColors.isDark
    val isLight = topColor.luminance() > 0.72f
    val fgColor = if (isLight && !isDark) Color(0xFF2D123D) else Color.White
    Box(
        modifier = modifier
            .size(size)
            .shadow(
                elevation = 9.dp,
                shape = CircleShape,
                ambientColor = if (isDark) Color(0x554A2C06) else bottomColor.copy(alpha = 0.28f),
                spotColor = topColor.copy(alpha = 0.32f)
            )
            .clip(CircleShape)
            .background(
                Brush.linearGradient(
                    colors = if (isDark) {
                        listOf(
                            lerp(topColor, Color(0xFF7B5416), 0.28f),
                            lerp(topColor, bottomColor, 0.55f),
                            lerp(bottomColor, Color(0xFF4D320A), 0.35f)
                        )
                    } else {
                        listOf(
                            lerp(topColor, Color.White, 0.26f).copy(alpha = 0.78f),
                            topColor.copy(alpha = 0.68f),
                            bottomColor.copy(alpha = 0.82f)
                        )
                    }
                )
            )
            .drawWithContent {
                drawOval(
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.White.copy(alpha = if (isDark) 0.42f else 0.78f),
                            Color.White.copy(alpha = 0.12f),
                            Color.Transparent
                        ),
                        startY = this.size.height * 0.04f,
                        endY = this.size.height * 0.48f
                    ),
                    topLeft = Offset(this.size.width * 0.14f, this.size.height * 0.05f),
                    size = Size(this.size.width * 0.72f, this.size.height * 0.40f)
                )
                drawCircle(
                    color = Color.White.copy(alpha = if (isDark) 0.68f else 0.90f),
                    radius = this.size.minDimension * 0.065f,
                    center = Offset(this.size.width * 0.28f, this.size.height * 0.24f)
                )
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(
                            (if (isDark) Color(0x55F3D47E) else Color.White.copy(alpha = 0.48f)),
                            Color.Transparent
                        ),
                        center = Offset(this.size.width * 0.50f, this.size.height * 0.90f),
                        radius = this.size.minDimension * 0.44f
                    )
                )
                drawContent()
            }
            .border(
                width = if (isDark) 2.dp else 1.6.dp,
                brush = if (isDark) {
                    Brush.sweepGradient(CrystalColors.GoldRimList)
                } else {
                    Brush.verticalGradient(
                        listOf(Color.White.copy(alpha = 0.96f), topColor.copy(alpha = 0.36f), Color.White.copy(alpha = 0.80f))
                    )
                },
                shape = CircleShape
            ),
        contentAlignment = Alignment.Center
    ) {
        if (icon != null) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = fgColor,
                modifier = Modifier.size(size * 0.50f)
            )
        } else {
            Text(
                text = initials.take(2).uppercase(),
                color = fgColor,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.ExtraBold
            )
        }
    }
}

/**
 * Translucent Frosted Glass Card:
 * Deep obsidian-emerald frosted glass with brushed gold rim in Dark Luxe mode,
 * or glacial waterdrop glass in Light Crystal mode.
 */
@Composable
fun CrystalCard(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 24.dp,
    contentPadding: PaddingValues = PaddingValues(16.dp),
    content: @Composable ColumnScope.() -> Unit
) {
    val isDark = CrystalColors.isDark
    val shape = RoundedCornerShape(cornerRadius)
    Column(
        modifier = modifier
            .fillMaxWidth()
            .shadow(
                elevation = 12.dp,
                shape = shape,
                ambientColor = if (isDark) Color(0x66000000) else CrystalColors.WaterDropAqua.copy(alpha = 0.14f),
                spotColor = if (isDark) Color(0x44000000) else CrystalColors.WaterDropCyan.copy(alpha = 0.16f)
            )
            .clip(shape)
            .background(
                Brush.linearGradient(
                    colors = if (isDark) {
                        listOf(
                            Color(0xD8875E18),
                            Color(0xD46E4A11),
                            Color(0xDC57390B)
                        )
                    } else {
                        listOf(
                            Color.White.copy(alpha = 0.72f),
                            Color(0xFFFFF5FA).copy(alpha = 0.56f),
                            Color(0xFFFFEDF7).copy(alpha = 0.46f)
                        )
                    }
                )
            )
            .drawWithContent {
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.White.copy(alpha = if (isDark) 0.14f else 0.62f),
                            Color.White.copy(alpha = if (isDark) 0.03f else 0.12f),
                            Color.Transparent
                        ),
                        startY = 0f,
                        endY = size.height * 0.28f
                    )
                )
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.Transparent,
                            (if (isDark) Color(0x26F3D47E) else Color.White.copy(alpha = 0.30f))
                        ),
                        startY = size.height * 0.84f,
                        endY = size.height
                    )
                )
                drawContent()
            }
            .border(
                width = 1.4.dp,
                brush = Brush.linearGradient(
                    if (isDark) {
                        listOf(
                            Color(0xAAFFF4D2),
                            Color(0x66D8B25D),
                            Color(0x99F3D47E),
                            Color(0x44D8B25D)
                        )
                    } else {
                        listOf(
                            Color.White.copy(alpha = 0.96f),
                            CrystalColors.WaterDropIce.copy(alpha = 0.55f),
                            Color.White.copy(alpha = 0.84f),
                            CrystalColors.WaterDropCyan.copy(alpha = 0.36f)
                        )
                    }
                ),
                shape = shape
            )
            .padding(contentPadding),
        content = content
    )
}

/**
 * Luminous Hero Card with brushed gold bevel in Dark Luxe mode or liquid waterdrop glass in Light Crystal mode.
 */
@Composable
fun CrystalHeroCard(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 28.dp,
    content: @Composable ColumnScope.() -> Unit
) {
    val isDark = CrystalColors.isDark
    val shape = RoundedCornerShape(cornerRadius)
    Column(
        modifier = modifier
            .fillMaxWidth()
            .shadow(
                elevation = 16.dp,
                shape = shape,
                ambientColor = if (isDark) Color(0x88000000) else CrystalColors.WaterDropAqua.copy(alpha = 0.32f),
                spotColor = if (isDark) Color(0x55D8B25D) else CrystalColors.WaterDropSapphire.copy(alpha = 0.36f)
            )
            .clip(shape)
            .background(
                Brush.linearGradient(
                    colors = CrystalColors.activeTheme.heroGradient
                )
            )
            .drawWithContent {
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = if (isDark) {
                            listOf(Color(0x3CF3D47E), Color(0x24FB923C), Color.Transparent)
                        } else {
                            listOf(Color(0x6CE9D5FF), Color(0x2AF9A8D4), Color.Transparent)
                        },
                        center = Offset(size.width * 0.88f, size.height * 0.10f),
                        radius = size.width * 0.62f
                    )
                )
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(
                            Color(if (isDark) 0x33FBBF24 else 0x52FDE68A),
                            Color.Transparent
                        ),
                        center = Offset(size.width * 0.10f, size.height * 0.94f),
                        radius = size.width * 0.52f
                    )
                )
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(Color.White.copy(alpha = if (isDark) 0.18f else 0.36f), Color.Transparent),
                        startY = 0f,
                        endY = size.height * 0.32f
                    )
                )
                drawContent()
            }
            .border(
                width = 1.6.dp,
                brush = Brush.linearGradient(
                    if (isDark) {
                        listOf(
                            Color(0xE6FFF4D2),
                            Color(0x99D8B25D),
                            Color(0xCCF3D47E)
                        )
                    } else {
                        listOf(
                            Color.White.copy(alpha = 0.94f),
                            Color(0x99F9A8D4),
                            Color.White.copy(alpha = 0.68f)
                        )
                    }
                ),
                shape = shape
            )
            .padding(18.dp),
        content = content
    )
}

/**
 * Polished Tag Badge with automatic contrast lifting when dark luxe themes are active.
 */
@Composable
fun CrystalSquareTag(
    text: String,
    bgColor: Color,
    textColor: Color,
    modifier: Modifier = Modifier
) {
    val isDark = CrystalColors.isDark
    val resolvedBgTop = if (isDark) {
        lerp(bgColor, Color(0xFF68460F), 0.48f).copy(alpha = 0.86f)
    } else {
        lerp(bgColor, Color.White, 0.35f).copy(alpha = (bgColor.alpha + 0.18f).coerceAtMost(0.76f))
    }
    val resolvedBgBot = if (isDark) {
        lerp(bgColor, Color(0xFF4A3008), 0.56f).copy(alpha = 0.92f)
    } else {
        bgColor.copy(alpha = bgColor.alpha.coerceIn(0.22f, 0.52f))
    }
    val resolvedText = if (isDark && textColor.luminance() < 0.42f) {
        lerp(textColor, Color.White, 0.74f)
    } else {
        textColor
    }

    val shape = CircleShape
    Box(
        modifier = modifier
            .shadow(3.dp, shape, ambientColor = resolvedText.copy(alpha = 0.16f))
            .clip(shape)
            .background(
                Brush.verticalGradient(colors = listOf(resolvedBgTop, resolvedBgBot))
            )
            .drawWithContent {
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(Color.White.copy(alpha = if (isDark) 0.16f else 0.64f), Color.Transparent),
                        startY = 0f,
                        endY = size.height * 0.54f
                    )
                )
                drawContent()
            }
            .border(
                width = 1.1.dp,
                brush = Brush.verticalGradient(
                    if (isDark) listOf(Color(0x99F3D47E), resolvedText.copy(alpha = 0.34f))
                    else listOf(Color.White.copy(alpha = 0.92f), resolvedText.copy(alpha = 0.34f))
                ),
                shape = shape
            )
            .padding(horizontal = 10.dp, vertical = 4.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = text,
            color = resolvedText,
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.ExtraBold,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

/**
 * Interactive Filter / Mode Pill with glossy Olive-Lime active pill in Dark Luxe mode.
 */
@Composable
fun WaterdropPill(
    text: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    accentColor: Color = CrystalColors.WaterDropAqua
) {
    val isDark = CrystalColors.isDark
    val shape = CircleShape
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (isPressed) 0.95f else 1f,
        animationSpec = spring(stiffness = Spring.StiffnessMediumLow, dampingRatio = Spring.DampingRatioMediumBouncy),
        label = "waterdropPillScale"
    )
    val ink = when {
        isDark && selected -> Color.White
        isDark -> Color(0xFFF6E2B3)
        selected -> lerp(accentColor, Color(0xFF2D123D), 0.42f)
        else -> CrystalColors.InkSecondary
    }
    Box(
        modifier = modifier
            .scale(scale)
            .defaultMinSize(minHeight = 40.dp)
            .shadow(
                elevation = if (selected) 8.dp else 2.dp,
                shape = shape,
                ambientColor = accentColor.copy(alpha = 0.22f)
            )
            .clip(shape)
            .background(
                Brush.verticalGradient(
                    colors = if (isDark) {
                        if (selected) {
                            listOf(
                                lerp(accentColor, Color(0xFFE69D18), 0.35f).copy(alpha = 0.94f),
                                lerp(accentColor, Color(0xFFC67C0C), 0.50f).copy(alpha = 0.96f),
                                lerp(accentColor, Color(0xFF9A5B06), 0.55f).copy(alpha = 0.96f)
                            )
                        } else {
                            listOf(
                                Color(0xC8755013),
                                Color(0xD857390B)
                            )
                        }
                    } else {
                        if (selected) {
                            listOf(
                                Color.White.copy(alpha = 0.72f),
                                accentColor.copy(alpha = 0.30f),
                                accentColor.copy(alpha = 0.42f)
                            )
                        } else {
                            listOf(
                                Color.White.copy(alpha = 0.62f),
                                Color(0xFFFCE7F3).copy(alpha = 0.34f)
                            )
                        }
                    }
                )
            )
            .drawWithContent {
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.White.copy(alpha = if (isDark) 0.22f else 0.78f),
                            Color.Transparent
                        ),
                        startY = 0f,
                        endY = size.height * 0.52f
                    )
                )
                drawContent()
            }
            .border(
                width = if (selected) 1.5.dp else 1.1.dp,
                brush = Brush.verticalGradient(
                    if (isDark) {
                        listOf(
                            if (selected) Color(0xE6FFF4D2) else Color(0x70D8B25D),
                            if (selected) accentColor.copy(alpha = 0.72f) else Color(0x36D8B25D)
                        )
                    } else {
                        listOf(
                            Color.White.copy(alpha = 0.96f),
                            if (selected) accentColor.copy(alpha = 0.62f) else Color.White.copy(alpha = 0.55f)
                        )
                    }
                ),
                shape = shape
            )
            .clickable(
                interactionSource = interactionSource,
                indication = ripple(color = accentColor.copy(alpha = 0.25f)),
                role = Role.Button,
                onClick = onClick
            )
            .padding(horizontal = 13.dp, vertical = 8.dp),
        contentAlignment = Alignment.Center
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center) {
            if (icon != null) {
                Icon(icon, contentDescription = null, tint = ink, modifier = Modifier.size(15.dp))
                Spacer(Modifier.width(5.dp))
            }
            Text(
                text = text,
                color = ink,
                style = MaterialTheme.typography.labelLarge,
                fontWeight = if (selected) FontWeight.ExtraBold else FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

/**
 * 4-Gauge Dark-Radial Cockpit Telemetry Dial (with radial well & perimeter ticks in Dark Luxe mode).
 */
@Composable
fun CrystalCircularGauge(
    progress: Float,
    centerValue: String,
    centerSubtitle: String,
    ringColor: Color = Color(0xFF67E8F9),
    trackColor: Color = Color.White.copy(alpha = 0.28f),
    textColor: Color = Color.White,
    size: Dp = 74.dp
) {
    val isDark = CrystalColors.isDark
    val clamped = progress.coerceIn(0f, 1f)
    Box(modifier = Modifier.size(size), contentAlignment = Alignment.Center) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = this.size.width
            val h = this.size.height
            val cx = w / 2f
            val cy = h / 2f
            val stroke = 7.dp.toPx()
            val inset = stroke / 2f
            val arcSize = Size(w - stroke, h - stroke)

            if (isDark) {
                // Burnished bronze radial cockpit dial well
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(Color(0xFF684514), Color(0xFF462C0B), Color(0xFF2F1D06)),
                        center = Offset(cx, cy),
                        radius = w * 0.5f
                    )
                )
                // Brushed-gold outer cockpit hairline
                drawCircle(
                    color = Color(0x99FDE68A),
                    radius = (w / 2f) - 1.dp.toPx(),
                    center = Offset(cx, cy),
                    style = Stroke(width = 1.2.dp.toPx())
                )
                // 12 radial instrument ticks
                val outerR = (w / 2f) - stroke - 1.5.dp.toPx()
                val innerR = outerR - 3.5.dp.toPx()
                for (i in 0 until 12) {
                    val deg = i * 30.0
                    val rad = Math.toRadians(deg)
                    val x1 = cx + (cos(rad) * innerR).toFloat()
                    val y1 = cy + (sin(rad) * innerR).toFloat()
                    val x2 = cx + (cos(rad) * outerR).toFloat()
                    val y2 = cy + (sin(rad) * outerR).toFloat()
                    drawLine(
                        color = Color(0x55FFF4D2),
                        start = Offset(x1, y1),
                        end = Offset(x2, y2),
                        strokeWidth = 1.dp.toPx()
                    )
                }
            }

            drawArc(
                color = if (isDark) Color.White.copy(alpha = 0.16f) else trackColor,
                startAngle = -90f,
                sweepAngle = 360f,
                useCenter = false,
                topLeft = Offset(inset, inset),
                size = arcSize,
                style = Stroke(width = stroke, cap = StrokeCap.Round)
            )
            drawArc(
                brush = Brush.sweepGradient(
                    colors = if (isDark) listOf(Color(0xFFF3D47E), ringColor, Color(0xFFFB923C), Color(0xFFF3D47E))
                    else listOf(Color.White, ringColor, Color(0xFFFB923C), Color.White)
                ),
                startAngle = -90f,
                sweepAngle = 360f * clamped,
                useCenter = false,
                topLeft = Offset(inset, inset),
                size = arcSize,
                style = Stroke(width = stroke, cap = StrokeCap.Round)
            )
        }
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(
                text = centerValue,
                color = textColor,
                style = MaterialTheme.typography.titleMedium,
                fontFamily = JetBrainsMono,
                fontWeight = FontWeight.ExtraBold
            )
            Text(
                text = centerSubtitle,
                color = textColor.copy(alpha = 0.88f),
                style = MaterialTheme.typography.labelSmall
            )
        }
    }
}

