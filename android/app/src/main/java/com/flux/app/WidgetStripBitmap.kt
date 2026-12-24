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
 * Full-bleed 24h schedule strip inset by insetPx (1px) from card edges with no gaps between slots.
 * Bottom corners are clipped to be concentric with the card's bottom rounded corners (radius 15dp)
 * so the 1px gap stays even around the curve. View height is 8dp: bar occupies bottom 6dp,
 * now-marker protrudes 2dp above the bar down to the strip's bottom edge.
 */
object WidgetStripBitmap {
    private const val W = 1200
    private const val H = 80
    private const val SEG_TOP = 20f
    private const val SEG_BOTTOM = H.toFloat()
    private const val VIEW_HEIGHT_DP = 8f

    fun create(
        schedule: ScheduleSnapshot?,
        nowMinute: Int,
        emergency: Boolean,
        dimmed: Boolean,
        trackColor: Int,
        cardRadiusDp: Float = 15f,
        widgetWidthDp: Float = 330f,
        insetDp: Float = 0.33f
    ): Bitmap {
        val bitmap = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val sx = widgetWidthDp.coerceAtLeast(120f) / W // dp per bitmap px horizontally inside View width
        val sy = VIEW_HEIGHT_DP / H // dp per bitmap px vertically
        val rDp = cardRadiusDp.coerceAtMost(widgetWidthDp / 4f)
        val rxBmp = rDp / sx
        val ryBmp = rDp / sy
        val cxLeft = (rDp - insetDp) / sx
        val cxRight = W - (rDp - insetDp) / sx
        val bottomY = H + insetDp / sy

        val clipPath = Path().apply {
            addRoundRect(RectF(cxLeft - rxBmp, -1000f, cxRight + rxBmp, bottomY), rxBmp, ryBmp, Path.Direction.CW)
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
            canvas.drawRect(0f, SEG_TOP, W.toFloat(), SEG_BOTTOM, paint)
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
                if (right - left > 1f) {
                    canvas.drawRect(left, SEG_TOP, right, SEG_BOTTOM, paint)
                }
            }
        } else {
            paint.color = trackColor
            paint.alpha = 255
            canvas.drawRect(0f, SEG_TOP, W.toFloat(), SEG_BOTTOM, paint)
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
