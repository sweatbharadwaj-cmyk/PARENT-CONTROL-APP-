package com.aistudio.safenest.ui.components

import android.graphics.BitmapFactory
import android.util.LruCache
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Fullscreen
import androidx.compose.material.icons.filled.FullscreenExit
import androidx.compose.material.icons.filled.GpsFixed
import androidx.compose.material.icons.filled.Label
import androidx.compose.material.icons.filled.Layers
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material.icons.filled.Radar
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.Route
import androidx.compose.material.icons.filled.SatelliteAlt
import androidx.compose.material.icons.filled.Terrain
import androidx.compose.material.icons.filled.Traffic
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.aistudio.safenest.data.model.GeofenceZone
import com.aistudio.safenest.data.model.LocationWaypoint
import com.aistudio.safenest.data.model.ManagedDevice
import com.aistudio.safenest.ui.theme.CrystalColors
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import java.net.HttpURLConnection
import java.net.URL
import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.ln
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.tan

enum class MapLayerType(
    val title: String,
    val badge: String,
    val description: String,
    val icon: ImageVector
) {
    DEFAULT(
        title = "Default",
        badge = "STREETS",
        description = "Roads, areas & landmarks",
        icon = Icons.Filled.Map
    ),
    SATELLITE(
        title = "Satellite",
        badge = "SATELLITE",
        description = "Real aerial view & buildings",
        icon = Icons.Filled.SatelliteAlt
    ),
    TERRAIN(
        title = "Terrain",
        badge = "TERRAIN",
        description = "Elevation, hills & contours",
        icon = Icons.Filled.Terrain
    )
}

data class MapDetailsConfig(
    val showTraffic: Boolean = true,
    val showGeofences: Boolean = true,
    val showRouteTrail: Boolean = true,
    val showSatelliteLabels: Boolean = true
)

private object MapTileCache {
    private val cache = object : LruCache<String, ImageBitmap>(220) {}

    fun get(key: String): ImageBitmap? = synchronized(cache) { cache.get(key) }

    suspend fun fetchTile(key: String, urls: List<String>): ImageBitmap? {
        get(key)?.let { return it }
        return withContext(Dispatchers.IO) {
            for (urlStr in urls) {
                var conn: HttpURLConnection? = null
                try {
                    conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                        connectTimeout = 5500
                        readTimeout = 6500
                        requestMethod = "GET"
                        instanceFollowRedirects = true
                        setRequestProperty("User-Agent", "ControlPlusAndroid/1.0 (Android; MapTileViewer)")
                        setRequestProperty("Accept", "image/png,image/jpeg,image/*")
                    }
                    if (conn.responseCode == HttpURLConnection.HTTP_OK) {
                        val bitmap = conn.inputStream.use { stream ->
                            BitmapFactory.decodeStream(stream)
                        }
                        if (bitmap != null) {
                            val img = bitmap.asImageBitmap()
                            synchronized(cache) { cache.put(key, img) }
                            return@withContext img
                        }
                    }
                } catch (_: Exception) {
                    // Try next fallback URL
                } finally {
                    conn?.disconnect()
                }
            }
            null
        }
    }
}

private const val TILE_SIZE = 256.0

private fun latLngToWorldPx(lat: Double, lng: Double, zoom: Double): Pair<Double, Double> {
    val clampedLat = lat.coerceIn(-85.0511, 85.0511)
    val scale = TILE_SIZE * 2.0.pow(zoom)
    val x = ((lng + 180.0) / 360.0) * scale
    val latRad = Math.toRadians(clampedLat)
    val mercN = ln(tan(PI / 4.0 + latRad / 2.0))
    val y = (0.5 - mercN / (2.0 * PI)) * scale
    return x to y
}

private fun worldPxToLatLng(worldX: Double, worldY: Double, zoom: Double): Pair<Double, Double> {
    val scale = TILE_SIZE * 2.0.pow(zoom)
    val lng = ((worldX / scale) * 360.0 - 180.0).coerceIn(-180.0, 180.0)
    val n = PI - (2.0 * PI * worldY) / scale
    val lat = Math.toDegrees(kotlin.math.atan(0.5 * (kotlin.math.exp(n) - kotlin.math.exp(-n))))
        .coerceIn(-85.0511, 85.0511)
    return lat to lng
}

private fun metersToPixels(meters: Double, lat: Double, zoom: Double): Float {
    val metersPerPx = 156543.03392 * cos(Math.toRadians(lat)) / 2.0.pow(zoom)
    return (meters / metersPerPx.coerceAtLeast(0.05)).toFloat()
}

private fun baseTileUrls(layer: MapLayerType, z: Int, x: Int, y: Int): List<String> = when (layer) {
    MapLayerType.DEFAULT -> listOf(
        "https://basemaps.cartocdn.com/rastertiles/voyager/$z/$x/$y.png",
        "https://tile.openstreetmap.org/$z/$x/$y.png"
    )
    MapLayerType.SATELLITE -> listOf(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/$z/$y/$x"
    )
    MapLayerType.TERRAIN -> listOf(
        "https://tile.opentopomap.org/$z/$x/$y.png",
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/$z/$y/$x"
    )
}

private fun satelliteLabelUrls(z: Int, x: Int, y: Int): List<String> = listOf(
    "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/$z/$y/$x"
)

private fun satelliteRoadUrls(z: Int, x: Int, y: Int): List<String> = listOf(
    "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/$z/$y/$x"
)

/**
 * Full-featured interactive 3-Layer Google Maps-style Native Map View (Rainbow Crystal Edition — ZERO Black, ZERO Blue UI).
 */
@Composable
fun InteractiveLayeredMap(
    device: ManagedDevice,
    geofences: List<GeofenceZone>,
    activeLayer: MapLayerType,
    onSelectLayer: (MapLayerType) -> Unit,
    detailsConfig: MapDetailsConfig,
    onUpdateDetails: (MapDetailsConfig) -> Unit,
    pulseRadius: Float,
    pulseAlpha: Float,
    isFullscreen: Boolean,
    onToggleFullscreen: () -> Unit,
    modifier: Modifier = Modifier
) {
    val hasValidGps = !(device.lat == 0.0 && device.lng == 0.0)
    var centerLat by remember(device.id) { mutableDoubleStateOf(if (hasValidGps) device.lat else 20.5937) }
    var centerLng by remember(device.id) { mutableDoubleStateOf(if (hasValidGps) device.lng else 78.9629) }
    var zoom by remember(device.id) { mutableFloatStateOf(if (hasValidGps) 15.0f else 4.5f) }
    var canvasSize by remember { mutableStateOf(IntSize(800, 600)) }
    var tileTick by remember { mutableIntStateOf(0) }
    var showLayersPanel by remember { mutableStateOf(false) }

    LaunchedEffect(device.lat, device.lng) {
        if (!(device.lat == 0.0 && device.lng == 0.0)) {
            centerLat = device.lat
            centerLng = device.lng
            if (zoom < 12f) zoom = 15.2f
        }
    }

    val trail = remember(device.routeHistory, device.lat, device.lng, hasValidGps) {
        if (device.routeHistory.isNotEmpty()) device.routeHistory
        else if (hasValidGps) {
            listOf(
                LocationWaypoint(
                    lat = device.lat,
                    lng = device.lng,
                    speedKmh = device.speedKmh,
                    accuracy = device.accuracy,
                    timestampMs = System.currentTimeMillis(),
                    label = device.locationLabel
                )
            )
        } else emptyList()
    }

    val tileZoom = floor(zoom).toInt().coerceIn(3, 18)
    val maxTileIdx = (1 shl tileZoom)

    val visibleTileCoords = remember(centerLat, centerLng, zoom, canvasSize, tileZoom) {
        val (cwX, cwY) = latLngToWorldPx(centerLat, centerLng, zoom.toDouble())
        val scaleFactor = 2.0.pow(zoom.toDouble() - tileZoom.toDouble())
        val tileDrawPx = TILE_SIZE * scaleFactor
        val halfW = canvasSize.width / 2.0
        val halfH = canvasSize.height / 2.0

        val minX = floor((cwX - halfW) / tileDrawPx).toInt() - 1
        val maxX = ceil((cwX + halfW) / tileDrawPx).toInt() + 1
        val minY = floor((cwY - halfH) / tileDrawPx).toInt().coerceAtLeast(0)
        val maxY = ceil((cwY + halfH) / tileDrawPx).toInt().coerceAtMost(maxTileIdx - 1)

        buildList {
            for (tx in minX..maxX) {
                val wrappedX = ((tx % maxTileIdx) + maxTileIdx) % maxTileIdx
                for (ty in minY..maxY) {
                    add(Triple(tx, wrappedX, ty))
                }
            }
        }
    }

    LaunchedEffect(visibleTileCoords, activeLayer, tileZoom, detailsConfig.showSatelliteLabels) {
        coroutineScope {
            val jobs = visibleTileCoords.map { (_, wrappedX, ty) ->
                async {
                    val baseKey = "${activeLayer.name}_${tileZoom}_${wrappedX}_${ty}"
                    val loaded = MapTileCache.fetchTile(baseKey, baseTileUrls(activeLayer, tileZoom, wrappedX, ty))
                    var changed = loaded != null
                    if (activeLayer == MapLayerType.SATELLITE && detailsConfig.showSatelliteLabels) {
                        val roadKey = "SAT_ROADS_${tileZoom}_${wrappedX}_${ty}"
                        val lblKey = "SAT_LABELS_${tileZoom}_${wrappedX}_${ty}"
                        if (MapTileCache.fetchTile(roadKey, satelliteRoadUrls(tileZoom, wrappedX, ty)) != null) changed = true
                        if (MapTileCache.fetchTile(lblKey, satelliteLabelUrls(tileZoom, wrappedX, ty)) != null) changed = true
                    }
                    changed
                }
            }
            if (jobs.awaitAll().any { it }) {
                tileTick++
            }
        }
    }

    val containerShape = RoundedCornerShape(if (isFullscreen) 0.dp else 20.dp)

    Box(
        modifier = modifier
            .clip(containerShape)
            .clipToBounds()
            .border(
                width = if (isFullscreen) 0.dp else 1.8.dp,
                brush = Brush.linearGradient(CrystalColors.RainbowSpectrum),
                shape = containerShape
            )
            .onSizeChanged { canvasSize = it }
            .pointerInput(Unit) {
                detectTransformGestures { _, pan, gestureZoom, _ ->
                    val newZoom = (zoom + (ln(gestureZoom.toDouble()) / ln(2.0)).toFloat()).coerceIn(3.5f, 18f)
                    val (curX, curY) = latLngToWorldPx(centerLat, centerLng, zoom.toDouble())
                    val (nLat, nLng) = worldPxToLatLng(curX - pan.x, curY - pan.y, zoom.toDouble())
                    centerLat = nLat
                    centerLng = nLng
                    zoom = newZoom
                }
            }
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val tick = tileTick
            @Suppress("UNUSED_EXPRESSION")
            tick

            val w = size.width
            val h = size.height
            val halfW = w / 2f
            val halfH = h / 2f
            val (centerWorldX, centerWorldY) = latLngToWorldPx(centerLat, centerLng, zoom.toDouble())
            val scaleFactor = 2.0.pow(zoom.toDouble() - tileZoom.toDouble())
            val tileDrawPx = (TILE_SIZE * scaleFactor)

            drawLayerFallbackBackdrop(activeLayer, centerWorldX, centerWorldY)

            visibleTileCoords.forEach { (rawTx, wrappedX, ty) ->
                val left = (rawTx * tileDrawPx - centerWorldX + halfW).roundToInt()
                val top = (ty * tileDrawPx - centerWorldY + halfH).roundToInt()
                val drawSize = ceil(tileDrawPx).toInt() + 1

                val baseKey = "${activeLayer.name}_${tileZoom}_${wrappedX}_${ty}"
                MapTileCache.get(baseKey)?.let { bmp ->
                    drawImage(
                        image = bmp,
                        dstOffset = IntOffset(left, top),
                        dstSize = IntSize(drawSize, drawSize)
                    )
                }

                if (activeLayer == MapLayerType.SATELLITE && detailsConfig.showSatelliteLabels) {
                    MapTileCache.get("SAT_ROADS_${tileZoom}_${wrappedX}_${ty}")?.let { bmp ->
                        drawImage(
                            image = bmp,
                            dstOffset = IntOffset(left, top),
                            dstSize = IntSize(drawSize, drawSize),
                            alpha = 0.85f
                        )
                    }
                    MapTileCache.get("SAT_LABELS_${tileZoom}_${wrappedX}_${ty}")?.let { bmp ->
                        drawImage(
                            image = bmp,
                            dstOffset = IntOffset(left, top),
                            dstSize = IntSize(drawSize, drawSize),
                            alpha = 0.95f
                        )
                    }
                }
            }

            fun project(lat: Double, lng: Double): Offset {
                val (wx, wy) = latLngToWorldPx(lat, lng, zoom.toDouble())
                return Offset(
                    x = (wx - centerWorldX + halfW).toFloat(),
                    y = (wy - centerWorldY + halfH).toFloat()
                )
            }

            if (detailsConfig.showGeofences) {
                geofences.filter { it.active }.forEach { zone ->
                    val center = project(zone.lat, zone.lng)
                    val zColor = if (zone.type == "RESTRICTED") CrystalColors.RubyBright else CrystalColors.EmeraldBright
                    val rPx = metersToPixels(zone.radiusMeters.toDouble(), zone.lat, zoom.toDouble())
                        .coerceIn(22f, w * 0.65f)
                    drawCircle(color = zColor.copy(alpha = 0.18f), radius = rPx, center = center)
                    drawCircle(
                        color = zColor.copy(alpha = 0.88f),
                        radius = rPx,
                        center = center,
                        style = Stroke(width = 3f, pathEffect = PathEffect.dashPathEffect(floatArrayOf(14f, 10f)))
                    )
                }
            }

            val projectedPoints = trail.map { project(it.lat, it.lng) }

            if (detailsConfig.showTraffic && projectedPoints.size >= 2) {
                for (i in 0 until projectedPoints.lastIndex) {
                    val start = projectedPoints[i]
                    val end = projectedPoints[i + 1]
                    val speed = trail.getOrNull(i + 1)?.speedKmh ?: device.speedKmh
                    val trafficColor = when {
                        speed < 8.0 -> CrystalColors.RubyBright
                        speed < 18.0 -> CrystalColors.GoldBright
                        else -> CrystalColors.EmeraldBright
                    }
                    drawLine(
                        color = trafficColor.copy(alpha = 0.86f),
                        start = Offset(start.x + 6f, start.y + 6f),
                        end = Offset(end.x + 6f, end.y + 6f),
                        strokeWidth = 7f,
                        cap = StrokeCap.Round
                    )
                }
            }

            if (detailsConfig.showRouteTrail && projectedPoints.size >= 2) {
                val routePath = Path().apply {
                    moveTo(projectedPoints.first().x, projectedPoints.first().y)
                    for (i in 1 until projectedPoints.size) {
                        lineTo(projectedPoints[i].x, projectedPoints[i].y)
                    }
                }
                val outerColor = if (activeLayer == MapLayerType.SATELLITE) Color.White.copy(alpha = 0.78f) else CrystalColors.VioletDeep.copy(alpha = 0.34f)
                drawPath(
                    path = routePath,
                    color = outerColor,
                    style = Stroke(width = 12f, cap = StrokeCap.Round, join = StrokeJoin.Round)
                )
                drawPath(
                    path = routePath,
                    brush = Brush.linearGradient(CrystalColors.RainbowSpectrum),
                    style = Stroke(width = 6.5f, cap = StrokeCap.Round, join = StrokeJoin.Round)
                )

                for (i in 0 until projectedPoints.lastIndex) {
                    val p1 = projectedPoints[i]
                    val p2 = projectedPoints[i + 1]
                    val mid = Offset((p1.x + p2.x) / 2f, (p1.y + p2.y) / 2f)
                    val angle = atan2((p2.y - p1.y).toDouble(), (p2.x - p1.x).toDouble())
                    val arrowLen = 11f
                    val leftWing = Offset(
                        x = mid.x - (arrowLen * cos(angle - 0.55)).toFloat(),
                        y = mid.y - (arrowLen * sin(angle - 0.55)).toFloat()
                    )
                    val rightWing = Offset(
                        x = mid.x - (arrowLen * cos(angle + 0.55)).toFloat(),
                        y = mid.y - (arrowLen * sin(angle + 0.55)).toFloat()
                    )
                    drawLine(Color.White, leftWing, mid, strokeWidth = 3f, cap = StrokeCap.Round)
                    drawLine(Color.White, rightWing, mid, strokeWidth = 3f, cap = StrokeCap.Round)
                }

                projectedPoints.dropLast(1).forEachIndexed { i, pt ->
                    drawCircle(Color.White, radius = 8f, center = pt)
                    drawCircle(CrystalColors.RainbowSpectrum[i % CrystalColors.RainbowSpectrum.size], radius = 5.2f, center = pt)
                }
            }

            // Live Pulsing Current Position Pin (ONLY drawn when real GPS coordinates exist!)
            if (hasValidGps) {
                val currentPos = projectedPoints.lastOrNull() ?: project(device.lat, device.lng)
                val pinColor = if (device.insideSafeZone) CrystalColors.MagentaPrimary else CrystalColors.RubyBright
                drawCircle(
                    color = pinColor.copy(alpha = pulseAlpha * 0.78f),
                    radius = pulseRadius,
                    center = currentPos
                )
                drawCircle(
                    color = CrystalColors.VioletDeep.copy(alpha = 0.28f),
                    radius = 15f,
                    center = Offset(currentPos.x, currentPos.y + 3f)
                )
                drawCircle(Color.White, radius = 14f, center = currentPos)
                drawCircle(color = pinColor, radius = 9.5f, center = currentPos)
                drawCircle(Color.White.copy(alpha = 0.82f), radius = 3.2f, center = Offset(currentPos.x - 2.5f, currentPos.y - 2.5f))
            }
        }

        // Top-Left Active Layer Readout + Awaiting GPS notice + Traffic Legend (Translucent Waterdrop Glass)
        Column(
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(10.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Row(
                modifier = Modifier
                    .shadow(8.dp, CircleShape, ambientColor = CrystalColors.WaterDropAqua.copy(alpha = 0.24f))
                    .clip(CircleShape)
                    .background(
                        when {
                            activeLayer == MapLayerType.SATELLITE -> Color(0xC85E3D0D)
                            CrystalColors.isDark -> CrystalColors.SubSurface
                            else -> Color.White.copy(alpha = 0.78f)
                        }
                    )
                    .border(
                        1.2.dp,
                        if (activeLayer == MapLayerType.SATELLITE) CrystalColors.WaterDropIce.copy(alpha = 0.75f) else CrystalColors.CardBorderRim,
                        CircleShape
                    )
                    .clickable { showLayersPanel = true }
                    .padding(horizontal = 12.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = activeLayer.icon,
                    contentDescription = null,
                    tint = if (activeLayer == MapLayerType.SATELLITE) CrystalColors.WaterDropIce else CrystalColors.TextAccent,
                    modifier = Modifier.size(15.dp)
                )
                Spacer(Modifier.width(6.dp))
                Text(
                    text = "${activeLayer.title} • ${activeLayer.badge}",
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.ExtraBold,
                    color = if (activeLayer == MapLayerType.SATELLITE) Color.White else CrystalColors.InkPrimary
                )
            }

            if (!hasValidGps) {
                Row(
                    modifier = Modifier
                        .shadow(8.dp, CircleShape)
                        .clip(CircleShape)
                        .background(Brush.horizontalGradient(listOf(Color(0xD8EA580C), Color(0xD8D97706))))
                        .border(1.1.dp, Color.White.copy(alpha = 0.85f), CircleShape)
                        .padding(horizontal = 10.dp, vertical = 5.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(Icons.Filled.GpsFixed, null, tint = Color.White, modifier = Modifier.size(13.dp))
                    Spacer(Modifier.width(5.dp))
                    Text(
                        text = "Tap Sync Real GPS to lock live pin",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color.White
                    )
                }
            }

            if (detailsConfig.showTraffic) {
                Row(
                    modifier = Modifier
                        .shadow(6.dp, CircleShape)
                        .clip(CircleShape)
                        .background(Color(0xC85E3D0D))
                        .border(1.dp, Color.White.copy(alpha = 0.45f), CircleShape)
                        .padding(horizontal = 10.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text("Traffic:", fontSize = 9.sp, color = Color.White.copy(alpha = 0.92f), fontWeight = FontWeight.Bold)
                    Box(Modifier.size(8.dp).clip(CircleShape).background(CrystalColors.EmeraldBright))
                    Box(Modifier.size(8.dp).clip(CircleShape).background(CrystalColors.GoldBright))
                    Box(Modifier.size(8.dp).clip(CircleShape).background(CrystalColors.RubyBright))
                }
            }
        }

        // Top-Right Waterdrop Glass Layers & Fullscreen Circle Buttons
        Column(
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(10.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
            horizontalAlignment = Alignment.End
        ) {
            CrystalCircleButton(
                onClick = { showLayersPanel = !showLayersPanel },
                contentDescriptionText = "Open map layers",
                size = 44.dp,
                topColor = CrystalColors.WaterDropAqua,
                bottomColor = CrystalColors.WaterDropSapphire,
                modifier = Modifier.testTag("map_layers_fab")
            ) {
                Icon(Icons.Filled.Layers, null, tint = CrystalColors.InkPrimary, modifier = Modifier.size(21.dp))
            }

            CrystalCircleButton(
                onClick = onToggleFullscreen,
                contentDescriptionText = if (isFullscreen) "Exit full screen map" else "Expand full screen map",
                size = 40.dp,
                topColor = CrystalColors.VioletBright,
                bottomColor = CrystalColors.VioletDeep,
                modifier = Modifier.testTag("map_fullscreen_btn")
            ) {
                Icon(
                    imageVector = if (isFullscreen) Icons.Filled.FullscreenExit else Icons.Filled.Fullscreen,
                    contentDescription = null,
                    tint = CrystalColors.InkPrimary,
                    modifier = Modifier.size(19.dp)
                )
            }
        }

        // Bottom-Right Waterdrop Zoom (+ / -) & Recenter Controls
        Column(
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(end = 10.dp, bottom = 58.dp),
            verticalArrangement = Arrangement.spacedBy(7.dp),
            horizontalAlignment = Alignment.End
        ) {
            CrystalCircleButton(
                onClick = { zoom = (zoom + 1f).coerceAtMost(18f) },
                contentDescriptionText = "Zoom in",
                size = 38.dp,
                topColor = CrystalColors.WaterDropIce,
                bottomColor = CrystalColors.WaterDropAqua,
                modifier = Modifier.testTag("map_zoom_in_btn")
            ) {
                Icon(Icons.Filled.Add, null, tint = CrystalColors.InkPrimary, modifier = Modifier.size(18.dp))
            }
            CrystalCircleButton(
                onClick = { zoom = (zoom - 1f).coerceAtLeast(3.5f) },
                contentDescriptionText = "Zoom out",
                size = 38.dp,
                topColor = CrystalColors.WaterDropIce,
                bottomColor = CrystalColors.WaterDropCyan,
                modifier = Modifier.testTag("map_zoom_out_btn")
            ) {
                Icon(Icons.Filled.Remove, null, tint = CrystalColors.InkPrimary, modifier = Modifier.size(18.dp))
            }
            CrystalCircleButton(
                onClick = {
                    if (hasValidGps) {
                        centerLat = device.lat
                        centerLng = device.lng
                        zoom = 15.2f
                    } else {
                        centerLat = 20.5937
                        centerLng = 78.9629
                        zoom = 4.5f
                    }
                },
                contentDescriptionText = "Recenter on live device",
                size = 40.dp,
                topColor = CrystalColors.EmeraldBright,
                bottomColor = CrystalColors.EmeraldDeep,
                modifier = Modifier.testTag("map_recenter_btn")
            ) {
                Icon(Icons.Filled.MyLocation, null, tint = CrystalColors.TextEmerald, modifier = Modifier.size(19.dp))
            }
        }

        // Bottom Quick 3-Layer Translucent Switcher Pill Bar
        Row(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .padding(horizontal = 10.dp, vertical = 8.dp)
                .shadow(10.dp, CircleShape, ambientColor = CrystalColors.WaterDropAqua.copy(alpha = 0.22f))
                .clip(CircleShape)
                .background(CrystalColors.SubSurface)
                .border(1.3.dp, CrystalColors.CardBorderRim, CircleShape)
                .padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            MapLayerType.entries.forEach { layer ->
                val selected = layer == activeLayer
                val (selTop, selBot) = when (layer) {
                    MapLayerType.DEFAULT -> Color(0xCCF59E0B) to Color(0xCCB45309)
                    MapLayerType.SATELLITE -> Color(0xCCC084FC) to Color(0xCC7E22CE)
                    MapLayerType.TERRAIN -> Color(0xCCFB7185) to Color(0xCCBE123C)
                }
                Row(
                    modifier = Modifier
                        .weight(1f)
                        .clip(CircleShape)
                        .background(
                            if (selected) {
                                Brush.verticalGradient(listOf(selTop, selBot))
                            } else if (CrystalColors.isDark) {
                                Brush.verticalGradient(listOf(Color(0xB86E4A11), Color(0xCC4A3008)))
                            } else {
                                Brush.verticalGradient(listOf(Color.White.copy(alpha = 0.45f), Color(0x44F9A8D4)))
                            }
                        )
                        .border(
                            width = if (selected) 1.2.dp else 0.8.dp,
                            color = if (selected) Color.White.copy(alpha = 0.92f) else CrystalColors.CardBorderRim.copy(alpha = 0.6f),
                            shape = CircleShape
                        )
                        .clickable { onSelectLayer(layer) }
                        .padding(vertical = 7.dp, horizontal = 6.dp)
                        .testTag("quick_layer_${layer.name.lowercase()}"),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = layer.icon,
                        contentDescription = null,
                        tint = if (selected) Color.White else CrystalColors.InkPrimary,
                        modifier = Modifier.size(14.dp)
                    )
                    Spacer(Modifier.width(4.dp))
                    Text(
                        text = layer.title,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = if (selected) FontWeight.ExtraBold else FontWeight.SemiBold,
                        color = if (selected) Color.White else CrystalColors.InkPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }

        // Translucent Mist Scrim & Waterdrop Map Layers Drawer Overlay
        if (showLayersPanel) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(CrystalColors.ScrimPlum)
                    .clickable { showLayersPanel = false }
                    .padding(12.dp),
                contentAlignment = Alignment.BottomCenter
            ) {
                MapLayersSheetCard(
                    activeLayer = activeLayer,
                    onSelectLayer = { layer -> onSelectLayer(layer) },
                    detailsConfig = detailsConfig,
                    onUpdateDetails = onUpdateDetails,
                    onClose = { showLayersPanel = false },
                    modifier = Modifier.clickable(enabled = false) {}
                )
            }
        }
    }
}

@Composable
fun MapLayersSheetCard(
    activeLayer: MapLayerType,
    onSelectLayer: (MapLayerType) -> Unit,
    detailsConfig: MapDetailsConfig,
    onUpdateDetails: (MapDetailsConfig) -> Unit,
    onClose: () -> Unit,
    modifier: Modifier = Modifier
) {
    CrystalCard(
        modifier = modifier,
        cornerRadius = 24.dp,
        contentPadding = PaddingValues(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.Layers, null, tint = CrystalColors.WaterDropAqua, modifier = Modifier.size(20.dp))
                Spacer(Modifier.width(8.dp))
                Text(
                    text = "Map Type (3 Layers)",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.ExtraBold,
                    color = CrystalColors.InkPrimary
                )
            }
            CrystalCircleButton(
                onClick = onClose,
                contentDescriptionText = "Close layers panel",
                size = 34.dp,
                topColor = CrystalColors.RubyBright,
                bottomColor = CrystalColors.RubyDeep
            ) {
                Icon(Icons.Filled.Close, null, tint = CrystalColors.TextRuby, modifier = Modifier.size(16.dp))
            }
        }

        Spacer(Modifier.height(10.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            MapLayerType.entries.forEach { layer ->
                val selected = layer == activeLayer
                val accentColor = when (layer) {
                    MapLayerType.DEFAULT -> CrystalColors.WaterDropAqua
                    MapLayerType.SATELLITE -> CrystalColors.VioletPrimary
                    MapLayerType.TERRAIN -> CrystalColors.EmeraldPrimary
                }
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(16.dp))
                        .background(if (selected) accentColor.copy(alpha = 0.16f) else CrystalColors.SubSurface)
                        .border(
                            width = if (selected) 1.8.dp else 1.dp,
                            color = if (selected) accentColor else CrystalColors.CardBorderRim,
                            shape = RoundedCornerShape(16.dp)
                        )
                        .clickable { onSelectLayer(layer) }
                        .padding(7.dp)
                        .testTag("sheet_layer_${layer.name.lowercase()}"),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(54.dp)
                            .clip(RoundedCornerShape(10.dp))
                    ) {
                        MapLayerMiniPreview(layer = layer, modifier = Modifier.fillMaxSize())
                        if (selected) {
                            Icon(
                                imageVector = Icons.Filled.CheckCircle,
                                contentDescription = "Selected layer",
                                tint = accentColor,
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .padding(4.dp)
                                    .size(18.dp)
                                    .clip(CircleShape)
                                    .background(Color.White)
                            )
                        }
                    }
                    Spacer(Modifier.height(5.dp))
                    Text(
                        text = layer.title,
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = if (selected) FontWeight.ExtraBold else FontWeight.Bold,
                        color = if (selected) accentColor else CrystalColors.InkPrimary
                    )
                    Text(
                        text = layer.description,
                        style = MaterialTheme.typography.labelSmall,
                        fontSize = 9.sp,
                        color = CrystalColors.InkSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }

        Spacer(Modifier.height(12.dp))

        Text(
            text = "Map Details",
            style = MaterialTheme.typography.labelLarge,
            color = CrystalColors.InkSecondary,
            fontWeight = FontWeight.Bold
        )

        Spacer(Modifier.height(8.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            MapDetailToggleTile(
                label = "Traffic",
                icon = Icons.Filled.Traffic,
                active = detailsConfig.showTraffic,
                accentColor = CrystalColors.TextGold,
                onClick = { onUpdateDetails(detailsConfig.copy(showTraffic = !detailsConfig.showTraffic)) },
                modifier = Modifier.weight(1f).testTag("detail_toggle_traffic")
            )
            MapDetailToggleTile(
                label = "Zones",
                icon = Icons.Filled.Radar,
                active = detailsConfig.showGeofences,
                accentColor = CrystalColors.TextEmerald,
                onClick = { onUpdateDetails(detailsConfig.copy(showGeofences = !detailsConfig.showGeofences)) },
                modifier = Modifier.weight(1f).testTag("detail_toggle_geofences")
            )
            MapDetailToggleTile(
                label = "Trail",
                icon = Icons.Filled.Route,
                active = detailsConfig.showRouteTrail,
                accentColor = CrystalColors.TextAccent,
                onClick = { onUpdateDetails(detailsConfig.copy(showRouteTrail = !detailsConfig.showRouteTrail)) },
                modifier = Modifier.weight(1f).testTag("detail_toggle_trail")
            )
            MapDetailToggleTile(
                label = "Labels",
                icon = Icons.Filled.Label,
                active = detailsConfig.showSatelliteLabels,
                accentColor = if (CrystalColors.isDark) CrystalColors.MagentaBright else CrystalColors.VioletDeep,
                onClick = { onUpdateDetails(detailsConfig.copy(showSatelliteLabels = !detailsConfig.showSatelliteLabels)) },
                modifier = Modifier.weight(1f).testTag("detail_toggle_labels")
            )
        }
    }
}

@Composable
private fun MapDetailToggleTile(
    label: String,
    icon: ImageVector,
    active: Boolean,
    accentColor: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val shape = RoundedCornerShape(14.dp)
    Column(
        modifier = modifier
            .clip(shape)
            .background(if (active) accentColor.copy(alpha = 0.18f) else CrystalColors.SubSurface)
            .border(
                width = if (active) 1.5.dp else 1.dp,
                color = if (active) accentColor else CrystalColors.CardBorderRim,
                shape = shape
            )
            .clickable(onClick = onClick)
            .padding(vertical = 8.dp, horizontal = 4.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Icon(
            imageVector = icon,
            contentDescription = label,
            tint = if (active) accentColor else CrystalColors.InkSecondary,
            modifier = Modifier.size(18.dp)
        )
        Spacer(Modifier.height(3.dp))
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            fontWeight = if (active) FontWeight.ExtraBold else FontWeight.Medium,
            color = if (active) accentColor else CrystalColors.InkSecondary,
            maxLines = 1
        )
    }
}

@Composable
private fun MapLayerMiniPreview(layer: MapLayerType, modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        when (layer) {
            MapLayerType.DEFAULT -> {
                drawRect(Color(0xFFFFF6EB))
                drawRect(Color(0xFFCDE8C6), topLeft = Offset(w * 0.06f, h * 0.08f), size = Size(w * 0.36f, h * 0.36f))
                drawRect(Color(0xFFFDE6B8), topLeft = Offset(w * 0.62f, h * 0.56f), size = Size(w * 0.38f, h * 0.44f))
                drawLine(Color.White, Offset(0f, h * 0.48f), Offset(w, h * 0.48f), strokeWidth = 6f)
                drawLine(Color.White, Offset(w * 0.46f, 0f), Offset(w * 0.46f, h), strokeWidth = 6f)
                drawLine(CrystalColors.OrangeBright, Offset(0f, h * 0.78f), Offset(w, h * 0.20f), strokeWidth = 4.5f)
            }
            MapLayerType.SATELLITE -> {
                drawRect(
                    Brush.linearGradient(listOf(Color(0xFF217A52), Color(0xFF2C9464), Color(0xFF6B2464)))
                )
                drawCircle(Color(0xFF2E7D52), radius = w * 0.25f, center = Offset(w * 0.22f, h * 0.30f))
                drawCircle(Color(0xFF276B45), radius = w * 0.22f, center = Offset(w * 0.78f, h * 0.72f))
                drawRect(Color(0xFFC98A9E).copy(alpha = 0.65f), topLeft = Offset(w * 0.42f, h * 0.20f), size = Size(w * 0.18f, h * 0.22f))
                drawRect(Color(0xFFE0B4A4).copy(alpha = 0.65f), topLeft = Offset(w * 0.65f, h * 0.16f), size = Size(w * 0.16f, h * 0.18f))
                drawLine(CrystalColors.GoldBright.copy(alpha = 0.85f), Offset(0f, h * 0.68f), Offset(w, h * 0.36f), strokeWidth = 3f)
            }
            MapLayerType.TERRAIN -> {
                drawRect(
                    Brush.verticalGradient(listOf(Color(0xFFDCECC8), Color(0xFFF5F3DA), Color(0xFFD5E6BE)))
                )
                val contourColor = Color(0xFF6B9452).copy(alpha = 0.65f)
                for (r in listOf(0.18f, 0.32f, 0.46f)) {
                    drawCircle(
                        color = contourColor,
                        radius = w * r,
                        center = Offset(w * 0.32f, h * 0.42f),
                        style = Stroke(width = 1.6f)
                    )
                    drawCircle(
                        color = contourColor,
                        radius = w * (r * 0.85f),
                        center = Offset(w * 0.78f, h * 0.72f),
                        style = Stroke(width = 1.6f)
                    )
                }
                drawLine(CrystalColors.EmeraldPrimary, Offset(0f, h * 0.85f), Offset(w, h * 0.18f), strokeWidth = 3f)
            }
        }
    }
}

private fun DrawScope.drawLayerFallbackBackdrop(
    layer: MapLayerType,
    centerWorldX: Double,
    centerWorldY: Double
) {
    val w = size.width
    val h = size.height
    val gridStep = 64f
    val ox = (-(centerWorldX % gridStep)).toFloat()
    val oy = (-(centerWorldY % gridStep)).toFloat()

    when (layer) {
        MapLayerType.DEFAULT -> {
            drawRect(Color(0xFFFFF8F2))
            var x = ox
            while (x < w) {
                drawLine(Color(0xFFF3E2D4), Offset(x, 0f), Offset(x, h), strokeWidth = 1.5f)
                x += gridStep
            }
            var y = oy
            while (y < h) {
                drawLine(Color(0xFFF3E2D4), Offset(0f, y), Offset(w, y), strokeWidth = 1.5f)
                y += gridStep
            }
        }
        MapLayerType.SATELLITE -> {
            drawRect(
                Brush.linearGradient(listOf(Color(0xFF217A52), Color(0xFF2C9464), Color(0xFF6B2464)))
            )
            var x = ox
            while (x < w) {
                drawLine(CrystalColors.GoldBright.copy(alpha = 0.10f), Offset(x, 0f), Offset(x, h), strokeWidth = 1f)
                x += gridStep
            }
            var y = oy
            while (y < h) {
                drawLine(CrystalColors.GoldBright.copy(alpha = 0.10f), Offset(0f, y), Offset(w, y), strokeWidth = 1f)
                y += gridStep
            }
        }
        MapLayerType.TERRAIN -> {
            drawRect(
                Brush.verticalGradient(listOf(Color(0xFFDFECCF), Color(0xFFF4F3DE), Color(0xFFD4E5BF)))
            )
            val contour = Color(0xFF6D9455).copy(alpha = 0.28f)
            for (i in 1..5) {
                drawCircle(
                    color = contour,
                    radius = (w * 0.12f) * i,
                    center = Offset(w * 0.3f, h * 0.45f),
                    style = Stroke(width = 2f)
                )
                drawCircle(
                    color = contour,
                    radius = (w * 0.10f) * i,
                    center = Offset(w * 0.78f, h * 0.68f),
                    style = Stroke(width = 2f)
                )
            }
        }
    }
}
