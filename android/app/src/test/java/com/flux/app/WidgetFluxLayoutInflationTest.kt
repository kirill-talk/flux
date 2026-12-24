package com.flux.app

import android.content.Context
import android.graphics.Bitmap
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.RemoteViews
import android.widget.TextView
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class WidgetFluxLayoutInflationTest {

    private fun applyWidget(layoutRes: Int): android.view.View {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val parent = FrameLayout(context)
        val views = RemoteViews(context.packageName, layoutRes).apply {
            setTextViewText(R.id.widget_flux_soc, "63%")
            setTextViewText(R.id.widget_flux_eta, "~9г 11хв")
            setTextViewText(R.id.widget_flux_status, "Немає з 10:10")
            setTextViewText(R.id.widget_flux_time, "16:02")
            setTextViewText(R.id.widget_flux_end, "Увімк. ~16:30")
            setProgressBar(R.id.widget_flux_progress, 100, 63, false)
            setImageViewBitmap(R.id.widget_flux_strip, Bitmap.createBitmap(720, 18, Bitmap.Config.ARGB_8888))
        }
        return views.apply(context, parent)
    }

    @Test
    fun compactFluxWidgetInflates() {
        val root = applyWidget(R.layout.widget_flux_v1)
        assertNotNull(root.findViewById<TextView>(R.id.widget_flux_soc))
        assertNotNull(root.findViewById<TextView>(R.id.widget_flux_eta))
        assertNotNull(root.findViewById<ImageView>(R.id.widget_flux_strip))
    }

    @Test
    fun bigFluxWidgetInflates() {
        val root = applyWidget(R.layout.widget_flux_big_v1)
        assertNotNull(root.findViewById<TextView>(R.id.widget_flux_extra))
    }

    @Test
    fun providerConstantsMatchManifestAction() {
        assertTrue(BatteryWidgetProvider.ACTION_REFRESH.endsWith("ACTION_REFRESH"))
    }
}
