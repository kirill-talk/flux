package com.flux.app

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity
import com.flux.app.twa.TwaLauncher

/**
 * Single Flux app entry: launches the PWA from https://flux.kidev.uk as a Trusted Web Activity.
 * Web UI updates are picked up remotely whenever the server deploys a new web build.
 */
class MainActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_LAUNCH_PATH = "extra_launch_path"
        const val BASE_URL = "https://flux.kidev.uk"
    }

    private var lastLaunchedUri: String? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main_twa)
        launchTarget(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        launchTarget(intent)
    }

    private fun launchTarget(intent: Intent?) {
        val target = resolveUrl(intent)
        if (target.toString() == lastLaunchedUri && intent?.getBooleanExtra("flux_already_launched", false) == true) return
        lastLaunchedUri = target.toString()
        intent?.putExtra("flux_already_launched", true)
        TwaLauncher.launch(this, target)
    }

    private fun resolveUrl(intent: Intent?): Uri {
        val data = intent?.dataString
        if (!data.isNullOrBlank() && data.startsWith(BASE_URL)) return Uri.parse(data)
        val rawPath = intent?.getStringExtra(EXTRA_LAUNCH_PATH).orEmpty().trim()
        if (rawPath.startsWith("https://")) return Uri.parse(rawPath)
        val route = rawPath.removePrefix("#/").trim('/').ifBlank { "overview" }
        return Uri.parse("$BASE_URL/#/$route")
    }
}
