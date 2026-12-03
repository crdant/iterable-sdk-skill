package com.example.shop

import android.content.Context

/** The app's own login state. `email` is set after a successful sign-in. */
object Session {
    var email: String? = null
        private set

    fun restore(context: Context) {
        email = context.getSharedPreferences("session", Context.MODE_PRIVATE).getString("email", null)
    }

    fun signIn(context: Context, email: String) {
        this.email = email
        context.getSharedPreferences("session", Context.MODE_PRIVATE).edit().putString("email", email).apply()
    }

    fun signOut(context: Context) {
        email = null
        context.getSharedPreferences("session", Context.MODE_PRIVATE).edit().remove("email").apply()
    }
}
