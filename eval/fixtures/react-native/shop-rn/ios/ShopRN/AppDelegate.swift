import UIKit
import React

@main
class AppDelegate: RCTAppDelegate {
  override func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    self.moduleName = "ShopRN"
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}
