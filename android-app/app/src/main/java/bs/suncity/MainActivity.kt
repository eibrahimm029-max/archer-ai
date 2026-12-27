package bs.suncity

import android.content.pm.ActivityInfo
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.platform.LocalContext
import bs.suncity.ui.LoginScreen
import bs.suncity.ui.SunCityWorldHub
import com.google.firebase.auth.FirebaseAuth

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        setContent {
            var signedIn by rememberSaveable {
                mutableStateOf(FirebaseAuth.getInstance().currentUser != null)
            }

            var showExit by remember { mutableStateOf(false) }

            SideEffect {
                requestedOrientation = if (signedIn) {
                    ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
                } else {
                    ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
                }
            }

            BackHandler(enabled = signedIn && !showExit) {
                showExit = true
            }

            MaterialTheme(colorScheme = darkColorScheme()) {
                Surface {
                    if (signedIn) {
                        SunCityWorldHub()
                    } else {
                        LoginScreen(
                            onAuthenticated = {
                                signedIn = true
                            }
                        )
                    }

                    if (showExit) {
                        AlertDialog(
                            onDismissRequest = { showExit = false },
                            title = { Text("Leave Sun City • BS?") },
                            text = {
                                Text("Do you want to close the application?")
                            },
                            confirmButton = {
                                TextButton(onClick = { finish() }) {
                                    Text("Exit")
                                }
                            },
                            dismissButton = {
                                TextButton(onClick = { showExit = false }) {
                                    Text("Continue")
                                }
                            }
                        )
                    }
                }
            }
        }
    }
}
