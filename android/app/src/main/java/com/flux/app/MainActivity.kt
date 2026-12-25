package com.flux.app

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowInsetsControllerCompat

/**
 * Single Flux app: hosts the live PWA (BuildConfig.FLUX_BASE_URL) inside a full-screen WebView.
 * UI updates remotely with every web deploy; session cookies persist in the app CookieManager.
 * Avoids TWA/Chrome hand-off hangs on OEM launchers (HyperOS/MIUI) and the static loading screen.
 */
class MainActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_LAUNCH_PATH = "extra_launch_path"
        val BASE_URL: String = BuildConfig.FLUX_BASE_URL
    }

    private lateinit var webView: WebView
    private lateinit var splashOverlay: View
    private lateinit var splashProgress: View
    private lateinit var splashStatus: TextView
    private lateinit var retryButton: Button
    private var loadedOnce = false
    private var lastLoadedUrl: String? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.parseColor("#2B313A")
        window.navigationBarColor = Color.parseColor("#252A32")
        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }

        setContentView(R.layout.activity_main_twa)
        webView = findViewById(R.id.flux_webview)
        splashOverlay = findViewById(R.id.splash_overlay)
        splashProgress = findViewById(R.id.splash_progress)
        splashStatus = findViewById(R.id.splash_status)
        retryButton = findViewById(R.id.retry_button)

        configureWebView()
        retryButton.setOnClickListener { loadFresh(BASE_URL + "/#/overview") }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (this@MainActivity::webView.isInitialized && webView.canGoBack()) {
                    webView.goBack()
                } else {
                    finish()
                }
            }
        })

        val targetUrl = resolveUrl(intent)
        lastLoadedUrl = targetUrl
        webView.loadUrl(targetUrl)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            loadWithOverviewMode = true
            useWideViewPort = true
            builtInZoomControls = false
            displayZoomControls = false
            cacheMode = WebSettings.LOAD_DEFAULT
            mediaPlaybackRequiresUserGesture = false
        }
        CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(webView, true)
        }

        webView.webChromeClient = WebChromeClient()
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val url = request.url
                if (url.host == Uri.parse(BASE_URL).host) {
                    view.loadUrl(url.toString())
                    return true
                }
                return try {
                    startActivity(Intent(Intent.ACTION_VIEW, url))
                    true
                } catch (_: ActivityNotFoundException) {
                    true
                }
            }

            override fun onPageFinished(view: WebView, url: String?) {
                super.onPageFinished(view, url)
                loadedOnce = true
                lastLoadedUrl = url ?: lastLoadedUrl
                hideSplashSmoothly()
            }

            override fun onReceivedError(
                view: WebView,
                errorCode: Int,
                description: String?,
                failingUrl: String?
            ) {
                super.onReceivedError(view, errorCode, description, failingUrl)
                if (!loadedOnce && (failingUrl == null || failingUrl.startsWith(BASE_URL))) {
                    splashProgress.visibility = View.GONE
                    splashStatus.text = "Немає з'єднання з сервером.\nПеревірте інтернет і натисніть «Повторити»."
                    retryButton.visibility = View.VISIBLE
                }
            }
        }
    }

    private fun hideSplashSmoothly() {
        if (splashOverlay.visibility != View.VISIBLE) return
        splashOverlay.animate().alpha(0f).setDuration(260L).withEndAction {
            splashOverlay.visibility = View.GONE
            splashOverlay.alpha = 1f
        }.start()
    }

    private fun loadFresh(url: String) {
        loadedOnce = false
        splashProgress.visibility = View.VISIBLE
        splashStatus.text = "Завантаження телеметрії…"
        retryButton.visibility = View.GONE
        splashOverlay.visibility = View.VISIBLE
        splashOverlay.alpha = 1f
        lastLoadedUrl = url
        webView.loadUrl(url)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val dataUrl = intent.dataString
        if (!dataUrl.isNullOrBlank() && dataUrl.startsWith(BASE_URL)) {
            lastLoadedUrl = dataUrl
            webView.loadUrl(dataUrl)
            return
        }
        val rawPath = intent.getStringExtra(EXTRA_LAUNCH_PATH).orEmpty().trim().removePrefix("#/").trim('/')
        if (rawPath.isNotEmpty() && rawPath != "overview" || (rawPath == "overview" && (lastLoadedUrl ?: "").contains("overview").not())) {
            val route = rawPath.ifBlank { "overview" }
            // Switch hash route in-place without full page reload when PWA is already running
            if (loadedOnce) {
                webView.evaluateJavascript("window.location.hash = '#/$route';", null)
            } else {
                loadFresh("$BASE_URL/#/$route")
            }
        }
    }

    private fun resolveUrl(intent: Intent?): String {
        val data = intent?.dataString
        if (!data.isNullOrBlank() && data.startsWith(BASE_URL)) return data
        val rawPath = intent?.getStringExtra(EXTRA_LAUNCH_PATH).orEmpty().trim()
        if (rawPath.startsWith("https://")) return rawPath
        val route = rawPath.removePrefix("#/").trim('/').ifBlank { "overview" }
        return "$BASE_URL/#/$route"
    }

    override fun onDestroy() {
        if (this::webView.isInitialized) {
            webView.stopLoading()
            webView.destroy()
        }
        super.onDestroy()
    }
}
