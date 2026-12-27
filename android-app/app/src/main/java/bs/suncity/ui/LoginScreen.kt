package bs.suncity.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import bs.suncity.Cloud
import com.google.firebase.auth.FirebaseAuth

private val Navy = Color(0xFF071426)
private val Panel = Color(0xFF11243D)
private val Gold = Color(0xFFE6BD68)
private val Muted = Color(0xFFB5C2D5)

@Composable
fun LoginScreen(onAuthenticated: () -> Unit) {
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var register by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("") }
    var success by remember { mutableStateOf(false) }

    val background = Brush.verticalGradient(
        listOf(
            Color(0xFF102B4A),
            Navy,
            Color(0xFF030914)
        )
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(background),
        contentAlignment = Alignment.Center
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .widthIn(max = 480.dp)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 24.dp, vertical = 24.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Spacer(Modifier.height(12.dp))

            Box(
                modifier = Modifier
                    .size(94.dp)
                    .background(
                        Brush.linearGradient(
                            listOf(Color(0xFF29496B), Color(0xFF101C30))
                        ),
                        RoundedCornerShape(28.dp)
                    ),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    "♛",
                    fontSize = 54.sp,
                    color = Gold,
                    fontWeight = FontWeight.Bold
                )
            }

            Spacer(Modifier.height(18.dp))

            Text(
                "SUN CITY • BS",
                fontSize = 29.sp,
                fontWeight = FontWeight.ExtraBold,
                color = Gold,
                letterSpacing = 2.sp
            )

            Text(
                "A WORLD OF YOUR OWN",
                color = Muted,
                fontSize = 11.sp,
                letterSpacing = 3.sp
            )

            Spacer(Modifier.height(30.dp))

            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(24.dp),
                colors = CardDefaults.cardColors(
                    containerColor = Panel.copy(alpha = 0.96f)
                )
            ) {
                Column(
                    modifier = Modifier.padding(22.dp),
                    verticalArrangement = Arrangement.spacedBy(15.dp)
                ) {
                    Text(
                        if (register) "Create Your Account"
                        else "Welcome Back",
                        color = Color.White,
                        fontSize = 23.sp,
                        fontWeight = FontWeight.Bold
                    )

                    Text(
                        if (register)
                            "Join the Sun City • BS world."
                        else
                            "Sign in to enter your nation.",
                        color = Muted,
                        fontSize = 13.sp
                    )

                    OutlinedTextField(
                        value = email,
                        onValueChange = { email = it },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        label = { Text("Email Address") },
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Email
                        ),
                        shape = RoundedCornerShape(14.dp)
                    )

                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        label = { Text("Password") },
                        visualTransformation = PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Password
                        ),
                        shape = RoundedCornerShape(14.dp)
                    )

                    if (message.isNotBlank()) {
                        Text(
                            message,
                            color = if (success) Gold else Color(0xFFFF9B9B),
                            fontSize = 12.sp
                        )
                    }

                    Button(
                        onClick = {
                            if (email.isBlank() || password.isBlank()) {
                                message = "Enter your email and password."
                            } else {
                                loading = true
                                message = ""

                                Cloud.signIn(
                                    email.trim(),
                                    password,
                                    register
                                ) { error ->
                                    loading = false
                                    if (error == null) {
                                        success = true
                                        onAuthenticated()
                                    } else {
                                        message = error
                                    }
                                }
                            }
                        },
                        enabled = !loading,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(52.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = Gold,
                            contentColor = Navy
                        ),
                        shape = RoundedCornerShape(14.dp)
                    ) {
                        if (loading) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(22.dp),
                                color = Navy
                            )
                        } else {
                            Text(
                                if (register) "CREATE ACCOUNT"
                                else "SIGN IN",
                                fontWeight = FontWeight.Bold,
                                letterSpacing = 1.sp
                            )
                        }
                    }

                    TextButton(
                        onClick = {
                            register = !register
                            message = ""
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            if (register)
                                "Already registered? Sign in"
                            else
                                "New citizen? Create account",
                            color = Gold
                        )
                    }

                    TextButton(
                        onClick = {
                            if (email.isBlank()) {
                                message = "Enter your email first."
                            } else {
                                loading = true
                                FirebaseAuth.getInstance()
                                    .sendPasswordResetEmail(email.trim())
                                    .addOnCompleteListener {
                                        loading = false
                                        message = if (it.isSuccessful) {
                                            success = true
                                            "Password reset email sent."
                                        } else {
                                            success = false
                                            it.exception?.message
                                                ?: "Could not send reset email."
                                        }
                                    }
                            }
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Forgot Password?", color = Muted)
                    }
                }
            }

            Spacer(Modifier.height(22.dp))

            Text(
                "SECURE DIGITAL NATION",
                color = Gold.copy(alpha = 0.8f),
                fontSize = 10.sp,
                letterSpacing = 2.sp,
                textAlign = TextAlign.Center
            )

            Text(
                "Sun City • BS  |  Version 1.0",
                color = Muted,
                fontSize = 11.sp
            )
        }
    }
}
