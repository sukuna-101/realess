package app.nexusmedia.plugins

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Shader
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.support.v4.media.MediaMetadataCompat
import android.support.v4.media.session.MediaSessionCompat
import android.support.v4.media.session.PlaybackStateCompat
import android.util.Base64
import androidx.core.app.NotificationCompat
import androidx.media.app.NotificationCompat.MediaStyle
import app.nexusmedia.widgets.NexusCircularWidgetProvider
import app.nexusmedia.widgets.NexusCompactWidgetProvider
import app.nexusmedia.widgets.NexusCustomWidgetProvider
import app.nexusmedia.widgets.NexusExpandedWidgetProvider
import app.nexusmedia.widgets.NexusHorizontalWidgetProvider
import app.nexusmedia.widgets.NexusMinimalWidgetProvider
import app.nexusmedia.widgets.NexusDarkRomanceWidgetProvider
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * NEXUS MEDIA Master 2.0 Android Playback Plugin:
 * - Foreground Media Service with real MediaSessionCompat + MediaStyle notification
 * - Lock screen & notification controls (prev / play-pause / next / favorite / seek)
 * - Dynamic artwork loading (data URI, content URI, file URI, or http/https)
 * - Real-time sync with all 6 Home Screen Widget styles + customizable widget prefs
 * - Battery optimization exemption helper (Xiaomi Redmi / MIUI / HyperOS friendly)
 */
@CapacitorPlugin(name = "NexusPlayback")
class NexusPlaybackPlugin : Plugin() {

    companion object {
        const val PREFS_WIDGET = "nexus_player_widget_state"
        const val KEY_TITLE = "title"
        const val KEY_ARTIST = "artist"
        const val KEY_ALBUM = "album"
        const val KEY_COVER_URL = "coverUrl"
        const val KEY_IS_PLAYING = "isPlaying"
        const val KEY_IS_FAVORITE = "isFavorite"
        const val KEY_POSITION_SEC = "positionSec"
        const val KEY_DURATION_SEC = "durationSec"
        const val KEY_POSITION_ONLY = "positionOnly"
        const val KEY_HAS_COVER_EXTRA = "hasCoverExtra"

        // Custom widget personalization keys
        const val KEY_CUSTOM_BG = "customBgColor"
        const val KEY_CUSTOM_ACCENT = "customAccentColor"
        const val KEY_CUSTOM_TEXT = "customTextColor"
        const val KEY_CUSTOM_ALPHA = "customBgOpacity" // 30..100
        const val KEY_CUSTOM_SHOW_ALBUM = "customShowAlbum"
        const val KEY_CUSTOM_SHOW_PROGRESS = "customShowProgress"
        const val KEY_CUSTOM_SHOW_FAV = "customShowFav"

        // Media action broadcast constants
        const val ACTION_PREV = "app.nexusmedia.action.PREV"
        const val ACTION_TOGGLE = "app.nexusmedia.action.TOGGLE"
        const val ACTION_PLAY = "app.nexusmedia.action.PLAY"
        const val ACTION_PAUSE = "app.nexusmedia.action.PAUSE"
        const val ACTION_NEXT = "app.nexusmedia.action.NEXT"
        const val ACTION_LIKE = "app.nexusmedia.action.LIKE"
        const val ACTION_SEEK = "app.nexusmedia.action.SEEK"

        @Volatile
        private var instance: NexusPlaybackPlugin? = null

        @Volatile
        var cachedCoverUrl: String? = null

        @Volatile
        var cachedCoverBitmap: Bitmap? = null

        @Volatile
        var cachedBlurredBgBitmap: Bitmap? = null

        @Volatile
        var cachedAccentColor: Int = Color.parseColor("#8B5CF6")

        @Volatile
        private var lastWidgetRefreshAt: Long = 0L

        fun dispatchMediaAction(action: String, value: Double? = null) {
            val plugin = instance ?: return
            val payload = JSObject().put("action", action)
            if (value != null) payload.put("value", value)
            plugin.notifyListeners("mediaAction", payload, true)
        }

        fun refreshAllWidgets(ctx: Context) {
            lastWidgetRefreshAt = System.currentTimeMillis()
            val manager = AppWidgetManager.getInstance(ctx)
            val providers = listOf(
                NexusCompactWidgetProvider::class.java,
                NexusHorizontalWidgetProvider::class.java,
                NexusExpandedWidgetProvider::class.java,
                NexusMinimalWidgetProvider::class.java,
                NexusDarkRomanceWidgetProvider::class.java,
                NexusCustomWidgetProvider::class.java,
                NexusCircularWidgetProvider::class.java,
            )
            for (provider in providers) {
                try {
                    val ids = manager.getAppWidgetIds(ComponentName(ctx, provider))
                    if (ids.isNotEmpty()) {
                        val updateIntent = Intent(ctx, provider).apply {
                            action = AppWidgetManager.ACTION_APPWIDGET_UPDATE
                            putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
                        }
                        ctx.sendBroadcast(updateIntent)
                    }
                } catch (_: Exception) {
                    // Ignore missing provider during partial setup
                }
            }
        }
    }

    override fun load() {
        super.load()
        instance = this
    }

    override fun handleOnDestroy() {
        if (instance === this) instance = null
        super.handleOnDestroy()
    }

    @PluginMethod
    fun updatePlaybackState(call: PluginCall) {
        val positionOnly = call.getBoolean("positionOnly") ?: false
        val prefs = context.getSharedPreferences(PREFS_WIDGET, Context.MODE_PRIVATE)
        val title = call.getString("title") ?: prefs.getString(KEY_TITLE, "NEXUS MEDIA") ?: "NEXUS MEDIA"
        val artist = call.getString("artist") ?: prefs.getString(KEY_ARTIST, "") ?: ""
        val album = call.getString("album") ?: prefs.getString(KEY_ALBUM, "") ?: ""
        val hasCoverKey = call.data.has("coverUrl") && !call.data.isNull("coverUrl")
        val rawCoverUrl = if (hasCoverKey) call.getString("coverUrl") ?: "" else (prefs.getString(KEY_COVER_URL, "") ?: "")
        val isPlaying = call.getBoolean("isPlaying") ?: prefs.getBoolean(KEY_IS_PLAYING, false)
        val isFavorite = call.getBoolean("isFavorite") ?: prefs.getBoolean(KEY_IS_FAVORITE, false)
        val positionSec = call.getDouble("positionSec") ?: 0.0
        val durationSec = call.getDouble("durationSec") ?: 0.0

        val editor = prefs.edit()
            .putString(KEY_TITLE, title)
            .putString(KEY_ARTIST, artist)
            .putString(KEY_ALBUM, album)
            .putBoolean(KEY_IS_PLAYING, isPlaying)
            .putBoolean(KEY_IS_FAVORITE, isFavorite)
            .putFloat(KEY_POSITION_SEC, positionSec.toFloat())
            .putFloat(KEY_DURATION_SEC, durationSec.toFloat())
        if (hasCoverKey) {
            editor.putString(KEY_COVER_URL, rawCoverUrl)
        }
        editor.apply()

        val svcIntent = Intent(context, NexusPlaybackForegroundService::class.java).apply {
            putExtra(KEY_TITLE, title)
            putExtra(KEY_ARTIST, artist)
            putExtra(KEY_ALBUM, album)
            putExtra(KEY_HAS_COVER_EXTRA, hasCoverKey)
            if (hasCoverKey) {
                putExtra(KEY_COVER_URL, rawCoverUrl)
            }
            putExtra(KEY_IS_PLAYING, isPlaying)
            putExtra(KEY_IS_FAVORITE, isFavorite)
            putExtra(KEY_POSITION_SEC, positionSec)
            putExtra(KEY_DURATION_SEC, durationSec)
            putExtra(KEY_POSITION_ONLY, positionOnly)
        }
        try {
            if (isPlaying && !positionOnly && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(svcIntent)
            } else {
                context.startService(svcIntent)
            }
        } catch (_: Exception) {
            // Avoid crashing WebView if OEM blocks background service start
        }

        val now = System.currentTimeMillis()
        if (!positionOnly || now - lastWidgetRefreshAt >= 10_000L) {
            refreshAllWidgets(context)
        }
        call.resolve()
    }

    @PluginMethod
    fun setWidgetConfig(call: PluginCall) {
        val prefs = context.getSharedPreferences(PREFS_WIDGET, Context.MODE_PRIVATE)
        val editor = prefs.edit()
        call.getString("bgColor")?.let { editor.putString(KEY_CUSTOM_BG, it) }
        call.getString("accentColor")?.let { editor.putString(KEY_CUSTOM_ACCENT, it) }
        call.getString("textColor")?.let { editor.putString(KEY_CUSTOM_TEXT, it) }
        call.getInt("bgOpacity")?.let { editor.putInt(KEY_CUSTOM_ALPHA, it.coerceIn(30, 100)) }
        call.getBoolean("showAlbum")?.let { editor.putBoolean(KEY_CUSTOM_SHOW_ALBUM, it) }
        call.getBoolean("showProgress")?.let { editor.putBoolean(KEY_CUSTOM_SHOW_PROGRESS, it) }
        call.getBoolean("showFavorite")?.let { editor.putBoolean(KEY_CUSTOM_SHOW_FAV, it) }
        editor.apply()

        refreshAllWidgets(context)
        call.resolve(JSObject().put("saved", true))
    }

    @PluginMethod
    fun refreshWidgets(call: PluginCall) {
        refreshAllWidgets(context)
        call.resolve()
    }

    @PluginMethod
    fun isIgnoringBatteryOptimizations(call: PluginCall) {
        val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
        val ignoring = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && pm != null) {
            pm.isIgnoringBatteryOptimizations(context.packageName)
        } else {
            true
        }
        call.resolve(JSObject().put("ignoring", ignoring))
    }

    @PluginMethod
    fun requestBatteryOptimizationExemption(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            call.resolve(JSObject().put("requested", false).put("alreadyIgnoring", true))
            return
        }
        val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
        if (pm != null && pm.isIgnoringBatteryOptimizations(context.packageName)) {
            call.resolve(JSObject().put("requested", false).put("alreadyIgnoring", true))
            return
        }
        try {
            val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
                data = Uri.parse("package:${context.packageName}")
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            call.resolve(JSObject().put("requested", true).put("alreadyIgnoring", false))
        } catch (_: Exception) {
            call.resolve(JSObject().put("requested", false).put("alreadyIgnoring", false))
        }
    }
}

/**
 * Receives notification and Home Screen Widget button clicks and relays them back to the app.
 */
class NexusMediaActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            NexusPlaybackPlugin.ACTION_PREV -> NexusPlaybackPlugin.dispatchMediaAction("prev")
            NexusPlaybackPlugin.ACTION_NEXT -> NexusPlaybackPlugin.dispatchMediaAction("next")
            NexusPlaybackPlugin.ACTION_PLAY -> NexusPlaybackPlugin.dispatchMediaAction("play")
            NexusPlaybackPlugin.ACTION_PAUSE -> NexusPlaybackPlugin.dispatchMediaAction("pause")
            NexusPlaybackPlugin.ACTION_TOGGLE -> {
                val prefs = context.getSharedPreferences(NexusPlaybackPlugin.PREFS_WIDGET, Context.MODE_PRIVATE)
                val currentlyPlaying = prefs.getBoolean(NexusPlaybackPlugin.KEY_IS_PLAYING, false)
                prefs.edit().putBoolean(NexusPlaybackPlugin.KEY_IS_PLAYING, !currentlyPlaying).apply()
                NexusPlaybackPlugin.dispatchMediaAction("toggle")
                NexusPlaybackPlugin.refreshAllWidgets(context)
            }
            NexusPlaybackPlugin.ACTION_LIKE -> {
                val prefs = context.getSharedPreferences(NexusPlaybackPlugin.PREFS_WIDGET, Context.MODE_PRIVATE)
                val fav = prefs.getBoolean(NexusPlaybackPlugin.KEY_IS_FAVORITE, false)
                prefs.edit().putBoolean(NexusPlaybackPlugin.KEY_IS_FAVORITE, !fav).apply()
                NexusPlaybackPlugin.dispatchMediaAction("like")
                NexusPlaybackPlugin.refreshAllWidgets(context)
            }
        }
    }
}

class NexusPlaybackForegroundService : Service() {
    companion object {
        private const val CHANNEL_ID = "nexus_media_playback_channel"
        private const val NOTIFICATION_ID = 4102
    }

    private var mediaSession: MediaSessionCompat? = null
    private val artExecutor = Executors.newSingleThreadExecutor()
    private val mainHandler = Handler(Looper.getMainLooper())
    @Volatile private var lastTitle = "NEXUS MEDIA"
    @Volatile private var lastArtist = ""
    @Volatile private var lastAlbum = ""
    @Volatile private var lastIsPlaying = false
    @Volatile private var lastIsFavorite = false
    @Volatile private var lastPositionSec = 0.0
    @Volatile private var lastDurationSec = 0.0
    @Volatile private var lastArtwork: Bitmap? = null
    @Volatile private var isDestroyedService = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        ensureChannel()
        initMediaSession()
    }

    override fun onDestroy() {
        isDestroyedService = true
        mainHandler.removeCallbacksAndMessages(null)
        artExecutor.shutdownNow()
        try {
            mediaSession?.isActive = false
            mediaSession?.release()
        } catch (_: Exception) {
            // ignore
        }
        mediaSession = null
        super.onDestroy()
    }

    private fun initMediaSession() {
        try {
            val session = MediaSessionCompat(this, "NexusMediaSession").apply {
                setCallback(object : MediaSessionCompat.Callback() {
                    override fun onPlay() {
                        NexusPlaybackPlugin.dispatchMediaAction("play")
                    }

                    override fun onPause() {
                        NexusPlaybackPlugin.dispatchMediaAction("pause")
                    }

                    override fun onSkipToNext() {
                        NexusPlaybackPlugin.dispatchMediaAction("next")
                    }

                    override fun onSkipToPrevious() {
                        NexusPlaybackPlugin.dispatchMediaAction("prev")
                    }

                    override fun onSeekTo(pos: Long) {
                        NexusPlaybackPlugin.dispatchMediaAction("seek", pos / 1000.0)
                    }

                    override fun onStop() {
                        NexusPlaybackPlugin.dispatchMediaAction("pause")
                    }

                    override fun onCustomAction(action: String?, extras: android.os.Bundle?) {
                        if (action == NexusPlaybackPlugin.ACTION_LIKE) {
                            val prefs = getSharedPreferences(NexusPlaybackPlugin.PREFS_WIDGET, Context.MODE_PRIVATE)
                            val fav = !lastIsFavorite
                            lastIsFavorite = fav
                            prefs.edit().putBoolean(NexusPlaybackPlugin.KEY_IS_FAVORITE, fav).apply()
                            NexusPlaybackPlugin.dispatchMediaAction("like")
                            updatePlaybackStateOnly()
                            publishNotification()
                            NexusPlaybackPlugin.refreshAllWidgets(this@NexusPlaybackForegroundService)
                        }
                    }
                })
                isActive = true
            }
            mediaSession = session
        } catch (_: Exception) {
            mediaSession = null
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val positionOnly = intent?.getBooleanExtra(NexusPlaybackPlugin.KEY_POSITION_ONLY, false) ?: false
        val hasCoverExtra = intent?.getBooleanExtra(NexusPlaybackPlugin.KEY_HAS_COVER_EXTRA, false) ?: false
        lastTitle = intent?.getStringExtra(NexusPlaybackPlugin.KEY_TITLE) ?: lastTitle
        lastArtist = intent?.getStringExtra(NexusPlaybackPlugin.KEY_ARTIST) ?: lastArtist
        lastAlbum = intent?.getStringExtra(NexusPlaybackPlugin.KEY_ALBUM) ?: lastAlbum
        val coverUrl = intent?.getStringExtra(NexusPlaybackPlugin.KEY_COVER_URL).orEmpty()
        lastIsPlaying = intent?.getBooleanExtra(NexusPlaybackPlugin.KEY_IS_PLAYING, lastIsPlaying) ?: lastIsPlaying
        lastIsFavorite = intent?.getBooleanExtra(NexusPlaybackPlugin.KEY_IS_FAVORITE, lastIsFavorite) ?: lastIsFavorite
        lastPositionSec = intent?.getDoubleExtra(NexusPlaybackPlugin.KEY_POSITION_SEC, lastPositionSec) ?: lastPositionSec
        lastDurationSec = intent?.getDoubleExtra(NexusPlaybackPlugin.KEY_DURATION_SEC, lastDurationSec) ?: lastDurationSec

        if (positionOnly) {
            // Lightweight tick: only update MediaSessionCompat playback position/state (avoids notification churn & audio stutter)
            updatePlaybackStateOnly()
            return START_STICKY
        }

        updateMediaSessionMetadata()
        publishNotification()

        if (hasCoverExtra) {
            if (coverUrl.isNotBlank() && coverUrl != NexusPlaybackPlugin.cachedCoverUrl) {
                loadArtworkAsync(coverUrl)
            } else if (coverUrl.isBlank()) {
                lastArtwork = null
                NexusPlaybackPlugin.cachedCoverUrl = null
                NexusPlaybackPlugin.cachedCoverBitmap = null
                NexusPlaybackPlugin.cachedBlurredBgBitmap = null
                NexusPlaybackPlugin.cachedAccentColor = Color.parseColor("#8B5CF6")
            } else {
                lastArtwork = NexusPlaybackPlugin.cachedCoverBitmap
            }
        } else {
            lastArtwork = NexusPlaybackPlugin.cachedCoverBitmap
        }

        if (!lastIsPlaying) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_DETACH)
            } else {
                @Suppress("DEPRECATION")
                stopForeground(false)
            }
        }
        return START_STICKY
    }

    private fun updatePlaybackStateOnly() {
        val session = mediaSession ?: return
        try {
            session.setPlaybackState(buildPlaybackState())
        } catch (_: Exception) {
            // ignore
        }
    }

    private fun resolveDrawable(name: String, fallbackRes: Int): Int {
        val id = resources.getIdentifier(name, "drawable", packageName)
        return if (id != 0) id else fallbackRes
    }

    private fun buildPlaybackState(): PlaybackStateCompat {
        val state = if (lastIsPlaying) PlaybackStateCompat.STATE_PLAYING else PlaybackStateCompat.STATE_PAUSED
        val actions = PlaybackStateCompat.ACTION_PLAY or
            PlaybackStateCompat.ACTION_PAUSE or
            PlaybackStateCompat.ACTION_PLAY_PAUSE or
            PlaybackStateCompat.ACTION_SKIP_TO_NEXT or
            PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS or
            PlaybackStateCompat.ACTION_SEEK_TO or
            PlaybackStateCompat.ACTION_STOP
        val favIcon = resolveDrawable(
            if (lastIsFavorite) "ic_nexus_heart_filled" else "ic_nexus_heart_outline",
            if (lastIsFavorite) android.R.drawable.btn_star_big_on else android.R.drawable.btn_star_big_off
        )
        val likeAction = PlaybackStateCompat.CustomAction.Builder(
            NexusPlaybackPlugin.ACTION_LIKE,
            if (lastIsFavorite) "Descurtir" else "Curtir",
            favIcon
        ).build()
        return PlaybackStateCompat.Builder()
            .setActions(actions)
            .addCustomAction(likeAction)
            .setState(state, (lastPositionSec * 1000).toLong(), if (lastIsPlaying) 1.0f else 0.0f)
            .build()
    }

    private fun loadArtworkAsync(rawUrl: String) {
        artExecutor.execute {
            val bitmap = decodeArtworkSafely(rawUrl)
            if (bitmap != null && !isDestroyedService) {
                val accent = extractDominantColor(bitmap)
                val blurredBg = createBlurredCardBackground(bitmap, accent)
                NexusPlaybackPlugin.cachedCoverUrl = rawUrl
                NexusPlaybackPlugin.cachedCoverBitmap = bitmap
                NexusPlaybackPlugin.cachedAccentColor = accent
                NexusPlaybackPlugin.cachedBlurredBgBitmap = blurredBg
                lastArtwork = bitmap
                mainHandler.post {
                    if (!isDestroyedService) {
                        updateMediaSessionMetadata()
                        publishNotification()
                        NexusPlaybackPlugin.refreshAllWidgets(this)
                    }
                }
            }
        }
    }

    /**
     * Samples a tiny 12x12 grid from the artwork and prefers rich, mid-luminance hues
     * so Lock Screen notifications and widgets match the active track palette.
     */
    private fun extractDominantColor(source: Bitmap): Int {
        val fallback = Color.parseColor("#8B5CF6")
        return try {
            val tiny = Bitmap.createScaledBitmap(source, 12, 12, true)
            val hsv = FloatArray(3)
            var bestScore = -1f
            var bestColor = fallback
            for (y in 0 until tiny.height) {
                for (x in 0 until tiny.width) {
                    val px = tiny.getPixel(x, y)
                    Color.colorToHSV(px, hsv)
                    val sat = hsv[1]
                    val value = hsv[2]
                    if (value < 0.14f || value > 0.96f) continue
                    val score = sat * 1.6f + (1f - kotlin.math.abs(value - 0.55f))
                    if (score > bestScore) {
                        bestScore = score
                        bestColor = px
                    }
                }
            }
            if (tiny !== source) tiny.recycle()
            Color.rgb(Color.red(bestColor), Color.green(bestColor), Color.blue(bestColor))
        } catch (_: Throwable) {
            fallback
        }
    }

    /**
     * Generates a soft blurred ambient backdrop using bilinear downscale->upscale
     * with a dark accent-tinted scrim. Fast (<1ms), zero RenderScript deprecation,
     * and memory-safe for older Android/Redmi devices.
     */
    private fun createBlurredCardBackground(source: Bitmap, accentColor: Int): Bitmap? {
        return try {
            val mini = Bitmap.createScaledBitmap(source, 28, 16, true)
            val soft = Bitmap.createScaledBitmap(mini, 320, 180, true)
            if (mini !== source) mini.recycle()

            val out = Bitmap.createBitmap(soft.width, soft.height, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(out)
            canvas.drawBitmap(soft, 0f, 0f, Paint(Paint.FILTER_BITMAP_FLAG))
            soft.recycle()

            val tintTop = Color.argb(128, Color.red(accentColor) / 3, Color.green(accentColor) / 3, Color.blue(accentColor) / 3)
            val tintBottom = Color.argb(185, 8, 7, 13)
            val scrimPaint = Paint().apply {
                shader = LinearGradient(
                    0f, 0f, 0f, out.height.toFloat(),
                    tintTop, tintBottom,
                    Shader.TileMode.CLAMP
                )
            }
            canvas.drawRect(0f, 0f, out.width.toFloat(), out.height.toFloat(), scrimPaint)
            out
        } catch (_: Throwable) {
            null
        }
    }

    private fun readStreamCapped(stream: InputStream, maxBytes: Int): ByteArray? {
        val out = ByteArrayOutputStream()
        val buf = ByteArray(8192)
        var total = 0
        while (true) {
            val read = stream.read(buf)
            if (read <= 0) break
            total += read
            if (total > maxBytes) return null
            out.write(buf, 0, read)
        }
        return out.toByteArray()
    }

    private fun decodeSampledBitmap(bytes: ByteArray, maxSide: Int): Bitmap? {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
        var sample = 1
        while (bounds.outWidth / sample > maxSide * 2 || bounds.outHeight / sample > maxSide * 2) {
            sample *= 2
        }
        val opts = BitmapFactory.Options().apply {
            inSampleSize = sample
            inPreferredConfig = Bitmap.Config.RGB_565
        }
        val decoded = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts) ?: return null
        if (decoded.width <= maxSide && decoded.height <= maxSide) {
            return decoded
        }
        val ratio = minOf(maxSide.toFloat() / decoded.width, maxSide.toFloat() / decoded.height)
        val w = (decoded.width * ratio).toInt().coerceAtLeast(1)
        val h = (decoded.height * ratio).toInt().coerceAtLeast(1)
        return Bitmap.createScaledBitmap(decoded, w, h, true)
    }

    private fun decodeArtworkSafely(rawUrl: String): Bitmap? {
        val maxBytes = 4 * 1024 * 1024 // 4 MB cap protects low-RAM Redmi devices
        val maxSide = 512
        var httpConn: HttpURLConnection? = null
        return try {
            val bytes: ByteArray? = when {
                rawUrl.startsWith("data:image/") -> {
                    val comma = rawUrl.indexOf(',')
                    if (comma < 0) return null
                    val b64 = rawUrl.substring(comma + 1)
                    if (b64.length > maxBytes * 2) return null
                    Base64.decode(b64, Base64.DEFAULT)
                }
                rawUrl.startsWith("content://") || rawUrl.startsWith("file://") -> {
                    contentResolver.openInputStream(Uri.parse(rawUrl))?.use { readStreamCapped(it, maxBytes) }
                }
                rawUrl.startsWith("http://") || rawUrl.startsWith("https://") -> {
                    val conn = URL(rawUrl).openConnection() as HttpURLConnection
                    httpConn = conn
                    conn.connectTimeout = 4000
                    conn.readTimeout = 4000
                    conn.instanceFollowRedirects = true
                    conn.inputStream.use { readStreamCapped(it, maxBytes) }
                }
                else -> null
            }
            if (bytes == null || bytes.isEmpty()) null else decodeSampledBitmap(bytes, maxSide)
        } catch (_: Throwable) {
            null
        } finally {
            try {
                httpConn?.disconnect()
            } catch (_: Exception) {
                // ignore
            }
        }
    }

    private fun updateMediaSessionMetadata() {
        val session = mediaSession ?: return
        try {
            val metaBuilder = MediaMetadataCompat.Builder()
                .putString(MediaMetadataCompat.METADATA_KEY_TITLE, lastTitle)
                .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, lastArtist)
                .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, lastAlbum)
            if (lastDurationSec > 0) {
                metaBuilder.putLong(MediaMetadataCompat.METADATA_KEY_DURATION, (lastDurationSec * 1000).toLong())
            }
            lastArtwork?.let {
                metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, it)
                metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_ART, it)
                metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_DISPLAY_ICON, it)
            }
            session.setMetadata(metaBuilder.build())
            session.setPlaybackState(buildPlaybackState())
        } catch (_: Exception) {
            // ignore
        }
    }

    private fun publishNotification() {
        val notification = buildNotification()
        try {
            if (lastIsPlaying) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    startForeground(
                        NOTIFICATION_ID,
                        notification,
                        android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
                    )
                } else {
                    startForeground(NOTIFICATION_ID, notification)
                }
            } else {
                val nm = getSystemService(NotificationManager::class.java)
                nm?.notify(NOTIFICATION_ID, notification)
            }
        } catch (_: Exception) {
            try {
                val nm = getSystemService(NotificationManager::class.java)
                nm?.notify(NOTIFICATION_ID, notification)
            } catch (_: Exception) {
                // ignore
            }
        }
    }

    private fun actionPendingIntent(action: String, requestCode: Int): PendingIntent {
        val intent = Intent(this, NexusMediaActionReceiver::class.java).apply {
            this.action = action
        }
        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }
        return PendingIntent.getBroadcast(this, requestCode, intent, flags)
    }

    private fun ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Reprodução de Mídia",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Player na tela de bloqueio e controles de reprodução do NEXUS MEDIA."
                setShowBadge(false)
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            }
            val nm = getSystemService(NotificationManager::class.java)
            nm?.createNotificationChannel(channel)
        }
    }

    private fun buildNotification(): Notification {
        val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
        val pendingFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }
        val contentIntent = launchIntent?.let {
            PendingIntent.getActivity(this, 0, it, pendingFlags)
        }

        val smallIcon = resolveDrawable(
            if (lastIsPlaying) "ic_nexus_play" else "ic_nexus_pause",
            if (lastIsPlaying) android.R.drawable.ic_media_play else android.R.drawable.ic_media_pause
        )
        val prevIcon = resolveDrawable("ic_nexus_prev", android.R.drawable.ic_media_previous)
        val toggleIcon = resolveDrawable(
            if (lastIsPlaying) "ic_nexus_pause" else "ic_nexus_play",
            if (lastIsPlaying) android.R.drawable.ic_media_pause else android.R.drawable.ic_media_play
        )
        val nextIcon = resolveDrawable("ic_nexus_next", android.R.drawable.ic_media_next)
        val favIcon = resolveDrawable(
            if (lastIsFavorite) "ic_nexus_heart_filled" else "ic_nexus_heart_outline",
            if (lastIsFavorite) android.R.drawable.btn_star_big_on else android.R.drawable.btn_star_big_off
        )

        val builder = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(smallIcon)
            .setContentTitle(lastTitle)
            .setContentText(
                when {
                    lastArtist.isNotBlank() && lastAlbum.isNotBlank() -> "$lastArtist · $lastAlbum"
                    lastArtist.isNotBlank() -> lastArtist
                    lastIsPlaying -> "Reproduzindo"
                    else -> "Pausado"
                }
            )
            .setSubText("NEXUS MEDIA")
            .setColor(NexusPlaybackPlugin.cachedAccentColor)
            .setColorized(true)
            .setContentIntent(contentIntent)
            .setOngoing(lastIsPlaying)
            .setOnlyAlertOnce(true)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .addAction(
                prevIcon,
                "Anterior",
                actionPendingIntent(NexusPlaybackPlugin.ACTION_PREV, 101)
            )
            .addAction(
                toggleIcon,
                if (lastIsPlaying) "Pausar" else "Reproduzir",
                actionPendingIntent(NexusPlaybackPlugin.ACTION_TOGGLE, 102)
            )
            .addAction(
                nextIcon,
                "Próxima",
                actionPendingIntent(NexusPlaybackPlugin.ACTION_NEXT, 103)
            )
            .addAction(
                favIcon,
                if (lastIsFavorite) "Descurtir" else "Curtir",
                actionPendingIntent(NexusPlaybackPlugin.ACTION_LIKE, 104)
            )

        lastArtwork?.let { builder.setLargeIcon(it) }

        val style = MediaStyle().setShowActionsInCompactView(0, 1, 2)
        mediaSession?.sessionToken?.let { style.setMediaSession(it) }
        builder.setStyle(style)

        return builder.build()
    }
}
