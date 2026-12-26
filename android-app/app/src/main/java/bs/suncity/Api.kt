package bs.suncity

import java.net.HttpURLConnection
import java.net.URL
import org.json.JSONObject

fun validInput(email: String, password: String) = "@" in email && password.length in 10..128

fun allowedUrl(url: String, debug: Boolean) = url.startsWith("https://") || (debug && url.startsWith("http://"))

class Api(private val base: String = BuildConfig.API_URL) {
    fun call(method: String, path: String, body: JSONObject? = null, token: String? = null): String {
        check(allowedUrl(base, BuildConfig.DEBUG)) { "API_BASE_URL must use HTTPS" }
        val c = URL(base + path).openConnection() as HttpURLConnection
        try {
            c.requestMethod = method
            c.connectTimeout = 10_000
            c.readTimeout = 10_000
            token?.let { c.setRequestProperty("Authorization", "Bearer $it") }
            body?.let { c.doOutput = true; c.outputStream.use { o -> o.write(it.toString().toByteArray()) } }
            val ok = c.responseCode < 300
            val text = (if (ok) c.inputStream else c.errorStream)?.bufferedReader()?.readText().orEmpty()
            check(ok) { "HTTP ${c.responseCode}" }
            return text
        } finally { c.disconnect() }
    }
}
