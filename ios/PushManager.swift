import Foundation
import UserNotifications

final class PushManager {
    static let shared = PushManager()
    private init() {}

    func requestPermission() {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound]) { granted, error in
            if let error = error { print("Push permission error:", error) }
            print("Push permission granted:", granted)
        }
    }
}