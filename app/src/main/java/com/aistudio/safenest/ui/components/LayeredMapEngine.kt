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
import com.aistudio.safenest.ui.theme.JetBrainsMono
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

/**
 * The 3 Google Maps-style base map layers:
 * 1. DEFAULT   — Clean street map with roads, avenues, parks, buildings & landmarks
 * 2. SATELLITE — High-resolution aerial Earth imagery + optional hybrid road/place labels
 * 3. TERRAIN   — Topographic relief with elevation contours, hills, valleys & water
 */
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

/**
 * Google Maps-style "Map details" overlays layered over any of the 3 base map types.
 */
data class MapDetailsConfig(
    val showTraffic: Boolean = true,
    val showGeofences: Boolean = true,
    val showRouteTrail: Boolean = true,
    val showSatelliteLabels: Boolean = true
)

/**
 * Thread-safe in-memory tile bitmap cache for fast, fluid layer switching and panning.
 */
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
 * Full-featured interactive 3-Layer Google Maps-style Native Map View.
 * Loads real HTTPS map tiles (Default Street, Satellite Hybrid, Topographic Terrain),
 * supports pinch-to-zoom, pan, +/- buttons, recenter, fullscreen toggle, and a
 * dedicated Google Maps Layers Drawer with Map Types + Map Details.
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
    var centerLat by remember(device.id) { mutableDoubleStateOf(device.lat) }
    var centerLng by remember(device.id) { mutableDoubleStateOf(device.lng) }
    var zoom by remember(device.id) { mutableFloatStateOf(14.5f) }
    var canvasSize by remember { mutableStateOf(IntSize(800, 600)) }
    var tileTick by remember { mutableIntStateOf(0) }
    var showLayersPanel by remember { mutableStateOf(false) }

    // Follow newly recorded live device movement steps automatically
    LaunchedEffect(device.lat, device.lng) {
        centerLat = device.lat
        centerLng = device.lng
    }

    val trail = remember(device.routeHistory, device.lat, device.lng) {
        if (device.routeHistory.isNotEmpty()) device.routeHistory
        else listOf(
            LocationWaypoint(
                lat = device.lat,
                lng = device.lng,
                speedKmh = device.speedKmh,
                accuracy = device.accuracy,
                timestampMs = System.currentTimeMillis(),
                label = device.locationLabel
            )
        )
    }

    val tileZoom = floor(zoom).toInt().coerceIn(3, 18)
    val maxTileIdx = (1 shl tileZoom)

    // Compute visible tiles and fetch them concurrently on IO dispatcher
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
                width = if (isFullscreen) 0.dp else 1.5.dp,
                color = when (activeLayer) {
                    MapLayerType.DEFAULT -> CrystalColors.CobaltPrimary.copy(alpha = 0.28f)
                    MapLayerType.SATELLITE -> CrystalColors.CyanBright.copy(alpha = 0.48f)
                    MapLayerType.TERRAIN -> CrystalColors.EmeraldBright.copy(alpha = 0.42f)
                },
                shape = containerShape
            )
            .onSizeChanged { canvasSize = it }
            .pointerInput(Unit) {
                detectTransformGestures { _, pan, gestureZoom, _ ->
                    val newZoom = (zoom + (ln(gestureZoom.toDouble()) / ln(2.0)).toFloat()).coerceIn(5f, 18f)
                    val (curX, curY) = latLngToWorldPx(centerLat, centerLng, zoom.toDouble())
                    val (nLat, nLng) = worldPxToLatLng(curX - pan.x, curY - pan.y, zoom.toDouble())
                    centerLat = nLat
                    centerLng = nLng
                    zoom = newZoom
                }
            }
    ) {
        // Real Web-Mercator Tile + Live Telemetry Canvas
        Canvas(modifier = Modifier.fillMaxSize()) {
            // Read tileTick to trigger redraw whenever async tiles arrive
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

            // 1. Layer-specific high-craft procedural backdrop (instant visual feedback while tiles stream)
            drawLayerFallbackBackdrop(activeLayer, centerWorldX, centerWorldY)

            // 2. Render fetched real map tiles in exact Web Mercator positions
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

                // Hybrid Satellite Road + Place Labels overlay (just like Google Maps Satellite!)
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

            // 3. Active Geofence Zones (true meter-scaled radius!)
            if (detailsConfig.showGeofences) {
                geofences.filter { it.active }.forEach { zone ->
                    val center = project(zone.lat, zone.lng)
                    val zColor = if (zone.type == "RESTRICTED") CrystalColors.CrimsonBright else CrystalColors.EmeraldBright
                    val rPx = metersToPixels(zone.radiusMeters.toDouble(), zone.lat, zoom.toDouble())
                        .coerceIn(22f, w * 0.65f)
                    drawCircle(color = zColor.copy(alpha = 0.18f), radius = rPx, center = center)
                    drawCircle(
                        color = zColor.copy(alpha = 0.85f),
                        radius = rPx,
                        center = center,
                        style = Stroke(width = 3f, pathEffect = PathEffect.dashPathEffect(floatArrayOf(14f, 10f)))
                    )
                }
            }

            val projectedPoints = trail.map { project(it.lat, it.lng) }

            // 4. Optional Google Maps-style Live Traffic Flow Ribbons
            if (detailsConfig.showTraffic && projectedPoints.size >= 2) {
                for (i in 0 until projectedPoints.lastIndex) {
                    val start = projectedPoints[i]
                    val end = projectedPoints[i + 1]
                    val speed = trail.getOrNull(i + 1)?.speedKmh ?: device.speedKmh
                    val trafficColor = when {
                        speed < 8.0 -> Color(0xFFEF4444)   // Heavy traffic (Red)
                        speed < 18.0 -> Color(0xFFF59E0B)  // Moderate traffic (Amber)
                        else -> Color(0xFF10B981)          // Smooth flow (Green)
                    }
                    // Offset parallel traffic lane ribbon beside route
                    drawLine(
                        color = trafficColor.copy(alpha = 0.85f),
                        start = Offset(start.x + 6f, start.y + 6f),
                        end = Offset(end.x + 6f, end.y + 6f),
                        strokeWidth = 7f,
                        cap = StrokeCap.Round
                    )
                }
            }

            // 5. Real-Time Movement Breadcrumb Polyline + Directional Chevrons
            if (detailsConfig.showRouteTrail && projectedPoints.size >= 2) {
                val routePath = Path().apply {
                    moveTo(projectedPoints.first().x, projectedPoints.first().y)
                    for (i in 1 until projectedPoints.size) {
                        lineTo(projectedPoints[i].x, projectedPoints[i].y)
                    }
                }
                val outerColor = if (activeLayer == MapLayerType.SATELLITE) Color.White.copy(alpha = 0.72f) else CrystalColors.CobaltDeep.copy(alpha = 0.38f)
                drawPath(
                    path = routePath,
                    color = outerColor,
                    style = Stroke(width = 12f, cap = StrokeCap.Round, join = StrokeJoin.Round)
                )
                drawPath(
                    path = routePath,
                    brush = Brush.linearGradient(
                        listOf(CrystalColors.CobaltPrimary, CrystalColors.CyanBright, CrystalColors.EmeraldBright)
                    ),
                    style = Stroke(width = 6f, cap = StrokeCap.Round, join = StrokeJoin.Round)
                )

                // Directional arrowheads along movement segments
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

                // Historical stop pins
                projectedPoints.dropLast(1).forEach { pt ->
                    drawCircle(Color.White, radius = 8f, center = pt)
                    drawCircle(CrystalColors.CobaltPrimary, radius = 5f, center = pt)
                }
            }

            // 6. Live Pulsing Current Position Pin
            val currentPos = projectedPoints.lastOrNull() ?: project(device.lat, device.lng)
            drawCircle(
                color = CrystalColors.CobaltPrimary.copy(alpha = pulseAlpha * 0.75f),
                radius = pulseRadius,
                center = currentPos
            )
            drawCircle(
                color = Color.Black.copy(alpha = 0.25f),
                radius = 15f,
                center = Offset(currentPos.x, currentPos.y + 3f)
            )
            drawCircle(Color.White, radius = 14f, center = currentPos)
            drawCircle(
                color = if (device.insideSafeZone) CrystalColors.CobaltPrimary else CrystalColors.CrimsonBright,
                radius = 9.5f,
                center = currentPos
            )
            drawCircle(Color.White.copy(alpha = 0.75f), radius = 3.2f, center = Offset(currentPos.x - 2.5f, currentPos.y - 2.5f))
        }

        // Top-Left Active Layer Readout + Traffic Legend (when enabled)
        Column(
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(10.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Row(
                modifier = Modifier
                    .shadow(8.dp, RoundedCornerShape(10.dp))
                    .clip(RoundedCornerShape(10.dp))
                    .background(
                        if (activeLayer == MapLayerType.SATELLITE) Color(0xEB0B1B36) else Color(0xF5FFFFFF)
                    )
                    .border(
                        1.dp,
                        if (activeLayer == MapLayerType.SATELLITE) CrystalColors.CyanBright.copy(alpha = 0.5f) else CrystalColors.BorderLight,
                        RoundedCornerShape(10.dp)
                    )
                    .clickable { showLayersPanel = true }
                    .padding(horizontal = 10.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = activeLayer.icon,
                    contentDescription = null,
                    tint = if (activeLayer == MapLayerType.SATELLITE) CrystalColors.CyanBright else CrystalColors.CobaltPrimary,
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

            if (detailsConfig.showTraffic) {
                Row(
                    modifier = Modifier
                        .shadow(6.dp, RoundedCornerShape(8.dp))
                        .clip(RoundedCornerShape(8.dp))
                        .background(Color(0xE80F172A))
                        .padding(horizontal = 8.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text("Traffic:", fontSize = 9.sp, color = Color.White.copy(alpha = 0.85f), fontWeight = FontWeight.Bold)
                    Box(Modifier.size(8.dp).clip(CircleShape).background(Color(0xFF10B981)))
                    Box(Modifier.size(8.dp).clip(CircleShape).background(Color(0xFFF59E0B)))
                    Box(Modifier.size(8.dp).clip(CircleShape).background(Color(0xFFEF4444)))
                }
            }
        }

        // Top-Right Google Maps-style Solid Crystal Layers & Fullscreen Circle Buttons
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
                topColor = CrystalColors.CobaltBright,
                bottomColor = CrystalColors.CobaltDeep,
                modifier = Modifier.testTag("map_layers_fab")
            ) {
                Icon(Icons.Filled.Layers, null, tint = Color.White, modifier = Modifier.size(21.dp))
            }

            CrystalCircleButton(
                onClick = onToggleFullscreen,
                contentDescriptionText = if (isFullscreen) "Exit full screen map" else "Expand full screen map",
                size = 40.dp,
                topColor = Color(0xFF334155),
                bottomColor = Color(0xFF0F172A),
                modifier = Modifier.testTag("map_fullscreen_btn")
            ) {
                Icon(
                    imageVector = if (isFullscreen) Icons.Filled.FullscreenExit else Icons.Filled.Fullscreen,
                    contentDescription = null,
                    tint = Color.White,
                    modifier = Modifier.size(19.dp)
                )
            }
        }

        // Bottom-Right Zoom (+ / -) & Recenter Controls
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
                topColor = Color(0xFF2563EB),
                bottomColor = Color(0xFF1E3A8A),
                modifier = Modifier.testTag("map_zoom_in_btn")
            ) {
                Icon(Icons.Filled.Add, null, tint = Color.White, modifier = Modifier.size(18.dp))
            }
            CrystalCircleButton(
                onClick = { zoom = (zoom - 1f).coerceAtLeast(5f) },
                contentDescriptionText = "Zoom out",
                size = 38.dp,
                topColor = Color(0xFF2563EB),
                bottomColor = Color(0xFF1E3A8A),
                modifier = Modifier.testTag("map_zoom_out_btn")
            ) {
                Icon(Icons.Filled.Remove, null, tint = Color.White, modifier = Modifier.size(18.dp))
            }
            CrystalCircleButton(
                onClick = {
                    centerLat = device.lat
                    centerLng = device.lng
                    zoom = 15f
                },
                contentDescriptionText = "Recenter on live device",
                size = 40.dp,
                topColor = CrystalColors.EmeraldBright,
                bottomColor = CrystalColors.EmeraldDeep,
                modifier = Modifier.testTag("map_recenter_btn")
            ) {
                Icon(Icons.Filled.MyLocation, null, tint = Color.White, modifier = Modifier.size(19.dp))
            }
        }

        // Bottom Quick 3-Layer Switcher Bar (Default | Satellite | Terrain — 1 tap switching!)
        Row(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .padding(horizontal = 10.dp, vertical = 8.dp)
                .shadow(10.dp, RoundedCornerShape(14.dp))
                .clip(RoundedCornerShape(14.dp))
                .background(Color(0xF4FFFFFF))
                .border(1.dp, Color.White, RoundedCornerShape(14.dp))
                .padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            MapLayerType.entries.forEach { layer ->
                val selected = layer == activeLayer
                val btnShape = RoundedCornerShape(10.dp)
                Row(
                    modifier = Modifier
                        .weight(1f)
                        .clip(btnShape)
                        .background(
                            if (selected) {
                                Brush.verticalGradient(listOf(CrystalColors.CobaltBright, CrystalColors.CobaltDeep))
                            } else {
                                Brush.verticalGradient(listOf(Color(0xFFF1F5FD), Color(0xFFE7EFFB)))
                            }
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

        // Google Maps-style Floating Layers & Map Details Drawer Overlay
        if (showLayersPanel) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black.copy(alpha = 0.42f))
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

/**
 * Authentic Google Maps-inspired "Map Type (3 Layers)" + "Map Details" picker sheet
 * with rich miniature preview thumbnails for Default, Satellite, and Terrain.
 */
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
        cornerRadius = 20.dp,
        contentPadding = PaddingValues(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.Layers, null, tint = CrystalColors.CobaltPrimary, modifier = Modifier.size(20.dp))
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
                topColor = Color(0xFF64748B),
                bottomColor = Color(0xFF334155)
            ) {
                Icon(Icons.Filled.Close, null, tint = Color.White, modifier = Modifier.size(16.dp))
            }
        }

        Spacer(Modifier.height(10.dp))

        // 3 Visual Layer Preview Cards: Default | Satellite | Terrain
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            MapLayerType.entries.forEach { layer ->
                val selected = layer == activeLayer
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(14.dp))
                        .background(if (selected) Color(0xFFE8F1FF) else Color(0xFFF6F8FD))
                        .border(
                            width = if (selected) 2.dp else 1.dp,
                            color = if (selected) CrystalColors.CobaltPrimary else CrystalColors.BorderLight,
                            shape = RoundedCornerShape(14.dp)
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
                                tint = CrystalColors.CobaltPrimary,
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
                        color = if (selected) CrystalColors.CobaltDeep else CrystalColors.InkPrimary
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
                accentColor = CrystalColors.AmberDeep,
                onClick = { onUpdateDetails(detailsConfig.copy(showTraffic = !detailsConfig.showTraffic)) },
                modifier = Modifier.weight(1f).testTag("detail_toggle_traffic")
            )
            MapDetailToggleTile(
                label = "Zones",
                icon = Icons.Filled.Radar,
                active = detailsConfig.showGeofences,
                accentColor = CrystalColors.EmeraldDeep,
                onClick = { onUpdateDetails(detailsConfig.copy(showGeofences = !detailsConfig.showGeofences)) },
                modifier = Modifier.weight(1f).testTag("detail_toggle_geofences")
            )
            MapDetailToggleTile(
                label = "Trail",
                icon = Icons.Filled.Route,
                active = detailsConfig.showRouteTrail,
                accentColor = CrystalColors.CobaltPrimary,
                onClick = { onUpdateDetails(detailsConfig.copy(showRouteTrail = !detailsConfig.showRouteTrail)) },
                modifier = Modifier.weight(1f).testTag("detail_toggle_trail")
            )
            MapDetailToggleTile(
                label = "Labels",
                icon = Icons.Filled.Label,
                active = detailsConfig.showSatelliteLabels,
                accentColor = CrystalColors.IndigoBright,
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
    val shape = RoundedCornerShape(12.dp)
    Column(
        modifier = modifier
            .clip(shape)
            .background(if (active) accentColor.copy(alpha = 0.14f) else Color(0xFFF3F6FC))
            .border(
                width = if (active) 1.5.dp else 1.dp,
                color = if (active) accentColor else CrystalColors.BorderLight,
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

/**
 * Painted miniature preview thumbnail for each of the 3 Google Maps layers.
 */
@Composable
private fun MapLayerMiniPreview(layer: MapLayerType, modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        when (layer) {
            MapLayerType.DEFAULT -> {
                // Crisp Google-style cream/porcelain city blocks + parks + blue water + amber highway
                drawRect(Color(0xFFF2EFE9))
                drawRect(Color(0xFFCDE8C6), topLeft = Offset(w * 0.06f, h * 0.08f), size = Size(w * 0.36f, h * 0.36f))
                drawRect(Color(0xFFAAD3DF), topLeft = Offset(w * 0.62f, h * 0.56f), size = Size(w * 0.38f, h * 0.44f))
                drawLine(Color.White, Offset(0f, h * 0.48f), Offset(w, h * 0.48f), strokeWidth = 6f)
                drawLine(Color.White, Offset(w * 0.46f, 0f), Offset(w * 0.46f, h), strokeWidth = 6f)
                drawLine(Color(0xFFFBBF24), Offset(0f, h * 0.78f), Offset(w, h * 0.20f), strokeWidth = 4.5f)
            }
            MapLayerType.SATELLITE -> {
                // Deep Earth aerial imagery with green canopy clusters, dark roofs & cyan highway
                drawRect(
                    Brush.linearGradient(listOf(Color(0xFF142B24), Color(0xFF1B3A2F), Color(0xFF0E202B)))
                )
                drawCircle(Color(0xFF234D36), radius = w * 0.25f, center = Offset(w * 0.22f, h * 0.30f))
                drawCircle(Color(0xFF1F4432), radius = w * 0.22f, center = Offset(w * 0.78f, h * 0.72f))
                drawRect(Color(0xFF475569).copy(alpha = 0.7f), topLeft = Offset(w * 0.42f, h * 0.20f), size = Size(w * 0.18f, h * 0.22f))
                drawRect(Color(0xFF64748B).copy(alpha = 0.65f), topLeft = Offset(w * 0.65f, h * 0.16f), size = Size(w * 0.16f, h * 0.18f))
                drawLine(Color(0xFFE2E8F0).copy(alpha = 0.7f), Offset(0f, h * 0.68f), Offset(w, h * 0.36f), strokeWidth = 3f)
            }
            MapLayerType.TERRAIN -> {
                // Topographic shaded relief + green foothills + elevation contour rings
                drawRect(
                    Brush.verticalGradient(listOf(Color(0xFFDCECC8), Color(0xFFEDF2DA), Color(0xFFD5E6BE)))
                )
                val contourColor = Color(0xFF7B9E62).copy(alpha = 0.65f)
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
                drawLine(Color(0xFF60A5FA), Offset(0f, h * 0.85f), Offset(w, h * 0.18f), strokeWidth = 3f)
            }
        }
    }
}

/**
 * High-craft procedural backdrop drawn underneath real tiles so every layer immediately
 * displays its unmistakable visual identity even while tiles download or when offline.
 */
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
            drawRect(Color(0xFFEFF3F8))
            var x = ox
            while (x < w) {
                drawLine(Color(0xFFDCE4EF), Offset(x, 0f), Offset(x, h), strokeWidth = 1.5f)
                x += gridStep
            }
            var y = oy
            while (y < h) {
                drawLine(Color(0xFFDCE4EF), Offset(0f, y), Offset(w, y), strokeWidth = 1.5f)
                y += gridStep
            }
        }
        MapLayerType.SATELLITE -> {
            drawRect(
                Brush.linearGradient(listOf(Color(0xFF0B1F1D), Color(0xFF132D2A), Color(0xFF0A1926)))
            )
            var x = ox
            while (x < w) {
                drawLine(Color(0xFF38BDF8).copy(alpha = 0.08f), Offset(x, 0f), Offset(x, h), strokeWidth = 1f)
                x += gridStep
            }
            var y = oy
            while (y < h) {
                drawLine(Color(0xFF38BDF8).copy(alpha = 0.08f), Offset(0f, y), Offset(w, y), strokeWidth = 1f)
                y += gridStep
            }
        }
        MapLayerType.TERRAIN -> {
            drawRect(
                Brush.verticalGradient(listOf(Color(0xFFDFECCF), Color(0xFFECF3DE), Color(0xFFD4E5BF)))
            )
            val contour = Color(0xFF6D9455).copy(alpha = 0.28f)
            for (i in 1..5) {
                drawCircle(
                    color = contour,
                    radius = i * 52f,
                    center = Offset(w * 0.28f, h * 0.35f),
                    style = Stroke(width = 1.6f)
                )
                drawCircle(
                    color = contour,
                    radius = i * 44f,
                    center = Offset(w * 0.78f, h * 0.72f),
                    style = Stroke(width = 1.6f)
                )
            }
        }
    }
}
