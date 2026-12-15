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
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.lerp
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

/**
 * Flagship Diamond-Glass Crystal-Shine Squircle Button (ZERO black, ZERO blue, ZERO pill capsules).
 * Features:
 * - Springy physical press-scale response (1.0f -> 0.95f)
 * - 3-stop jewel crystal gradient + curved mirror-glass specular dome + diagonal diamond sheen
 * - Caustic bottom bounce shimmer + iridescent luminous pearl bevel rim
 */
@Composable
fun CrystalShineButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    topColor: Color = CrystalColors.MagentaBright,
    bottomColor: Color = CrystalColors.VioletDeep,
    contentColor: Color = Color.White,
    enabled: Boolean = true,
    cornerRadius: Dp = 16.dp,
    contentPadding: PaddingValues = PaddingValues(horizontal = 16.dp, vertical = 12.dp)
) {
    val shape = RoundedCornerShape(cornerRadius)
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (isPressed && enabled) 0.95f else 1f,
        animationSpec = spring(stiffness = Spring.StiffnessMediumLow, dampingRatio = Spring.DampingRatioMediumBouncy),
        label = "crystalBtnScale"
    )
    val alphaFactor = if (enabled) 1f else 0.52f
    val midColor = remember(topColor, bottomColor) { lerp(topColor, bottomColor, 0.46f) }
    val glossTop = remember(topColor) { lerp(topColor, Color.White, 0.22f) }

    Box(
        modifier = modifier
            .scale(scale)
            .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
            .shadow(
                elevation = if (!enabled) 2.dp else if (isPressed) 5.dp else 15.dp,
                shape = shape,
                ambientColor = bottomColor.copy(alpha = 0.56f),
                spotColor = bottomColor.copy(alpha = 0.68f)
            )
            .clip(shape)
            .background(
                Brush.linearGradient(
                    colors = listOf(
                        glossTop.copy(alpha = alphaFactor),
                        midColor.copy(alpha = alphaFactor),
                        bottomColor.copy(alpha = alphaFactor)
                    )
                )
            )
            .drawWithContent {
                val inset = 2.dp.toPx()
                val cr = (cornerRadius.toPx() - inset).coerceAtLeast(4f)
                // Upper curved mirror-glass crystal dome reflection
                drawRoundRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.White.copy(alpha = 0.55f),
                            Color.White.copy(alpha = 0.16f),
                            Color.Transparent
                        ),
                        startY = inset,
                        endY = size.height * 0.54f
                    ),
                    topLeft = Offset(inset, inset),
                    size = Size((size.width - inset * 2f).coerceAtLeast(0f), size.height * 0.50f),
                    cornerRadius = CornerRadius(cr, cr)
                )
                // Diagonal diamond prism gleam
                drawRect(
                    brush = Brush.linearGradient(
                        colors = listOf(
                            Color.Transparent,
                            Color.White.copy(alpha = 0.22f),
                            Color.Transparent
                        ),
                        start = Offset(0f, 0f),
                        end = Offset(size.width * 0.62f, size.height)
                    )
                )
                // Bottom caustic warm glass refraction glow
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.Transparent,
                            Color.White.copy(alpha = 0.24f)
                        ),
                        startY = size.height * 0.76f,
                        endY = size.height
                    )
                )
                drawContent()
            }
            .border(
                width = 1.5.dp,
                brush = Brush.verticalGradient(
                    colors = listOf(
                        Color.White.copy(alpha = 0.90f),
                        Color.White.copy(alpha = 0.24f),
                        Color.White.copy(alpha = 0.52f)
                    )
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
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = contentColor,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(Modifier.width(8.dp))
            }
            Text(
                text = text,
                color = contentColor,
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.ExtraBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

/**
 * Full-Spectrum Rainbow Crystal Primary Action Button (Ruby -> Orange -> Gold -> Magenta -> Violet).
 */
@Composable
fun RainbowCrystalButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    enabled: Boolean = true,
    cornerRadius: Dp = 16.dp,
    contentPadding: PaddingValues = PaddingValues(horizontal = 16.dp, vertical = 13.dp)
) {
    val shape = RoundedCornerShape(cornerRadius)
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (isPressed && enabled) 0.96f else 1f,
        animationSpec = spring(stiffness = Spring.StiffnessMediumLow, dampingRatio = Spring.DampingRatioMediumBouncy),
        label = "rainbowBtnScale"
    )
    Box(
        modifier = modifier
            .scale(scale)
            .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
            .shadow(
                elevation = if (isPressed) 5.dp else 16.dp,
                shape = shape,
                ambientColor = CrystalColors.MagentaPrimary.copy(alpha = 0.55f),
                spotColor = CrystalColors.OrangePrimary.copy(alpha = 0.62f)
            )
            .clip(shape)
            .background(
                Brush.horizontalGradient(
                    colors = listOf(
                        CrystalColors.RubyBright,
                        CrystalColors.OrangeBright,
                        CrystalColors.MagentaBright,
                        CrystalColors.VioletBright
                    )
                )
            )
            .drawWithContent {
                val inset = 2.dp.toPx()
                val cr = (cornerRadius.toPx() - inset).coerceAtLeast(4f)
                drawRoundRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(Color.White.copy(alpha = 0.54f), Color.White.copy(alpha = 0.12f), Color.Transparent),
                        startY = inset,
                        endY = size.height * 0.54f
                    ),
                    topLeft = Offset(inset, inset),
                    size = Size((size.width - inset * 2f).coerceAtLeast(0f), size.height * 0.50f),
                    cornerRadius = CornerRadius(cr, cr)
                )
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(Color.Transparent, Color.White.copy(alpha = 0.24f)),
                        startY = size.height * 0.78f,
                        endY = size.height
                    )
                )
                drawContent()
            }
            .border(
                width = 1.6.dp,
                brush = Brush.verticalGradient(
                    listOf(Color.White.copy(alpha = 0.94f), Color.White.copy(alpha = 0.30f), Color.White.copy(alpha = 0.60f))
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
                Icon(icon, contentDescription = null, tint = Color.White, modifier = Modifier.size(19.dp))
                Spacer(Modifier.width(8.dp))
            }
            Text(
                text = text,
                color = Color.White,
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.ExtraBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

/**
 * True 360-degree Spherical Diamond Crystal Button (Solid rainbow jewel fill — NEVER transparent, NEVER black/blue).
 */
@Composable
fun CrystalCircleButton(
    onClick: () -> Unit,
    contentDescriptionText: String,
    modifier: Modifier = Modifier,
    size: Dp = 48.dp,
    topColor: Color = CrystalColors.MagentaBright,
    bottomColor: Color = CrystalColors.VioletDeep,
    badgeCount: Int = 0,
    content: @Composable () -> Unit
) {
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (isPressed) 0.91f else 1f,
        animationSpec = spring(stiffness = Spring.StiffnessMediumLow, dampingRatio = Spring.DampingRatioMediumBouncy),
        label = "crystalCircleScale"
    )
    val glossTop = remember(topColor) { lerp(topColor, Color.White, 0.24f) }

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
                    elevation = if (isPressed) 4.dp else 13.dp,
                    shape = CircleShape,
                    ambientColor = bottomColor.copy(alpha = 0.58f),
                    spotColor = bottomColor.copy(alpha = 0.70f)
                )
                .clip(CircleShape)
                .background(
                    Brush.linearGradient(
                        colors = listOf(glossTop, topColor, bottomColor)
                    )
                )
                .drawWithContent {
                    // Spherical diamond crown reflection
                    drawOval(
                        brush = Brush.verticalGradient(
                            colors = listOf(
                                Color.White.copy(alpha = 0.68f),
                                Color.White.copy(alpha = 0.16f),
                                Color.Transparent
                            ),
                            startY = this.size.height * 0.04f,
                            endY = this.size.height * 0.52f
                        ),
                        topLeft = Offset(this.size.width * 0.14f, this.size.height * 0.05f),
                        size = Size(this.size.width * 0.72f, this.size.height * 0.44f)
                    )
                    // Lower caustic orb glow
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(Color.White.copy(alpha = 0.34f), Color.Transparent),
                            center = Offset(this.size.width * 0.52f, this.size.height * 0.92f),
                            radius = this.size.minDimension * 0.46f
                        )
                    )
                    drawContent()
                }
                .border(
                    width = 1.8.dp,
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.White.copy(alpha = 0.96f),
                            Color.White.copy(alpha = 0.28f),
                            Color.White.copy(alpha = 0.56f)
                        )
                    ),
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
                    .shadow(6.dp, CircleShape, ambientColor = CrystalColors.RubyDeep)
                    .clip(CircleShape)
                    .background(
                        Brush.verticalGradient(
                            listOf(CrystalColors.RubyBright, CrystalColors.RubyDeep)
                        )
                    )
                    .border(1.5.dp, Color.White, CircleShape),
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
 * 360-Degree Crystal Polished Circular Avatar / App Jewel Orb with real glass specular sheen.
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
    val glossTop = remember(topColor) { lerp(topColor, Color.White, 0.22f) }
    Box(
        modifier = modifier
            .size(size)
            .shadow(
                elevation = 11.dp,
                shape = CircleShape,
                ambientColor = bottomColor.copy(alpha = 0.50f),
                spotColor = bottomColor.copy(alpha = 0.62f)
            )
            .clip(CircleShape)
            .background(Brush.linearGradient(listOf(glossTop, topColor, bottomColor)))
            .drawWithContent {
                drawOval(
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.White.copy(alpha = 0.65f),
                            Color.White.copy(alpha = 0.14f),
                            Color.Transparent
                        ),
                        startY = this.size.height * 0.04f,
                        endY = this.size.height * 0.50f
                    ),
                    topLeft = Offset(this.size.width * 0.14f, this.size.height * 0.05f),
                    size = Size(this.size.width * 0.72f, this.size.height * 0.42f)
                )
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(Color.White.copy(alpha = 0.30f), Color.Transparent),
                        center = Offset(this.size.width * 0.5f, this.size.height * 0.92f),
                        radius = this.size.minDimension * 0.44f
                    )
                )
                drawContent()
            }
            .border(
                width = 1.8.dp,
                brush = Brush.verticalGradient(
                    listOf(Color.White.copy(alpha = 0.95f), Color.White.copy(alpha = 0.24f), Color.White.copy(alpha = 0.54f))
                ),
                shape = CircleShape
            ),
        contentAlignment = Alignment.Center
    ) {
        if (icon != null) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = Color.White,
                modifier = Modifier.size(size * 0.50f)
            )
        } else {
            Text(
                text = initials.take(2).uppercase(),
                color = Color.White,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.ExtraBold
            )
        }
    }
}

/**
 * Opal-Pearl Crystal Silk Card with iridescent rainbow-tinted luminous crystal border.
 * Strictly zero black shadow, zero blue surface.
 */
@Composable
fun CrystalCard(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 22.dp,
    contentPadding: PaddingValues = PaddingValues(16.dp),
    content: @Composable ColumnScope.() -> Unit
) {
    val shape = RoundedCornerShape(cornerRadius)
    Column(
        modifier = modifier
            .fillMaxWidth()
            .shadow(
                elevation = 12.dp,
                shape = shape,
                ambientColor = CrystalColors.MagentaPrimary.copy(alpha = 0.14f),
                spotColor = CrystalColors.OrangePrimary.copy(alpha = 0.16f)
            )
            .clip(shape)
            .background(
                Brush.linearGradient(
                    listOf(Color.White, Color(0xFFFFFAFD), Color(0xFFFFFBF2))
                )
            )
            .drawWithContent {
                // Subtle top crystal glass sheen across card rim
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(Color.White.copy(alpha = 0.85f), Color.Transparent),
                        startY = 0f,
                        endY = size.height * 0.22f
                    )
                )
                drawContent()
            }
            .border(
                width = 1.4.dp,
                brush = Brush.linearGradient(
                    listOf(
                        CrystalColors.RubyBright.copy(alpha = 0.30f),
                        CrystalColors.OrangeBright.copy(alpha = 0.26f),
                        CrystalColors.GoldBright.copy(alpha = 0.28f),
                        CrystalColors.EmeraldBright.copy(alpha = 0.28f),
                        CrystalColors.MagentaBright.copy(alpha = 0.30f),
                        CrystalColors.VioletBright.copy(alpha = 0.30f)
                    )
                ),
                shape = shape
            )
            .padding(contentPadding),
        content = content
    )
}

/**
 * Flagship Prismatic Rainbow Crystal Hero Card (Ruby -> Sunset Orange -> Hot Magenta -> Royal Violet).
 * Features diamond crystal bokeh highlights and luminous prismatic glass bevel.
 */
@Composable
fun CrystalHeroCard(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 26.dp,
    content: @Composable ColumnScope.() -> Unit
) {
    val shape = RoundedCornerShape(cornerRadius)
    Column(
        modifier = modifier
            .fillMaxWidth()
            .shadow(
                elevation = 20.dp,
                shape = shape,
                ambientColor = CrystalColors.MagentaPrimary.copy(alpha = 0.44f),
                spotColor = CrystalColors.OrangeDeep.copy(alpha = 0.52f)
            )
            .clip(shape)
            .background(
                Brush.linearGradient(
                    colors = CrystalColors.RainbowHeroGradient
                )
            )
            .drawWithContent {
                // Warm solar gold upper-right prism bloom
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(
                            CrystalColors.GoldBright.copy(alpha = 0.42f),
                            Color.Transparent
                        ),
                        center = Offset(size.width * 0.90f, size.height * 0.12f),
                        radius = size.width * 0.62f
                    )
                )
                // Emerald-mint lower-left iridescent refraction highlight
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(
                            CrystalColors.EmeraldBright.copy(alpha = 0.24f),
                            Color.Transparent
                        ),
                        center = Offset(size.width * 0.12f, size.height * 0.92f),
                        radius = size.width * 0.50f
                    )
                )
                // Mirror-glass upper sheen band
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(Color.White.copy(alpha = 0.24f), Color.Transparent),
                        startY = 0f,
                        endY = size.height * 0.30f
                    )
                )
                drawContent()
            }
            .border(
                width = 1.6.dp,
                brush = Brush.linearGradient(
                    listOf(
                        Color.White.copy(alpha = 0.84f),
                        CrystalColors.GoldBright.copy(alpha = 0.60f),
                        Color.White.copy(alpha = 0.35f)
                    )
                ),
                shape = shape
            )
            .padding(18.dp),
        content = content
    )
}

/**
 * Modern Glossy Crystal Squircle Badge (NOT pill/capsule) with crystal gleam.
 */
@Composable
fun CrystalSquareTag(
    text: String,
    bgColor: Color,
    textColor: Color,
    modifier: Modifier = Modifier
) {
    val shape = RoundedCornerShape(9.dp)
    Box(
        modifier = modifier
            .shadow(4.dp, shape, ambientColor = textColor.copy(alpha = 0.22f))
            .clip(shape)
            .background(bgColor)
            .drawWithContent {
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(Color.White.copy(alpha = 0.48f), Color.Transparent),
                        startY = 0f,
                        endY = size.height * 0.56f
                    )
                )
                drawContent()
            }
            .border(1.1.dp, textColor.copy(alpha = 0.34f), shape)
            .padding(horizontal = 9.dp, vertical = 4.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = text,
            color = textColor,
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.ExtraBold,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

/**
 * Smooth Circular Rainbow Crystal Telemetry Gauge with luminous arc.
 */
@Composable
fun CrystalCircularGauge(
    progress: Float,
    centerValue: String,
    centerSubtitle: String,
    ringColor: Color = CrystalColors.GoldBright,
    trackColor: Color = Color.White.copy(alpha = 0.25f),
    textColor: Color = Color.White,
    size: Dp = 74.dp
) {
    val clamped = progress.coerceIn(0f, 1f)
    Box(modifier = Modifier.size(size), contentAlignment = Alignment.Center) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val stroke = 7.dp.toPx()
            val inset = stroke / 2f
            val arcSize = Size(this.size.width - stroke, this.size.height - stroke)
            drawArc(
                color = trackColor,
                startAngle = -90f,
                sweepAngle = 360f,
                useCenter = false,
                topLeft = Offset(inset, inset),
                size = arcSize,
                style = Stroke(width = stroke, cap = StrokeCap.Round)
            )
            drawArc(
                brush = Brush.sweepGradient(
                    colors = listOf(ringColor, CrystalColors.EmeraldBright, CrystalColors.GoldBright, ringColor)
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
                color = textColor.copy(alpha = 0.86f),
                style = MaterialTheme.typography.labelSmall
            )
        }
    }
}
