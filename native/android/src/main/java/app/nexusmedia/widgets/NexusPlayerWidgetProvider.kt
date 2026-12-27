package app.nexusmedia.widgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.view.View
import android.widget.RemoteViews
import app.nexusmedia.plugins.NexusMediaActionReceiver
import app.nexusmedia.plugins.NexusPlaybackPlugin

/**
 * Shared renderer for all 7 NEXUS MEDIA Home Screen Widget models:
 * 1. Compacto (NexusCompactWidgetProvider)
 * 2. Horizontal (NexusHorizontalWidgetProvider)
 * 3. Expandido (NexusExpandedWidgetProvider)
 * 4. Minimalista (NexusMinimalWidgetProvider)
 * 5. Dark Romance (NexusDarkRomanceWidgetProvider)
 * 6. Personalizável (NexusCustomWidgetProvider)
 * 7. Circular (NexusCircularWidgetProvider)
 */
abstract class BaseNexusWidgetProvider(
    private val layoutName: String,
    private val styleKey: String
) : AppWidgetProvider() {

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        val prefs = context.getSharedPreferences(NexusPlaybackPlugin.PREFS_WIDGET, Context.MODE_PRIVATE)
        val title = prefs.getString(NexusPlaybackPlugin.KEY_TITLE, "NEXUS MEDIA") ?: "NEXUS MEDIA"
        val artist = prefs.getString(NexusPlaybackPlugin.KEY_ARTIST, "Toque para abrir o player") ?: ""
        val album = prefs.getString(NexusPlaybackPlugin.KEY_ALBUM, "") ?: ""
        val isPlaying = prefs.getBoolean(NexusPlaybackPlugin.KEY_IS_PLAYING, false)
        val isFav = prefs.getBoolean(NexusPlaybackPlugin.KEY_IS_FAVORITE, false)
        val posSec = prefs.getFloat(NexusPlaybackPlugin.KEY_POSITION_SEC, 0f).toInt()
        val durSec = prefs.getFloat(NexusPlaybackPlugin.KEY_DURATION_SEC, 0f).toInt()
        val progress = if (durSec > 0) ((posSec.toFloat() / durSec.toFloat()) * 100f).toInt().coerceIn(0, 100) else 0

        val layoutId = context.resources.getIdentifier(layoutName, "layout", context.packageName)
        if (layoutId == 0) return

        val pkg = context.packageName
        val rootId = context.resources.getIdentifier("nexus_widget_root", "id", pkg)
        val titleId = context.resources.getIdentifier("nexus_widget_title", "id", pkg)
        val artistId = context.resources.getIdentifier("nexus_widget_artist", "id", pkg)
        val albumId = context.resources.getIdentifier("nexus_widget_album", "id", pkg)
        val coverId = context.resources.getIdentifier("nexus_widget_cover", "id", pkg)
        val backdropId = context.resources.getIdentifier("nexus_widget_backdrop", "id", pkg)
        val tintId = context.resources.getIdentifier("nexus_widget_tint", "id", pkg)
        val playId = context.resources.getIdentifier("nexus_widget_status", "id", pkg)
        val prevId = context.resources.getIdentifier("nexus_widget_prev", "id", pkg)
        val nextId = context.resources.getIdentifier("nexus_widget_next", "id", pkg)
        val favId = context.resources.getIdentifier("nexus_widget_fav", "id", pkg)
        val progId = context.resources.getIdentifier("nexus_widget_progress", "id", pkg)
        val timeId = context.resources.getIdentifier("nexus_widget_time", "id", pkg)

        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }

        val launchIntent = context.packageManager.getLaunchIntentForPackage(pkg)
        val openPending = launchIntent?.let { PendingIntent.getActivity(context, 0, it, flags) }

        fun actionPending(action: String, code: Int): PendingIntent {
            val i = Intent(context, NexusMediaActionReceiver::class.java).apply { this.action = action }
            return PendingIntent.getBroadcast(context, code, i, flags)
        }

        val coverBmp = NexusPlaybackPlugin.cachedCoverBitmap
        val blurredBgBmp = NexusPlaybackPlugin.cachedBlurredBgBitmap

        val icPlayId = context.resources.getIdentifier(
            if (styleKey == "custom") "ic_nexus_play" else "ic_nexus_play_dark",
            "drawable",
            pkg
        )
        val icPauseId = context.resources.getIdentifier(
            if (styleKey == "custom") "ic_nexus_pause" else "ic_nexus_pause_dark",
            "drawable",
            pkg
        )
        val icFavOnId = context.resources.getIdentifier("ic_nexus_heart_filled", "drawable", pkg)
        val icFavOffId = context.resources.getIdentifier("ic_nexus_heart_outline", "drawable", pkg)

        for (widgetId in appWidgetIds) {
            val views = RemoteViews(pkg, layoutId)
            if (titleId != 0) views.setTextViewText(titleId, title)
            if (artistId != 0) views.setTextViewText(artistId, if (artist.isNotBlank()) artist else "Pronto para tocar")
            if (albumId != 0) {
                if (album.isNotBlank()) {
                    views.setTextViewText(albumId, album)
                    views.setViewVisibility(albumId, View.VISIBLE)
                } else {
                    views.setViewVisibility(albumId, View.GONE)
                }
            }
            if (coverId != 0 && coverBmp != null) {
                views.setImageViewBitmap(coverId, coverBmp)
            }
            if (backdropId != 0) {
                if (blurredBgBmp != null) {
                    views.setImageViewBitmap(backdropId, blurredBgBmp)
                    views.setViewVisibility(backdropId, View.VISIBLE)
                } else {
                    views.setViewVisibility(backdropId, View.GONE)
                }
            }
            if (playId != 0) {
                val targetPlayIcon = if (isPlaying) icPauseId else icPlayId
                if (targetPlayIcon != 0) {
                    views.setImageViewResource(playId, targetPlayIcon)
                }
                views.setContentDescription(playId, if (isPlaying) "Pausar" else "Reproduzir")
                views.setOnClickPendingIntent(playId, actionPending(NexusPlaybackPlugin.ACTION_TOGGLE, widgetId * 10 + 1))
            }
            if (prevId != 0) {
                views.setContentDescription(prevId, "Música anterior")
                views.setOnClickPendingIntent(prevId, actionPending(NexusPlaybackPlugin.ACTION_PREV, widgetId * 10 + 2))
            }
            if (nextId != 0) {
                views.setContentDescription(nextId, "Próxima música")
                views.setOnClickPendingIntent(nextId, actionPending(NexusPlaybackPlugin.ACTION_NEXT, widgetId * 10 + 3))
            }
            if (favId != 0) {
                val targetFavIcon = if (isFav) icFavOnId else icFavOffId
                if (targetFavIcon != 0) {
                    views.setImageViewResource(favId, targetFavIcon)
                }
                views.setContentDescription(favId, if (isFav) "Remover dos favoritos" else "Favoritar")
                views.setOnClickPendingIntent(favId, actionPending(NexusPlaybackPlugin.ACTION_LIKE, widgetId * 10 + 4))
            }
            if (progId != 0) {
                views.setProgressBar(progId, 100, progress, false)
            }
            if (timeId != 0) {
                views.setTextViewText(timeId, "${formatSec(posSec)} / ${formatSec(durSec)}")
            }
            if (rootId != 0 && openPending != null) {
                views.setOnClickPendingIntent(rootId, openPending)
            }

            if (styleKey == "custom") {
                val bgHex = prefs.getString(NexusPlaybackPlugin.KEY_CUSTOM_BG, "#12101A") ?: "#12101A"
                val accentHex = prefs.getString(NexusPlaybackPlugin.KEY_CUSTOM_ACCENT, "#B00020") ?: "#B00020"
                val textHex = prefs.getString(NexusPlaybackPlugin.KEY_CUSTOM_TEXT, "#FFFFFF") ?: "#FFFFFF"
                val alphaPct = prefs.getInt(NexusPlaybackPlugin.KEY_CUSTOM_ALPHA, 92).coerceIn(30, 100)
                val showAlbum = prefs.getBoolean(NexusPlaybackPlugin.KEY_CUSTOM_SHOW_ALBUM, true)
                val showProgress = prefs.getBoolean(NexusPlaybackPlugin.KEY_CUSTOM_SHOW_PROGRESS, true)
                val showFav = prefs.getBoolean(NexusPlaybackPlugin.KEY_CUSTOM_SHOW_FAV, true)

                val bgColor = parseColorWithAlpha(bgHex, (alphaPct * 255) / 100, Color.parseColor("#EB12101A"))
                val accentColor = parseColorWithAlpha(accentHex, 255, Color.parseColor("#B00020"))
                val textColor = parseColorWithAlpha(textHex, 255, Color.WHITE)

                if (tintId != 0) {
                    views.setInt(tintId, "setBackgroundColor", bgColor)
                } else if (rootId != 0) {
                    views.setInt(rootId, "setBackgroundColor", bgColor)
                }
                if (titleId != 0) views.setTextColor(titleId, textColor)
                if (playId != 0) {
                    val luminance = (0.299 * Color.red(accentColor) + 0.587 * Color.green(accentColor) + 0.114 * Color.blue(accentColor)) / 255.0
                    val safeIconTint = if (luminance > 0.72) Color.parseColor("#14121D") else accentColor
                    views.setInt(playId, "setColorFilter", safeIconTint)
                }
                if (albumId != 0) views.setViewVisibility(albumId, if (showAlbum && album.isNotBlank()) View.VISIBLE else View.GONE)
                if (progId != 0) views.setViewVisibility(progId, if (showProgress) View.VISIBLE else View.GONE)
                if (favId != 0) views.setViewVisibility(favId, if (showFav) View.VISIBLE else View.GONE)
            }

            appWidgetManager.updateAppWidget(widgetId, views)
        }
    }

    private fun parseColorWithAlpha(hex: String, alpha: Int, fallback: Int): Int {
        return try {
            val base = Color.parseColor(hex.trim())
            Color.argb(alpha.coerceIn(0, 255), Color.red(base), Color.green(base), Color.blue(base))
        } catch (_: Exception) {
            fallback
        }
    }

    private fun formatSec(sec: Int): String {
        if (sec <= 0) return "0:00"
        val m = sec / 60
        val s = sec % 60
        return "%d:%02d".format(m, s)
    }
}

class NexusCompactWidgetProvider : BaseNexusWidgetProvider("widget_nexus_compact", "compact")
class NexusHorizontalWidgetProvider : BaseNexusWidgetProvider("widget_nexus_player", "horizontal")
class NexusExpandedWidgetProvider : BaseNexusWidgetProvider("widget_nexus_expanded", "expanded")
class NexusMinimalWidgetProvider : BaseNexusWidgetProvider("widget_nexus_minimal", "minimal")
class NexusDarkRomanceWidgetProvider : BaseNexusWidgetProvider("widget_nexus_dark_romance", "dark_romance")
class NexusCustomWidgetProvider : BaseNexusWidgetProvider("widget_nexus_custom", "custom")
class NexusCircularWidgetProvider : BaseNexusWidgetProvider("widget_nexus_circular", "circular")

// Backwards-compatible alias kept for older manifests
class NexusPlayerWidgetProvider : BaseNexusWidgetProvider("widget_nexus_player", "horizontal")
