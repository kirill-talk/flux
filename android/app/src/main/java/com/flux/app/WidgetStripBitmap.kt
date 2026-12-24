package com.flux.app

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.RectF
import android.graphics.Shader
import com.flux.app.domain.ScheduleSnapshot
import com.flux.app.domain.SlotStatus

/** Draws the full-bleed 24h schedule strip with rounded bottom corners and a now-marker. */
object WidgetStripBitmap {
    private const val W = 1080
    private const val H = 36

    fun create(
        schedule: ScheduleSnapshot?,
        nowMinute: Int,
        emergency: Boolean,
        dimmed: Boolean,
        trackColor: Int
    ): Bitmap {
        val bitmap = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = trackColor }
        canvas.drawRect(0f, 0f, W.toFloat(), H.toFloat(), paint)

        val offColor = android.graphics.Color.parseColor("#E2C285")
        val maybeColor = android.graphics.Color.parseColor("#C9AE6E")
        val onColor = android.graphics.Color.parseColor("#7BB8D4")

        if (emergency) {
            paint.shader = LinearGradient(0f, 0f, W.toFloat(), 0f, intArrayOf(offColor, maybeColor, offColor), null, Shader.TileMode.CLAMP)
            canvas.drawRect(0f, 0f, W.toFloat(), H.toFloat(), paint)
            paint.shader = null
        } else if (schedule != null) {
            val pxPerMin = W / 1440f
            for (slot in schedule.today) {
                paint.color = when (slot.status) {
                    SlotStatus.ON -> onColor
                    SlotStatus.OFF -> offColor
                    SlotStatus.MAYBE -> maybeColor
                }
                val isCurrent = nowMinute in slot.startMin until slot.endMin
                paint.alpha = when { dimmed -> 76; isCurrent -> 255; else -> 217 }
                val left = slot.startMin * pxPerMin
                val right = slot.endMin.coerceAtMost(1440) * pxPerMin
                if (right > left) canvas.drawRect(left, 0f, right, H.toFloat(), paint)
            }
            paint.alpha = 255
            paint.color = trackColor
            for (slot in schedule.today) {
                val edge = slot.endMin * pxPerMin
                if (edge > 1.5f && edge < W - 1.5f) canvas.drawRect(edge - 1.5f, 0f, edge + 1.5f, H.toFloat(), paint)
            }
            if (!dimmed) {
                paint.color = android.graphics.Color.parseColor("#F8FAFC")
                paint.strokeWidth = 4f
                val x = nowMinute * pxPerMin
                canvas.drawLine(x, 0f, x, H.toFloat(), paint)
            }
        }
        eraseCorners(canvas)
        return bitmap
    }

    private fun eraseCorners(canvas: Canvas) {
        val rx = 62f
        val ry = 90f
        val clear = Paint(Paint.ANTI_ALIAS_FLAG).apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.CLEAR) }
        val corners = listOf(
            RectF(0f, 0f, rx, H.toFloat()) to RectF(0f, H - 2 * ry, 2 * rx, H.toFloat()),
            RectF(W - rx, 0f, W.toFloat(), H.toFloat()) to RectF(W - 2 * rx, H - 2 * ry, W.toFloat(), H.toFloat())
        )
        for ((rect, oval) in corners) {
            canvas.save()
            canvas.clipRect(rect)
            val path = Path().apply {
                fillType = Path.FillType.EVEN_ODD
                addRect(rect, Path.Direction.CW)
                addOval(oval, Path.Direction.CW)
            }
            canvas.drawPath(path, clear)
            canvas.restore()
        }
    }
}
