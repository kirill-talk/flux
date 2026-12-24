package com.flux.app

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import com.flux.app.domain.ScheduleLogic
import com.flux.app.domain.ScheduleSnapshot
import com.flux.app.domain.SlotStatus

/**
 * Gapless 24h schedule strip with 1dp inset from card edges and bottom corners rounded
 * concentrically to the card's 15dp radius (same center, radius R - inset), with a small
 * inward safety offset so minor differences between AppWidget options width and the real
 * laid-out View width never push pixels outside the card curve.
 */
object WidgetStripBitmap {
    private const val W = 1200
    private const val H = 60
    private const val VIEW_HEIGHT_DP = 6f
    private const val INSET_DP = 1f
    private const val SAFETY_DP = 0.9f

    fun create(
        schedule: ScheduleSnapshot?,
        nowMinute: Int,
        emergency: Boolean,
        dimmed: Boolean,
        trackColor: Int,
        cardRadiusDp: Float = 15f,
        widgetWidthDp: Float = 320f,
        insetDp: Float = INSET_DP
    ): Bitmap {
        val bitmap = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val sx = (widgetWidthDp - 2f * insetDp).coerceAtLeast(80f) / W // dp per bitmap px horizontally
        val sy = VIEW_HEIGHT_DP / H // dp per bitmap px vertically
        val rDraw = (cardRadiusDp - insetDp).coerceAtLeast(4f)
        val rx = rDraw / sx
        val ry = rDraw / sy

        val cxLeft = (cardRadiusDp - insetDp + SAFETY_DP) / sx
        val cxRight = W - cxLeft
        val cyCenter = H - (cardRadiusDp - insetDp) / sy

        val clipPath = Path().apply {
            addRoundRect(RectF(cxLeft - rx, -1000f, cxRight + rx, cyCenter + ry), rx, ry, Path.Direction.CW)
        }
        canvas.save()
        canvas.clipPath(clipPath)

        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        val offColor = android.graphics.Color.parseColor("#DFC08E")
        val maybeColor = android.graphics.Color.parseColor("#CBB077")
        val onColor = android.graphics.Color.parseColor("#85B6D2")

        if (emergency) {
            paint.color = offColor
            paint.alpha = if (dimmed) 120 else 255
            canvas.drawRect(0f, 0f, W.toFloat(), H.toFloat(), paint)
        } else if (schedule != null && schedule.today.isNotEmpty()) {
            val slots = ScheduleLogic.merged(schedule.today)
            val pxPerMin = W / 1440f
            for (slot in slots) {
                paint.color = when (slot.status) {
                    SlotStatus.ON -> onColor
                    SlotStatus.OFF -> offColor
                    SlotStatus.MAYBE -> maybeColor
                }
                paint.alpha = if (dimmed) 110 else 255
                val left = (slot.startMin * pxPerMin).coerceIn(0f, W.toFloat())
                val right = (slot.endMin.coerceAtMost(1440) * pxPerMin).coerceIn(0f, W.toFloat())
                if (right - left > 0.5f) {
                    canvas.drawRect(left, 0f, right, H.toFloat(), paint)
                }
            }
        } else {
            paint.color = trackColor
            paint.alpha = 255
            canvas.drawRect(0f, 0f, W.toFloat(), H.toFloat(), paint)
        }

        if (!dimmed) {
            paint.color = android.graphics.Color.parseColor("#1B2633")
            paint.alpha = 255
            val x = (nowMinute.coerceIn(0, 1440) * (W / 1440f)).coerceIn(5f, W - 5f)
            canvas.drawRect(x - 3f, 0f, x + 3f, H.toFloat(), paint)
        }

        canvas.restore()
        return bitmap
    }
}
