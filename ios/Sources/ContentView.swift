import SwiftUI

let appBackground = Color(red: 23 / 255, green: 19 / 255, blue: 15 / 255)
let violet = Color(red: 200 / 255, green: 64 / 255, blue: 28 / 255)

/// Serveur utilisé tant que le joueur n’en choisit pas un autre.
let defaultServer = "https://4sr5eug0s9gyniscokeqh4hn.179.61.190.49.sslip.io"

/// Accepte "party.mondomaine.fr" comme "http://192.168.1.20:3000".
func serverURL(from text: String) -> URL? {
    let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
    if trimmed.isEmpty || trimmed.contains(" ") { return nil }
    let full = trimmed.contains("://") ? trimmed : "https://" + trimmed
    guard let url = URL(string: full), ["http", "https"].contains(url.scheme), url.host != nil else { return nil }
    return url
}

struct ContentView: View {
    @AppStorage("server") private var server = defaultServer
    @State private var path = "/"
    @State private var failed = false
    @State private var attempt = 0
    @ObservedObject private var tv = TVState.shared

    var body: some View {
        ZStack {
            appBackground.ignoresSafeArea()
            if let url = serverURL(from: server) {
                if failed {
                    VStack(spacing: 16) {
                        Text("Serveur injoignable").font(.title.bold())
                        Text(url.absoluteString).foregroundStyle(.secondary)
                        Button("Réessayer") {
                            failed = false
                            attempt += 1
                        }
                        .buttonStyle(.borderedProminent).controlSize(.large)
                        Button("Changer de serveur") { reset() }.frame(minHeight: 44)
                    }
                    .padding()
                } else {
                    WebView(url: url, tvConnected: tv.connected, path: $path, failed: $failed)
                        .id(attempt)
                        .overlay(alignment: .bottom) {
                            // Seulement sur l'accueil, pour ne rien cacher pendant le jeu.
                            if path == "/" {
                                Button("Changer de serveur") { reset() }
                                    .font(.footnote)
                                    .frame(minHeight: 44)
                            }
                        }
                }
            } else {
                SetupView { server = $0 }
            }
        }
        .tint(violet)
        .onChange(of: path) { tv.code = roomCode(in: $0) }
    }

    private func reset() {
        server = ""
        path = "/"
        failed = false
    }
}

/// "/play/ABCD" donne "ABCD".
func roomCode(in path: String) -> String? {
    let parts = path.split(separator: "/")
    guard parts.count == 2, ["tv", "play", "join"].contains(String(parts[0])) else { return nil }
    return String(parts[1])
}

struct SetupView: View {
    let onSave: (String) -> Void
    @State private var text = ""

    var body: some View {
        VStack(spacing: 20) {
            Text("Bloume Party").font(.system(size: 40, weight: .black))
            Text("Adresse de ton serveur").foregroundStyle(.secondary)
            TextField("party.mondomaine.fr", text: $text)
                .textFieldStyle(.roundedBorder)
                .keyboardType(.URL)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .onSubmit(save)
            Button("Continuer", action: save)
                .buttonStyle(.borderedProminent)
                .controlSize(.large)
                .disabled(serverURL(from: text) == nil)
        }
        .padding(32)
    }

    private func save() {
        if serverURL(from: text) != nil { onSave(text) }
    }
}
