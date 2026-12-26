package bs.suncity

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import java.security.MessageDigest
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

@Composable
fun Board(bangla: Boolean, back: () -> Unit) {
    fun t(en: String, bn: String) = if (bangla) bn else en
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    var out by remember { mutableStateOf("") }
    var rows by remember { mutableStateOf(listOf<JSONObject>()) }
    var kind by remember { mutableStateOf("") }
    var state by remember { mutableStateOf("surjo") }
    var summary by remember { mutableStateOf("") }
    var reason by remember { mutableStateOf("") }
    var evidence by remember { mutableStateOf<JSONObject?>(null) }

    fun send(path: String, body: JSONObject = JSONObject(), done: (String) -> Unit) = Cloud.idToken { token ->
        if (token == null) out = "Not signed in" else scope.launch {
            try { done(withContext(Dispatchers.IO) { Api().call("POST", path, body, token) }) }
            catch (e: Exception) { out = e.message ?: "Error" }
        }
    }
    fun show(name: String, path: String) = send(path) { text ->
        val a = JSONArray(text); kind = name; out = ""; rows = (0 until a.length()).map { a.getJSONObject(it) }
    }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) scope.launch {
            try {
                val hash = withContext(Dispatchers.IO) {
                    val bytes = context.contentResolver.openInputStream(uri)!!.use { it.readBytes() }
                    MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }
                }
                evidence = JSONObject().put("ref", uri.lastPathSegment.orEmpty().takeLast(200)).put("sha256", hash)
            } catch (e: Exception) { out = e.message ?: "Error" }
        }
    }

    Button({ show("jobs", "/jobs/list") }) { Text(t("Jobs", "কাজ")) }
    Button({ show("shops", "/shops/list") }) { Text(t("Shops and buildings", "দোকান ও ভবন")) }
    Button({ show("cases", "/cases/list") }) { Text(t("My cases", "আমার মামলা")) }
    rows.forEach { r ->
        val id = r.getString("id")
        when (kind) {
            "jobs" -> {
                Text("${r.getString("title")} • ${r.getInt("pay")} • ${r.getString("status")}")
                if (r.getString("status") == "open" && !r.getBoolean("applied"))
                    Button({ send("/jobs/apply", JSONObject().put("jobId", id)) { show("jobs", "/jobs/list") } }) { Text(t("Apply", "আবেদন")) }
            }
            "shops" -> Text("$id • ${r.getString("kind")} ${r.getJSONArray("footprint")} • ${r.getString("stateId")}\n${r.getJSONArray("items")}\n${r.getString("licensedUntil").take(10)}")
            else -> {
                Text("${r.getString("type")} • ${r.getString("status")}\n${r.getString("summary")}")
                if (r.getString("status") == "approved") {
                    OutlinedTextField(reason, { reason = it }, label = { Text(t("Report reason", "অভিযোগের কারণ")) })
                    Button({ send("/cases/report", JSONObject().put("caseId", id).put("reason", reason)) { out = "OK" } }) { Text(t("Report chat", "চ্যাট রিপোর্ট")) }
                }
            }
        }
    }
    Text(t("New passport or license case", "নতুন পাসপোর্ট বা লাইসেন্স আবেদন"))
    OutlinedTextField(state, { state = it }, label = { Text(t("State ID", "রাষ্ট্র আইডি")) })
    OutlinedTextField(summary, { summary = it }, label = { Text(t("Summary", "বিবরণ")) })
    Button({ pick.launch(arrayOf("*/*")) }) { Text(evidence?.getString("ref") ?: t("Choose evidence", "প্রমাণ বাছুন")) }
    listOf("passport", "license").forEach { type ->
        Button({
            val body = JSONObject().put("type", type).put("stateId", state).put("summary", summary).put("evidence", JSONArray().put(evidence))
            send("/cases", body) { out = "OK"; evidence = null }
        }, enabled = evidence != null) { Text(type) }
    }
    Text(out)
    Button(back) { Text(t("Back", "ফিরে যান")) }
}
