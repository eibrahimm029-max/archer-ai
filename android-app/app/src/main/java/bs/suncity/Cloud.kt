package bs.suncity

import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.SetOptions

// Offline persistence is on by default. Only the user's own profile is written from the device.
object Cloud {
    private val auth get() = FirebaseAuth.getInstance()

    fun signIn(email: String, password: String, register: Boolean, done: (String?) -> Unit) {
        val task = if (register) auth.createUserWithEmailAndPassword(email, password)
        else auth.signInWithEmailAndPassword(email, password)
        task.addOnCompleteListener {
            if (it.isSuccessful && register) auth.currentUser?.sendEmailVerification()
            done(if (it.isSuccessful) null else it.exception?.message ?: "Error")
        }
    }

    fun requestState(stateId: String, done: (String) -> Unit) {
        val uid = auth.currentUser?.uid ?: return done("Not signed in")
        val ref = FirebaseFirestore.getInstance().collection("users").document(uid)
        ref.set(mapOf("requestedState" to stateId), SetOptions.merge())
            .addOnFailureListener { done(it.message ?: "Error") }
        done("$stateId: saved on device, syncs when online") // server approval is still required
    }

    fun idToken(done: (String?) -> Unit) {
        val user = auth.currentUser ?: return done(null)
        user.getIdToken(false).addOnCompleteListener { done(if (it.isSuccessful) it.result.token else null) }
    }

    fun signOut() {
        auth.signOut()
        val db = FirebaseFirestore.getInstance()
        db.terminate().addOnCompleteListener { db.clearPersistence() } // for shared phones
    }
}
