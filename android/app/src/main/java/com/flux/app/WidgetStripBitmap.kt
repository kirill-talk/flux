package com.flux.app

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import com.flux.app.domain.ScheduleLogic
import com.flux.app.domain.ScheduleSnapshot
import com.flux.app.domain.SlotStatus
import kotlin.math.ceil

/**
 * Segmented 24h schedule strip matching the reference widget design 1:1:
 * pastel capsule segments on a transparent canvas (sky card color shows through gaps),
 * steady rhythm of capsules up to ~170 min each, and a thin dark now-marker protruding
 * above and below the bar. Inset inside margins so nothing touches card corners.
 */
object WidgetStripBitmap {
    private const val W = 1216
    private const val H = 32
    private const val SEG_TOP = 6f
    private const val SEG_BOTTOM = 26f
    private const val GAP_PX = 18f
    private const val MAX_SEG_MIN = 170

    private data class Piece(val startMin: Float, val endMin: Float, val status: SlotStatus)

    private fun buildPieces(schedule: ScheduleSnapshot): List<Piece> {
        val out = mutableListOf<Piece>()
        for (slot in ScheduleLogic.merged(schedule.today)) {
            val dur = slot.endMin - slot.startMin
            if (dur <= 0) continue
            val parts = maxOf(1, ceil(dur / MAX_SEG_MIN.toDouble()).toInt())
            for (i in 0 until parts) {
                val s = slot.startMin + dur * i / parts
                val e = if (i == parts - 1) slot.endMin else slot.startMin + dur * (i + 1) / parts
                out.add(Piece(s.toFloat(), e.toFloat(), slot.status))
            }
        }
        return out
    }

    fun create(
        schedule: ScheduleSnapshot?,
        nowMinute: Int,
        emergency: Boolean,
        dimmed: Boolean,
        trackColor: Int
    ): Bitmap {
        val bitmap = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        val radius = (SEG_BOTTOM - SEG_TOP) / 2f

        val offColor = android.graphics.Color.parseColor("#DDBE8B")
        val maybeColor = android.graphics.Color.parseColor("#CFB27B")
        val onColor = android.graphics.Color.parseColor("#80B4D1")

        if (emergency) {
            paint.color = offColor
            paint.alpha = if (dimmed) 120 else 255
            canvas.drawRoundRect(RectF(0f, SEG_TOP, W.toFloat(), SEG_BOTTOM), radius, radius, paint)
        } else if (schedule != null && schedule.today.isNotEmpty()) {
            val pieces = buildPieces(schedule)
            val pxPerMin = W / 1440f
            for ((idx, piece) in pieces.withIndex()) {
                paint.color = when (piece.status) {
                    SlotStatus.ON -> onColor
                    SlotStatus.OFF -> offColor
                    SlotStatus.MAYBE -> maybeColor
                }
                paint.alpha = if (dimmed) 110 else 255
                val left = (piece.startMin * pxPerMin).coerceIn(0f, W.toFloat())
                val rawRight = (piece.endMin * pxPerMin).coerceIn(0f, W.toFloat())
                val drawRight = if (idx == pieces.lastIndex) W.toFloat() else (rawRight - GAP_PX).coerceAtLeast(left + 8f)
                if (drawRight - left > 3f) {
                    canvas.drawRoundRect(RectF(left, SEG_TOP, drawRight, SEG_BOTTOM), radius, radius, paint)
                }
            }
        } else {
            paint.color = trackColor
            paint.alpha = 255
            canvas.drawRoundRect(RectF(0f, SEG_TOP, W.toFloat(), SEG_BOTTOM), radius, radius, paint)
        }

        if (!dimmed) {
            paint.color = android.graphics.Color.parseColor("#1B2633")
            paint.alpha = 255
            val x = (nowMinute.coerceIn(0, 1440) * (W / 1440f)).coerceIn(5f, W - 5f)
            canvas.drawRoundRect(RectF(x - 3.5f, 0.5f, x + 3.5f, H - 0.5f), 3f, 3f, paint)
        }

        return bitmap
    }
}
