package app.nexusmedia.plugins

import android.app.Service
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.text.TextUtils
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * NEXUS MEDIA Master 2.0 Android Overlay Plugin:
 * - Floating synchronized lyrics pill over other apps (SYSTEM_ALERT_WINDOW)
 * - Floating interactive mini-player pop-up over other apps:
 *   cover, title, artist, prev / play-pause / next, drag, minimize bubble, close, tap-to-open-app.
 */
@CapacitorPlugin(name = "NexusOverlay")
class NexusOverlayPlugin : Plugin() {

    @PluginMethod
    fun canDrawOverlays(call: PluginCall) {
        val granted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            Settings.canDrawOverlays(context)
        } else {
            true
        }
        call.resolve(JSObject().put("granted", granted))
    }

    @PluginMethod
    fun requestOverlayPermission(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(context)) {
            call.resolve(JSObject().put("requested", false).put("granted", true))
            return
        }
        try {
            val intent = Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:${context.packageName}")
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            call.resolve(JSObject().put("requested", true).put("granted", false))
        } catch (_: Exception) {
            call.resolve(JSObject().put("requested", false).put("granted", false))
        }
    }

    @PluginMethod
    fun showFloatingLyrics(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(context)) {
            call.resolve(JSObject().put("shown", false))
            return
        }
        val text = call.getString("text") ?: ""
        val intent = Intent(context, NexusFloatingLyricsService::class.java).apply {
            putExtra("text", text)
        }
        context.startService(intent)
        call.resolve(JSObject().put("shown", true))
    }

    @PluginMethod
    fun updateFloatingLyrics(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(context)) {
            call.resolve()
            return
        }
        val text = call.getString("text") ?: ""
        val intent = Intent(context, NexusFloatingLyricsService::class.java).apply {
            putExtra("text", text)
        }
        context.startService(intent)
        call.resolve()
    }

    @PluginMethod
    fun hideFloatingLyrics(call: PluginCall) {
        context.stopService(Intent(context, NexusFloatingLyricsService::class.java))
        call.resolve()
    }

    @PluginMethod
    fun showFloatingPlayer(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(context)) {
            call.resolve(JSObject().put("shown", false))
            return
        }
        val intent = Intent(context, NexusFloatingPlayerService::class.java).apply {
            putExtra(NexusPlaybackPlugin.KEY_TITLE, call.getString("title") ?: "NEXUS MEDIA")
            putExtra(NexusPlaybackPlugin.KEY_ARTIST, call.getString("artist") ?: "")
            putExtra(NexusPlaybackPlugin.KEY_IS_PLAYING, call.getBoolean("isPlaying") ?: false)
        }
        context.startService(intent)
        call.resolve(JSObject().put("shown", true))
    }

    @PluginMethod
    fun hideFloatingPlayer(call: PluginCall) {
        context.stopService(Intent(context, NexusFloatingPlayerService::class.java))
        call.resolve()
    }
}

class NexusFloatingLyricsService : Service() {
    private var windowManager: WindowManager? = null
    private var lyricsView: TextView? = null
    private var params: WindowManager.LayoutParams? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(Context.WINDOW_SERVICE) as? WindowManager
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val text = intent?.getStringExtra("text").orEmpty()
        if (text.isBlank()) {
            stopSelf()
            return START_NOT_STICKY
        }
        ensureOverlayView()
        lyricsView?.text = text
        return START_NOT_STICKY
    }

    private fun ensureOverlayView() {
        if (lyricsView != null || windowManager == null) return
        val overlayType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val lp = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            y = 140
        }

        val tv = TextView(this).apply {
            setTextColor(Color.WHITE)
            textSize = 14f
            setPadding(36, 20, 36, 20)
            maxLines = 2
            background = GradientDrawable().apply {
                setColor(Color.argb(225, 14, 12, 20))
                cornerRadius = 40f
                setStroke(2, Color.argb(140, 255, 46, 76))
            }
        }

        var initialX = 0
        var initialY = 0
        var touchX = 0f
        var touchY = 0f
        tv.setOnTouchListener { _, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    initialX = lp.x
                    initialY = lp.y
                    touchX = event.rawX
                    touchY = event.rawY
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    lp.x = initialX + (event.rawX - touchX).toInt()
                    lp.y = initialY + (event.rawY - touchY).toInt()
                    windowManager?.updateViewLayout(tv, lp)
                    true
                }
                else -> false
            }
        }

        params = lp
        lyricsView = tv
        try {
            windowManager?.addView(tv, lp)
        } catch (_: Exception) {
            lyricsView = null
        }
    }

    override fun onDestroy() {
        lyricsView?.let {
            try {
                windowManager?.removeView(it)
            } catch (_: Exception) {
                // ignore
            }
        }
        lyricsView = null
        super.onDestroy()
    }
}

/**
 * Interactive floating mini-player pop-up over other apps (drag, minimize bubble, close, prev/play-pause/next).
 */
class NexusFloatingPlayerService : Service() {
    private var windowManager: WindowManager? = null
    private var rootView: LinearLayout? = null
    private var titleView: TextView? = null
    private var artistView: TextView? = null
    private var coverView: ImageView? = null
    private var playBtnView: TextView? = null
    private var controlsContainer: LinearLayout? = null
    private var infoContainer: LinearLayout? = null
    private var params: WindowManager.LayoutParams? = null
    private var minimized = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(Context.WINDOW_SERVICE) as? WindowManager
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        ensurePlayerView()
        val prefs = getSharedPreferences(NexusPlaybackPlugin.PREFS_WIDGET, Context.MODE_PRIVATE)
        val title = intent?.getStringExtra(NexusPlaybackPlugin.KEY_TITLE)
            ?: prefs.getString(NexusPlaybackPlugin.KEY_TITLE, "NEXUS MEDIA") ?: "NEXUS MEDIA"
        val artist = intent?.getStringExtra(NexusPlaybackPlugin.KEY_ARTIST)
            ?: prefs.getString(NexusPlaybackPlugin.KEY_ARTIST, "") ?: ""
        val isPlaying = intent?.getBooleanExtra(NexusPlaybackPlugin.KEY_IS_PLAYING, false)
            ?: prefs.getBoolean(NexusPlaybackPlugin.KEY_IS_PLAYING, false)

        titleView?.text = title
        artistView?.text = if (artist.isNotBlank()) artist else "NEXUS MEDIA"
        playBtnView?.text = if (isPlaying) "⏸" else "▶"
        NexusPlaybackPlugin.cachedCoverBitmap?.let { coverView?.setImageBitmap(it) }
        return START_NOT_STICKY
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun ensurePlayerView() {
        if (rootView != null || windowManager == null) return
        val overlayType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val lp = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = dp(16)
            y = dp(110)
        }

        val container = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(10), dp(8), dp(10), dp(8))
            background = GradientDrawable().apply {
                setColor(Color.argb(232, 12, 10, 18))
                cornerRadius = dp(20).toFloat()
                setStroke(dp(1), Color.argb(170, 176, 0, 32))
            }
            elevation = dp(8).toFloat()
        }

        val cover = ImageView(this).apply {
            layoutParams = LinearLayout.LayoutParams(dp(40), dp(40)).apply {
                marginEnd = dp(10)
            }
            scaleType = ImageView.ScaleType.CENTER_CROP
            setBackgroundColor(Color.rgb(32, 18, 38))
            setOnClickListener {
                if (minimized) {
                    toggleMinimize()
                } else {
                    val launch = packageManager.getLaunchIntentForPackage(packageName)
                    launch?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    launch?.let { startActivity(it) }
                }
            }
        }
        NexusPlaybackPlugin.cachedCoverBitmap?.let { cover.setImageBitmap(it) }

        val info = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(dp(120), LinearLayout.LayoutParams.WRAP_CONTENT)
            setOnClickListener {
                val launch = packageManager.getLaunchIntentForPackage(packageName)
                launch?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                launch?.let { startActivity(it) }
            }
        }
        val title = TextView(this).apply {
            setTextColor(Color.WHITE)
            textSize = 12f
            typeface = Typeface.DEFAULT_BOLD
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
            text = "NEXUS MEDIA"
        }
        val artist = TextView(this).apply {
            setTextColor(Color.rgb(185, 178, 196))
            textSize = 10f
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
            text = ""
        }
        info.addView(title)
        info.addView(artist)

        val controls = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                marginStart = dp(6)
            }
        }

        fun makeBtn(label: String, accent: Boolean = false, onClick: () -> Unit): TextView {
            return TextView(this).apply {
                text = label
                textSize = 13f
                gravity = Gravity.CENTER
                setTextColor(Color.WHITE)
                layoutParams = LinearLayout.LayoutParams(dp(30), dp(30)).apply {
                    marginStart = dp(2)
                }
                if (accent) {
                    background = GradientDrawable().apply {
                        setColor(Color.rgb(176, 0, 32))
                        cornerRadius = dp(15).toFloat()
                    }
                }
                setOnClickListener { onClick() }
            }
        }

        val prevBtn = makeBtn("⏮") {
            sendBroadcast(Intent(this, NexusMediaActionReceiver::class.java).apply { action = NexusPlaybackPlugin.ACTION_PREV })
        }
        val playBtn = makeBtn("▶", true) {
            sendBroadcast(Intent(this, NexusMediaActionReceiver::class.java).apply { action = NexusPlaybackPlugin.ACTION_TOGGLE })
        }
        val nextBtn = makeBtn("⏭") {
            sendBroadcast(Intent(this, NexusMediaActionReceiver::class.java).apply { action = NexusPlaybackPlugin.ACTION_NEXT })
        }
        val minBtn = makeBtn("–") { toggleMinimize() }
        val closeBtn = makeBtn("✕") { stopSelf() }

        controls.addView(prevBtn)
        controls.addView(playBtn)
        controls.addView(nextBtn)
        controls.addView(minBtn)
        controls.addView(closeBtn)

        container.addView(cover)
        container.addView(info)
        container.addView(controls)

        var initialX = 0
        var initialY = 0
        var touchX = 0f
        var touchY = 0f
        container.setOnTouchListener { _, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    initialX = lp.x
                    initialY = lp.y
                    touchX = event.rawX
                    touchY = event.rawY
                    false
                }
                MotionEvent.ACTION_MOVE -> {
                    lp.x = initialX + (event.rawX - touchX).toInt()
                    lp.y = initialY + (event.rawY - touchY).toInt()
                    try {
                        windowManager?.updateViewLayout(container, lp)
                    } catch (_: Exception) {
                        // ignore
                    }
                    true
                }
                else -> false
            }
        }

        params = lp
        rootView = container
        titleView = title
        artistView = artist
        coverView = cover
        playBtnView = playBtn
        infoContainer = info
        controlsContainer = controls

        try {
            windowManager?.addView(container, lp)
        } catch (_: Exception) {
            rootView = null
        }
    }

    private fun toggleMinimize() {
        minimized = !minimized
        infoContainer?.visibility = if (minimized) View.GONE else View.VISIBLE
        controlsContainer?.visibility = if (minimized) View.GONE else View.VISIBLE
    }

    override fun onDestroy() {
        rootView?.let {
            try {
                windowManager?.removeView(it)
            } catch (_: Exception) {
                // ignore
            }
        }
        rootView = null
        super.onDestroy()
    }
}
