import SwiftUI

let appBackground = Color(red: 15 / 255, green: 7 / 255, blue: 32 / 255)
let violet = Color(red: 124 / 255, green: 58 / 255, blue: 237 / 255)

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
    @State private var showTVHelp = false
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
                        .safeAreaInset(edge: .top, spacing: 0) {
                            HStack {
                                Spacer()
                                Button {
                                    showTVHelp = true
                                } label: {
                                    Label(tv.connected ? "Sur la télé" : "Envoyer sur la télé", systemImage: "airplayvideo")
                                        .font(.subheadline.bold())
                                }
                                .frame(minHeight: 44)
                                .padding(.horizontal, 16)
                            }
                            .background(appBackground)
                        }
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
        .sheet(isPresented: $showTVHelp) { TVHelp(connected: tv.connected) }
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

struct TVHelp: View {
    let connected: Bool
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            if connected {
                Text("✅ Ta télé est connectée").font(.title2.bold())
                Text("Crée ou rejoins un salon : la télé affiche le jeu, ton iPhone reste la manette. Garde l’app ouverte.")
            } else {
                Text("Envoyer sur la télé").font(.title2.bold())
                Text("1. iPhone et télé sur le même Wi-Fi.")
                Text("2. Ouvre le Centre de contrôle (glisse depuis le coin en haut à droite).")
                Text("3. Touche « Recopie de l’écran » (les deux rectangles).")
                Text("4. Choisis ta télé, puis reviens ici.")
            }
            Button("Compris") { dismiss() }
                .buttonStyle(.borderedProminent)
                .controlSize(.large)
                .frame(maxWidth: .infinity)
        }
        .padding(24)
        .presentationDetents([.medium])
    }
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
