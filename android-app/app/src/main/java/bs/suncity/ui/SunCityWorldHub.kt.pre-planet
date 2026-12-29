package bs.suncity.ui

import android.annotation.SuppressLint
import android.graphics.Color
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView

private class SunCityBridge(private val logout: () -> Unit) {
    @JavascriptInterface
    fun requestLogout() {
        Handler(Looper.getMainLooper()).post {
            logout()
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun SunCityWorldHub(
    onLogoutRequest: () -> Unit,
    modifier: Modifier = Modifier
) {
    AndroidView(
        modifier = modifier.fillMaxSize(),
        factory = { context ->
            WebView(context).apply {
                setBackgroundColor(Color.rgb(7, 13, 25))
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.loadWithOverviewMode = true
                settings.useWideViewPort = true
                addJavascriptInterface(
                    SunCityBridge(onLogoutRequest),
                    "SunCityNative"
                )
                webViewClient = WebViewClient()
                loadUrl("file:///android_asset/world/map_hub.html")
            }
        }
    )
}
