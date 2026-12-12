import SwiftUI

@main
struct BloumePartyApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
                .preferredColorScheme(.dark)
                // L'écran reste allumé pendant la soirée.
                .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
        }
    }
}
