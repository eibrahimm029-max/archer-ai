package bs.suncity

import android.content.pm.ActivityInfo
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.material3.*
import androidx.compose.runtime.*
import bs.suncity.ui.LoginScreen
import bs.suncity.ui.SunCityWorldHub
import com.google.firebase.auth.FirebaseAuth

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        setContent {
            var signedIn by remember {
                mutableStateOf(FirebaseAuth.getInstance().currentUser != null)
            }
            var showExit by remember { mutableStateOf(false) }
            var showLogout by remember { mutableStateOf(false) }

            SideEffect {
                requestedOrientation = if (signedIn)
                    ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
                else
                    ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
            }

            BackHandler(enabled = signedIn && !showExit && !showLogout) {
                showExit = true
            }

            MaterialTheme(colorScheme = darkColorScheme()) {
                Surface {
                    if (signedIn) {
                        SunCityWorldHub(
                            onLogoutRequest = { showLogout = true }
                        )
                    } else {
                        LoginScreen(
                            onAuthenticated = {
                                signedIn = true
                            }
                        )
                    }

                    if (showLogout) {
                        AlertDialog(
                            onDismissRequest = { showLogout = false },
                            title = { Text("Logout from Sun City • BS?") },
                            text = {
                                Text("Are you sure you want to sign out? Your account and saved game data will not be deleted.")
                            },
                            confirmButton = {
                                TextButton(onClick = {
                                    Cloud.signOut()
                                    showLogout = false
                                    signedIn = false
                                }) {
                                    Text("Logout")
                                }
                            },
                            dismissButton = {
                                TextButton(onClick = {
                                    showLogout = false
                                }) {
                                    Text("Cancel")
                                }
                            }
                        )
                    }

                    if (showExit) {
                        AlertDialog(
                            onDismissRequest = { showExit = false },
                            title = { Text("Leave Sun City • BS?") },
                            text = { Text("Do you want to close the application?") },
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
