package com.example.shop

import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
    }

    /** Called by the login screen once the backend accepts the credentials. */
    fun onLoginSucceeded(email: String) {
        Session.signIn(this, email)
    }

    /** Called from the account menu. */
    fun onLogout() {
        Session.signOut(this)
    }
}
