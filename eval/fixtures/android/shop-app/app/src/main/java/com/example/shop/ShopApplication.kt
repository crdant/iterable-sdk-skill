package com.example.shop

import android.app.Application

class ShopApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        Session.restore(this)
    }
}
