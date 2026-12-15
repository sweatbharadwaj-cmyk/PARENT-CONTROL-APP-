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

/**
 * Ambient Liquid Waterdrop Backdrop with floating soft glacial light domes & refractive water rings
 * so every crystal-transparent glass card, pill, and button visibly refracts depth behind it.
 */
@Composable
fun WaterdropAmbientBackdrop(
    modifier: Modifier = Modifier,
    alertTint: Boolean = false
) {
    val theme = CrystalColors.activeTheme
    Canvas(modifier = modifier.fillMaxSize()) {
        val w = size.width
        val h = size.height
        drawRect(
            brush = Brush.verticalGradient(
                colors = if (alertTint) {
                    listOf(Color(0xFFFFE4EC), theme.bgMid, theme.bgBot)
                } else {
                    listOf(theme.bgTop, theme.bgMid, theme.bgBot)
                }
            )
        )
        // Upper-left luminous primary waterdrop dome
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(theme.orb1, theme.ice.copy(alpha = 0.14f), Color.Transparent),
                center = Offset(w * 0.14f, h * 0.08f),
                radius = w * 0.68f
            )
        )
        // Upper-right iridescent secondary dewdrop light pool
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(theme.orb2, theme.orb2.copy(alpha = 0.12f), Color.Transparent),
                center = Offset(w * 0.90f, h * 0.22f),
                radius = w * 0.58f
            )
        )
        // Mid-left crystal prism droplet glow
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(theme.orb3, Color.Transparent),
                center = Offset(w * 0.12f, h * 0.56f),
                radius = w * 0.52f
            )
        )
        // Bottom-right warm sunlit caustic refraction
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(theme.orb4, theme.orb4.copy(alpha = 0.12f), Color.Transparent),
                center = Offset(w * 0.84f, h * 0.86f),
                radius = w * 0.65f
            )
        )
        // Subtle floating specular water rings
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

/**
 * True Crystal-Clear Liquid Waterdrop Button (ZERO heavy solid flat blocks).
 * Renders like a real polished transparent water droplet with:
 * - Translucent frosted aqua/tinted liquid body (refractable glass alpha)
 * - Upper curved specular water meniscus arc + upper-left glistening pearl highlight dot
 * - Bottom internal caustic light bounce glow
 * - Luminous double-bevel waterdrop glass rim
 * - Springy water-bounce press physics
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
    val shape = RoundedCornerShape(cornerRadius)
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (isPressed && enabled) 0.95f else 1f,
        animationSpec = spring(stiffness = Spring.StiffnessMediumLow, dampingRatio = Spring.DampingRatioMediumBouncy),
        label = "waterdropBtnScale"
    )
    val isNeutral = topColor == CrystalColors.QuartzBright || bottomColor == CrystalColors.QuartzDeep
    val alphaFactor = if (enabled) 1f else 0.50f

    // Transparent liquid waterdrop body colors (never heavy solid paint)
    val liquidTop = remember(topColor, isNeutral) {
        if (isNeutral) Color.White.copy(alpha = 0.68f)
        else lerp(topColor, Color.White, 0.58f).copy(alpha = 0.44f)
    }
    val liquidMid = remember(topColor, bottomColor, isNeutral) {
        if (isNeutral) Color(0xFFE6F4FE).copy(alpha = 0.46f)
        else lerp(topColor, bottomColor, 0.42f).copy(alpha = 0.28f)
    }
    val liquidBot = remember(bottomColor, isNeutral) {
        if (isNeutral) Color(0xFFCDE9FC).copy(alpha = 0.52f)
        else lerp(bottomColor, Color.White, 0.28f).copy(alpha = 0.42f)
    }

    val resolvedInk = contentColor ?: if (isNeutral) {
        CrystalColors.InkSecondary
    } else {
        // Crisp deep readable water-ink harmonized with button tint
        lerp(bottomColor, CrystalColors.InkPrimary, 0.48f)
    }

    Box(
        modifier = modifier
            .scale(scale)
            .defaultMinSize(minWidth = 48.dp, minHeight = 46.dp)
            .shadow(
                elevation = if (!enabled) 1.dp else if (isPressed) 3.dp else 10.dp,
                shape = shape,
                ambientColor = bottomColor.copy(alpha = 0.22f),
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
                // Glossy curved waterdrop top meniscus reflection
                drawRoundRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.White.copy(alpha = 0.82f),
                            Color.White.copy(alpha = 0.26f),
                            Color.Transparent
                        ),
                        startY = inset,
                        endY = size.height * 0.54f
                    ),
                    topLeft = Offset(inset * 1.5f, inset),
                    size = Size((size.width - inset * 3f).coerceAtLeast(0f), size.height * 0.48f),
                    cornerRadius = CornerRadius(cr, cr)
                )
                // Tiny crisp waterdrop specular pinpoint gleam (upper-left)
                drawOval(
                    color = Color.White.copy(alpha = 0.90f),
                    topLeft = Offset(size.width * 0.08f, size.height * 0.14f),
                    size = Size(size.height * 0.22f, size.height * 0.11f)
                )
                // Bottom internal caustic refraction glow (signature liquid-drop polish)
                drawRoundRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.Transparent,
                            Color.White.copy(alpha = 0.46f)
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
            .border(
                width = 1.4.dp,
                brush = Brush.verticalGradient(
                    colors = listOf(
                        Color.White.copy(alpha = 0.96f),
                        topColor.copy(alpha = if (isNeutral) 0.32f else 0.48f),
                        Color.White.copy(alpha = 0.84f)
                    )
                ),
                shape = shape
            )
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
 * Primary Liquid Crystal Waterdrop Action Pill CTA.
 * Luminous translucent aqua-sapphire crystal drop with shimmering top meniscus & bright white ink.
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
                Brush.linearGradient(
                    colors = CrystalColors.activeTheme.ctaGradient
                )
            )
            .drawWithContent {
                val inset = 2.dp.toPx()
                val cr = (minOf(size.height / 2f, cornerRadius.toPx()) - inset).coerceAtLeast(4f)
                // Liquid glass meniscus reflection arc
                drawRoundRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.White.copy(alpha = 0.68f),
                            Color.White.copy(alpha = 0.16f),
                            Color.Transparent
                        ),
                        startY = inset,
                        endY = size.height * 0.56f
                    ),
                    topLeft = Offset(inset * 1.5f, inset),
                    size = Size((size.width - inset * 3f).coerceAtLeast(0f), size.height * 0.48f),
                    cornerRadius = CornerRadius(cr, cr)
                )
                // Upper-left glistening waterdrop specular oval
                drawOval(
                    color = Color.White.copy(alpha = 0.85f),
                    topLeft = Offset(size.width * 0.07f, size.height * 0.14f),
                    size = Size(size.height * 0.24f, size.height * 0.11f)
                )
                // Bottom aqua caustic bounce
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(Color.Transparent, Color(0x55CCFBF1)),
                        startY = size.height * 0.72f,
                        endY = size.height
                    )
                )
                drawContent()
            }
            .border(
                width = 1.6.dp,
                brush = Brush.verticalGradient(
                    listOf(
                        Color.White.copy(alpha = 0.96f),
                        Color(0x88BAE6FD),
                        Color.White.copy(alpha = 0.78f)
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
 * 360-Degree Transparent Spherical Waterdrop Button.
 * Looks like an actual clear crystalline water droplet with specular dome, gleam dot, and caustic bottom.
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
                    ambientColor = bottomColor.copy(alpha = 0.28f),
                    spotColor = topColor.copy(alpha = 0.34f)
                )
                .clip(CircleShape)
                .background(
                    Brush.radialGradient(
                        colors = listOf(
                            Color.White.copy(alpha = 0.72f),
                            topColor.copy(alpha = 0.32f),
                            bottomColor.copy(alpha = 0.56f)
                        ),
                        center = Offset(28f, 20f)
                    )
                )
                .drawWithContent {
                    // Spherical waterdrop meniscus dome
                    drawOval(
                        brush = Brush.verticalGradient(
                            colors = listOf(
                                Color.White.copy(alpha = 0.88f),
                                Color.White.copy(alpha = 0.22f),
                                Color.Transparent
                            ),
                            startY = this.size.height * 0.04f,
                            endY = this.size.height * 0.50f
                        ),
                        topLeft = Offset(this.size.width * 0.14f, this.size.height * 0.05f),
                        size = Size(this.size.width * 0.72f, this.size.height * 0.42f)
                    )
                    // Specular pearl pinpoint
                    drawCircle(
                        color = Color.White.copy(alpha = 0.95f),
                        radius = this.size.minDimension * 0.075f,
                        center = Offset(this.size.width * 0.28f, this.size.height * 0.24f)
                    )
                    // Bottom water caustic refraction glow
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(Color.White.copy(alpha = 0.62f), Color.Transparent),
                            center = Offset(this.size.width * 0.54f, this.size.height * 0.90f),
                            radius = this.size.minDimension * 0.46f
                        )
                    )
                    drawContent()
                }
                .border(
                    width = 1.6.dp,
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.White.copy(alpha = 0.98f),
                            topColor.copy(alpha = 0.45f),
                            Color.White.copy(alpha = 0.86f)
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
 * 360-Degree Polished Liquid Waterdrop Avatar / Icon Sphere.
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
    val isLight = topColor.luminance() > 0.72f
    val fgColor = if (isLight) CrystalColors.InkPrimary else Color.White
    Box(
        modifier = modifier
            .size(size)
            .shadow(
                elevation = 9.dp,
                shape = CircleShape,
                ambientColor = bottomColor.copy(alpha = 0.28f),
                spotColor = topColor.copy(alpha = 0.32f)
            )
            .clip(CircleShape)
            .background(
                Brush.linearGradient(
                    colors = listOf(
                        lerp(topColor, Color.White, 0.26f).copy(alpha = 0.78f),
                        topColor.copy(alpha = 0.68f),
                        bottomColor.copy(alpha = 0.82f)
                    )
                )
            )
            .drawWithContent {
                drawOval(
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.White.copy(alpha = 0.78f),
                            Color.White.copy(alpha = 0.16f),
                            Color.Transparent
                        ),
                        startY = this.size.height * 0.04f,
                        endY = this.size.height * 0.48f
                    ),
                    topLeft = Offset(this.size.width * 0.14f, this.size.height * 0.05f),
                    size = Size(this.size.width * 0.72f, this.size.height * 0.40f)
                )
                drawCircle(
                    color = Color.White.copy(alpha = 0.90f),
                    radius = this.size.minDimension * 0.065f,
                    center = Offset(this.size.width * 0.28f, this.size.height * 0.24f)
                )
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(Color.White.copy(alpha = 0.48f), Color.Transparent),
                        center = Offset(this.size.width * 0.50f, this.size.height * 0.90f),
                        radius = this.size.minDimension * 0.44f
                    )
                )
                drawContent()
            }
            .border(
                width = 1.6.dp,
                brush = Brush.verticalGradient(
                    listOf(Color.White.copy(alpha = 0.96f), topColor.copy(alpha = 0.36f), Color.White.copy(alpha = 0.80f))
                ),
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
 * Translucent Crystal Waterdrop Glass Card.
 * Replaces heavy solid white cards with authentic frosted crystal transparency, specular top light edge,
 * and delicate refractive water-glass rim.
 */
@Composable
fun CrystalCard(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 24.dp,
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
                ambientColor = CrystalColors.WaterDropAqua.copy(alpha = 0.14f),
                spotColor = CrystalColors.WaterDropCyan.copy(alpha = 0.16f)
            )
            .clip(shape)
            .background(
                Brush.linearGradient(
                    colors = listOf(
                        Color.White.copy(alpha = 0.68f),
                        Color(0xFFECF9FF).copy(alpha = 0.52f),
                        Color(0xFFE0F4FF).copy(alpha = 0.42f)
                    )
                )
            )
            .drawWithContent {
                // Curved crystal glass meniscus sheen along upper edge
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(
                            Color.White.copy(alpha = 0.62f),
                            Color.White.copy(alpha = 0.12f),
                            Color.Transparent
                        ),
                        startY = 0f,
                        endY = size.height * 0.28f
                    )
                )
                // Delicate bottom water refraction highlight
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(Color.Transparent, Color.White.copy(alpha = 0.30f)),
                        startY = size.height * 0.84f,
                        endY = size.height
                    )
                )
                drawContent()
            }
            .border(
                width = 1.4.dp,
                brush = Brush.linearGradient(
                    listOf(
                        Color.White.copy(alpha = 0.96f),
                        CrystalColors.WaterDropIce.copy(alpha = 0.55f),
                        Color.White.copy(alpha = 0.84f),
                        CrystalColors.WaterDropCyan.copy(alpha = 0.36f)
                    )
                ),
                shape = shape
            )
            .padding(contentPadding),
        content = content
    )
}

/**
 * Luminous Liquid Waterdrop Glass Hero Card.
 * Translucent crystalline sapphire-aqua water dome with specular arcs, droplet highlights,
 * and floating glass depth (replaces the heavy solid red/orange/magenta hero).
 */
@Composable
fun CrystalHeroCard(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 28.dp,
    content: @Composable ColumnScope.() -> Unit
) {
    val shape = RoundedCornerShape(cornerRadius)
    Column(
        modifier = modifier
            .fillMaxWidth()
            .shadow(
                elevation = 16.dp,
                shape = shape,
                ambientColor = CrystalColors.WaterDropAqua.copy(alpha = 0.32f),
                spotColor = CrystalColors.WaterDropSapphire.copy(alpha = 0.36f)
            )
            .clip(shape)
            .background(
                Brush.linearGradient(
                    colors = CrystalColors.activeTheme.heroGradient
                )
            )
            .drawWithContent {
                // Upper-right luminous lavender-aqua water caustic bloom
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(
                            Color(0x6CE9D5FF),
                            Color(0x2A67E8F9),
                            Color.Transparent
                        ),
                        center = Offset(size.width * 0.88f, size.height * 0.10f),
                        radius = size.width * 0.62f
                    )
                )
                // Lower-left crystalline mint-emerald refraction
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(
                            Color(0x52A7F3D0),
                            Color.Transparent
                        ),
                        center = Offset(size.width * 0.10f, size.height * 0.94f),
                        radius = size.width * 0.52f
                    )
                )
                // Curved mirror-water top meniscus gloss
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(Color.White.copy(alpha = 0.36f), Color.Transparent),
                        startY = 0f,
                        endY = size.height * 0.32f
                    )
                )
                drawContent()
            }
            .border(
                width = 1.6.dp,
                brush = Brush.linearGradient(
                    listOf(
                        Color.White.copy(alpha = 0.94f),
                        Color(0x99BAE6FD),
                        Color.White.copy(alpha = 0.68f)
                    )
                ),
                shape = shape
            )
            .padding(18.dp),
        content = content
    )
}

/**
 * Polished Translucent Waterdrop Pill Badge (true liquid glass pill with meniscus gleam).
 */
@Composable
fun CrystalSquareTag(
    text: String,
    bgColor: Color,
    textColor: Color,
    modifier: Modifier = Modifier
) {
    val shape = CircleShape
    Box(
        modifier = modifier
            .shadow(3.dp, shape, ambientColor = textColor.copy(alpha = 0.16f))
            .clip(shape)
            .background(
                Brush.verticalGradient(
                    colors = listOf(
                        lerp(bgColor, Color.White, 0.35f).copy(alpha = (bgColor.alpha + 0.18f).coerceAtMost(0.76f)),
                        bgColor.copy(alpha = bgColor.alpha.coerceIn(0.22f, 0.52f))
                    )
                )
            )
            .drawWithContent {
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(Color.White.copy(alpha = 0.64f), Color.Transparent),
                        startY = 0f,
                        endY = size.height * 0.54f
                    )
                )
                drawContent()
            }
            .border(
                width = 1.1.dp,
                brush = Brush.verticalGradient(
                    listOf(Color.White.copy(alpha = 0.92f), textColor.copy(alpha = 0.34f))
                ),
                shape = shape
            )
            .padding(horizontal = 10.dp, vertical = 4.dp),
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
 * Interactive Translucent Waterdrop Filter / Mode Pill with optional icon and active glass gleam.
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
    val shape = CircleShape
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (isPressed) 0.95f else 1f,
        animationSpec = spring(stiffness = Spring.StiffnessMediumLow, dampingRatio = Spring.DampingRatioMediumBouncy),
        label = "waterdropPillScale"
    )
    val ink = if (selected) lerp(accentColor, CrystalColors.InkPrimary, 0.42f) else CrystalColors.InkSecondary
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
                    colors = if (selected) {
                        listOf(
                            Color.White.copy(alpha = 0.72f),
                            accentColor.copy(alpha = 0.30f),
                            accentColor.copy(alpha = 0.42f)
                        )
                    } else {
                        listOf(
                            Color.White.copy(alpha = 0.62f),
                            Color(0xFFE0F2FE).copy(alpha = 0.34f)
                        )
                    }
                )
            )
            .drawWithContent {
                drawRect(
                    brush = Brush.verticalGradient(
                        colors = listOf(Color.White.copy(alpha = 0.78f), Color.Transparent),
                        startY = 0f,
                        endY = size.height * 0.52f
                    )
                )
                drawContent()
            }
            .border(
                width = if (selected) 1.5.dp else 1.1.dp,
                brush = Brush.verticalGradient(
                    listOf(
                        Color.White.copy(alpha = 0.96f),
                        if (selected) accentColor.copy(alpha = 0.62f) else Color.White.copy(alpha = 0.55f)
                    )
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
 * Smooth Circular Liquid Waterdrop Telemetry Gauge.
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
                    colors = listOf(Color.White, ringColor, Color(0xFF34D399), Color.White)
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
