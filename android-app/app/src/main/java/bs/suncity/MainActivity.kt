package bs.suncity

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

class AppModel : ViewModel() {
    private val api = Api()
    var screen by mutableStateOf("welcome")
    var bangla by mutableStateOf(true)
    var message by mutableStateOf("")
    var profile by mutableStateOf("")
    var busy by mutableStateOf(false)
    var nations by mutableStateOf(listOf<Pair<String, String>>())
    private var waiting = false
    private var token: String? = null // memory only; never written to disk

    private fun run(block: suspend () -> Unit) = viewModelScope.launch {
        busy = true; message = ""
        try { block(); if (!waiting) busy = false }
        catch (e: Exception) { message = e.message ?: "Error"; waiting = false; busy = false }
    }
    private suspend fun io(m: String, p: String, b: JSONObject? = null) =
        withContext(Dispatchers.IO) { api.call(m, p, b, token) }

    fun submit(email: String, password: String, register: Boolean) = run {
        require(validInput(email, password)) { "Email / password (10+)" }
        waiting = true
        Cloud.signIn(email, password, register) { error ->
            waiting = false; busy = false
            if (error == null) screen = "home" else message = error
        }
    }
    fun loadProfile() = run {
        val list = org.json.JSONArray(io("GET", "/states"))
        nations = (0 until list.length()).map { list.getJSONObject(it) }
            .map { it.getString("id") to "${it.getString("name")} (Tier ${it.getInt("tier")})" }
        screen = "profile"
    }
    fun choose(state: String) = run { Cloud.requestState(state) { profile = it } }
    fun logout() = run { Cloud.signOut(); profile = ""; screen = "welcome" }
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { MaterialTheme(colorScheme = darkColorScheme()) { Surface(Modifier.fillMaxSize()) { App() } } }
    }
}

@Composable
fun App(m: AppModel = viewModel()) {
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    fun t(en: String, bn: String) = if (m.bangla) bn else en
    @Composable fun action(label: String, onClick: () -> Unit) =
        Button(onClick, Modifier.fillMaxWidth(), enabled = !m.busy) { Text(label) }

    Column(
        Modifier.safeDrawingPadding().verticalScroll(rememberScrollState()).padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text("Sun City • BS", style = MaterialTheme.typography.headlineMedium)
        when (m.screen) {
            "welcome" -> {
                Text(t("A fictional nation simulation", "একটি কাল্পনিক রাষ্ট্রের সিমুলেশন"))
                OutlinedTextField(email, { email = it }, label = { Text(t("Email", "ইমেইল")) })
                OutlinedTextField(password, { password = it }, label = { Text(t("Password", "পাসওয়ার্ড")) },
                    visualTransformation = PasswordVisualTransformation())
                action(t("Log in", "লগইন")) { m.submit(email.trim(), password, false) }
                action(t("Register", "নিবন্ধন")) { m.submit(email.trim(), password, true) }
                action(t("বাংলা", "English")) { m.bangla = !m.bangla }
            }
            "home" -> {
                action(t("Work, shops and cases", "কাজ, দোকান ও মামলা")) { m.screen = "board" }
                LaunchedEffect(Unit) { password = "" }
                action(t("Profile", "প্রোফাইল")) { m.loadProfile() }
                action(t("Settings", "সেটিংস")) { m.screen = "settings" }
            }
            "board" -> Board(m.bangla) { m.screen = "home" }
            "profile" -> {
                Text(m.profile)
                Text(t("Choose your state", "আপনার রাষ্ট্র বাছুন"))
                m.nations.forEach { (id, label) -> action(label) { m.choose(id) } }
                action(t("Back", "ফিরে যান")) { m.screen = "home" }
            }
            else -> {
                action(t("বাংলা", "English")) { m.bangla = !m.bangla }
                action(t("Log out", "লগআউট")) { m.logout() }
                action(t("Back", "ফিরে যান")) { m.screen = "home" }
            }
        }
        if (m.message.isNotEmpty()) Text(m.message, color = MaterialTheme.colorScheme.error)
    }
}
