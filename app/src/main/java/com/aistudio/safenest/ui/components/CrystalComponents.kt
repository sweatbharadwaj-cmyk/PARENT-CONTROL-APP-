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
 * Flagship Jewel-Gloss Crystal-Shine Squircle Button (NO dull pill/capsule shapes).
 * Features:
 * - Springy physical press-scale response (1.0f -> 0.96f)
 * - 3-stop rich jewel depth gradient (luminous top -> saturated mid -> deep base)
 * - Curved mirror-glass specular top dome reflection + bottom caustic rim light
 * - Dual-tone luminous crystal bevel border + color-matched elevation glow
 */
@Composable
fun CrystalShineButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    topColor: Color = CrystalColors.CobaltBright,
    bottomColor: Color = CrystalColors.CobaltDeep,
    contentColor: Color = Color.White,
    enabled: Boolean = true,
    cornerRadius: Dp = 15.dp,
    contentPadding: PaddingValues = PaddingValues(horizontal = 16.dp, vertical = 12.dp)
) {
    val shape = RoundedCornerShape(cornerRadius)
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (isPressed && enabled) 0.96f else 1f,
        animationSpec = spring(stiffness = Spring.StiffnessMediumLow, dampingRatio = Spring.DampingRatioMediumBouncy),
        label = "crystalBtnScale"
    )
    val alphaFactor = if (enabled) 1f else 0.55f
    val midColor = remember(topColor, bottomColor) { lerp(topColor, bottomColor, 0.48f) }
    val glossTop = remember(topColor) { lerp(topColor, Color.White, 0.16f) }

    Box(
        modifier = modifier
            .scale(scale)
            .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
            .shadow(
                elevation = if (!enabled) 2.dp else if (isPressed) 4.dp else 13.dp,
                shape = shape,
                ambientColor = bottomColor.copy(alpha = 0.55f),
                spotColor = bottomColor.copy(alpha = 0.65f)
            )
            .clip(shape)
            .background(
                Brush.verticalGradient(
                    colors = listOf(
                        glossTop.copy(alpha = alphaFactor),
                        midColor.copy(alpha = alphaFactor),
                        bottomColor.copy(alpha = alphaFactor)
                    )
                )
            )
            .drawWithContent {
                // Curved upper crystal mirror dome reflection
                val inset = 2.dp.toPx()
                val cr = (cornerRadius.toPx() - inset).coerceAtLeast(4f)
                drawRoundRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.White.copy(alpha = 0.46f),
                            Color.White.copy(alpha = 0.14f),
                            Color.Transparent
                        ),
                        startY = inset,
                        endY = size.height * 0.54f
                    ),
                    topLeft = Offset(inset, inset),
                    size = Size((size.width - inset * 2f).coerceAtLeast(0f), size.height * 0.50f),
                    cornerRadius = CornerRadius(cr, cr)
                )
                // Diagonal jewel gleam streak
                drawRect(
                    brush = Brush.linearGradient(
                        colors = listOf(
                            Color.Transparent,
                            Color.White.copy(alpha = 0.16f),
                            Color.Transparent
                        ),
                        start = Offset(0f, 0f),
                        end = Offset(size.width * 0.65f, size.height)
                    )
                )
                // Bottom caustic bounce shimmer (gives 3D glass lens depth)
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.Transparent,
                            Color.White.copy(alpha = 0.18f)
                        ),
                        startY = size.height * 0.78f,
                        endY = size.height
                    )
                )
                drawContent()
            }
            .border(
                width = 1.4.dp,
                brush = Brush.verticalGradient(
                    colors = listOf(
                        Color.White.copy(alpha = 0.82f),
                        Color.White.copy(alpha = 0.20f),
                        Color.White.copy(alpha = 0.42f)
                    )
                ),
                shape = shape
            )
            .clickable(
                enabled = enabled,
                interactionSource = interactionSource,
                indication = ripple(color = Color.White.copy(alpha = 0.4f)),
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
 * True 360-degree Spherical Crystal-Shine Button.
 * Solid jewel-colored fill (NEVER transparent) with springy press physics,
 * 3D glossy dome highlight, caustic bottom bounce glow, and luminous white bevel ring.
 */
@Composable
fun CrystalCircleButton(
    onClick: () -> Unit,
    contentDescriptionText: String,
    modifier: Modifier = Modifier,
    size: Dp = 48.dp,
    topColor: Color = CrystalColors.CobaltBright,
    bottomColor: Color = CrystalColors.CobaltDeep,
    badgeCount: Int = 0,
    content: @Composable () -> Unit
) {
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (isPressed) 0.92f else 1f,
        animationSpec = spring(stiffness = Spring.StiffnessMediumLow, dampingRatio = Spring.DampingRatioMediumBouncy),
        label = "crystalCircleScale"
    )
    val glossTop = remember(topColor) { lerp(topColor, Color.White, 0.18f) }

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
                    elevation = if (isPressed) 4.dp else 12.dp,
                    shape = CircleShape,
                    ambientColor = bottomColor.copy(alpha = 0.55f),
                    spotColor = bottomColor.copy(alpha = 0.65f)
                )
                .clip(CircleShape)
                .background(
                    Brush.linearGradient(
                        colors = listOf(glossTop, topColor, bottomColor)
                    )
                )
                .drawWithContent {
                    // Top crystal orb reflection
                    drawOval(
                        brush = Brush.verticalGradient(
                            colors = listOf(
                                Color.White.copy(alpha = 0.62f),
                                Color.White.copy(alpha = 0.14f),
                                Color.Transparent
                            ),
                            startY = this.size.height * 0.04f,
                            endY = this.size.height * 0.52f
                        ),
                        topLeft = Offset(this.size.width * 0.14f, this.size.height * 0.05f),
                        size = Size(this.size.width * 0.72f, this.size.height * 0.44f)
                    )
                    // Bottom caustic bounce light
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(
                                Color.White.copy(alpha = 0.28f),
                                Color.Transparent
                            ),
                            center = Offset(this.size.width * 0.52f, this.size.height * 0.92f),
                            radius = this.size.minDimension * 0.45f
                        )
                    )
                    drawContent()
                }
                .border(
                    width = 1.6.dp,
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.White.copy(alpha = 0.92f),
                            Color.White.copy(alpha = 0.25f),
                            Color.White.copy(alpha = 0.48f)
                        )
                    ),
                    shape = CircleShape
                )
                .clickable(
                    interactionSource = interactionSource,
                    indication = ripple(color = Color.White.copy(alpha = 0.4f)),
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
                    .shadow(5.dp, CircleShape)
                    .clip(CircleShape)
                    .background(
                        Brush.verticalGradient(
                            listOf(CrystalColors.CrimsonBright, CrystalColors.CrimsonDeep)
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
                    fontWeight = FontWeight.Bold
                )
            }
        }
    }
}

/**
 * 360-Degree Crystal Polished Circular Avatar / App Thumbnail with glass orb sheen.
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
    val glossTop = remember(topColor) { lerp(topColor, Color.White, 0.16f) }
    Box(
        modifier = modifier
            .size(size)
            .shadow(
                elevation = 10.dp,
                shape = CircleShape,
                ambientColor = bottomColor.copy(alpha = 0.48f),
                spotColor = bottomColor.copy(alpha = 0.58f)
            )
            .clip(CircleShape)
            .background(Brush.linearGradient(listOf(glossTop, topColor, bottomColor)))
            .drawWithContent {
                drawOval(
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.White.copy(alpha = 0.58f),
                            Color.White.copy(alpha = 0.10f),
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
                        colors = listOf(Color.White.copy(alpha = 0.25f), Color.Transparent),
                        center = Offset(this.size.width * 0.5f, this.size.height * 0.92f),
                        radius = this.size.minDimension * 0.42f
                    )
                )
                drawContent()
            }
            .border(
                width = 1.6.dp,
                brush = Brush.verticalGradient(
                    listOf(Color.White.copy(alpha = 0.92f), Color.White.copy(alpha = 0.22f), Color.White.copy(alpha = 0.45f))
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
                modifier = Modifier.size(size * 0.48f)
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
 * Porcelain Silk Surface Card with luminous crystal bevel highlight.
 */
@Composable
fun CrystalCard(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 20.dp,
    contentPadding: PaddingValues = PaddingValues(16.dp),
    content: @Composable ColumnScope.() -> Unit
) {
    val shape = RoundedCornerShape(cornerRadius)
    Column(
        modifier = modifier
            .fillMaxWidth()
            .shadow(
                elevation = 10.dp,
                shape = shape,
                ambientColor = Color(0xFF0E2954).copy(alpha = 0.10f),
                spotColor = Color(0xFF0E2954).copy(alpha = 0.14f)
            )
            .clip(shape)
            .background(
                Brush.verticalGradient(
                    listOf(Color.White, Color(0xFFF8FBFF))
                )
            )
            .border(
                width = 1.2.dp,
                brush = Brush.verticalGradient(
                    listOf(Color.White, CrystalColors.BorderLight)
                ),
                shape = shape
            )
            .padding(contentPadding),
        content = content
    )
}

/**
 * Flagship Cobalt-Sapphire Luminous Hero Surface Card.
 */
@Composable
fun CrystalHeroCard(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 24.dp,
    content: @Composable ColumnScope.() -> Unit
) {
    val shape = RoundedCornerShape(cornerRadius)
    Column(
        modifier = modifier
            .fillMaxWidth()
            .shadow(
                elevation = 18.dp,
                shape = shape,
                ambientColor = CrystalColors.CobaltPrimary.copy(alpha = 0.45f),
                spotColor = CrystalColors.CobaltDeep.copy(alpha = 0.56f)
            )
            .clip(shape)
            .background(
                Brush.linearGradient(
                    colors = listOf(
                        CrystalColors.CobaltBright,
                        CrystalColors.CobaltPrimary,
                        CrystalColors.CobaltDeep
                    )
                )
            )
            .drawWithContent {
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(
                            CrystalColors.CyanBright.copy(alpha = 0.34f),
                            Color.Transparent
                        ),
                        center = Offset(size.width * 0.90f, size.height * 0.12f),
                        radius = size.width * 0.65f
                    )
                )
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(Color.White.copy(alpha = 0.18f), Color.Transparent),
                        startY = 0f,
                        endY = size.height * 0.28f
                    )
                )
                drawContent()
            }
            .border(
                width = 1.4.dp,
                brush = Brush.verticalGradient(
                    listOf(Color.White.copy(alpha = 0.68f), Color.White.copy(alpha = 0.16f))
                ),
                shape = shape
            )
            .padding(18.dp),
        content = content
    )
}

/**
 * Modern Glossy Squircle Status Badge (NOT pill/capsule) with subtle crystal sheen.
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
            .shadow(3.dp, shape, ambientColor = textColor.copy(alpha = 0.18f))
            .clip(shape)
            .background(bgColor)
            .drawWithContent {
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(Color.White.copy(alpha = 0.45f), Color.Transparent),
                        startY = 0f,
                        endY = size.height * 0.55f
                    )
                )
                drawContent()
            }
            .border(1.dp, textColor.copy(alpha = 0.32f), shape)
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
 * Smooth Circular Telemetry Progress Gauge with luminous arc.
 */
@Composable
fun CrystalCircularGauge(
    progress: Float,
    centerValue: String,
    centerSubtitle: String,
    ringColor: Color = CrystalColors.CyanBright,
    trackColor: Color = Color.White.copy(alpha = 0.22f),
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
                color = ringColor,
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
                color = textColor.copy(alpha = 0.78f),
                style = MaterialTheme.typography.labelSmall
            )
        }
    }
}
