import SwiftUI

@main
struct BloumePartyApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate

    var body: some Scene {
        WindowGroup {
            ContentView()
                .preferredColorScheme(.dark)
                // L'écran reste allumé pendant la soirée.
                .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
        }
    }
}
