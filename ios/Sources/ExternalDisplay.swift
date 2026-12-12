import SwiftUI
import WebKit

/// Partagé entre l'écran de l'iPhone et celui de la télé.
final class TVState: ObservableObject {
    static let shared = TVState()
    @Published var connected = false
    @Published var code: String?
}

final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: nil, sessionRole: session.role)
        if session.role == .windowExternalDisplayNonInteractive {
            configuration.delegateClass = ExternalSceneDelegate.self
        }
        return configuration
    }
}

/// Fenêtre affichée sur la télé pendant la recopie d'écran, à la place du miroir.
final class ExternalSceneDelegate: NSObject, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: windowScene)
        window.rootViewController = UIHostingController(rootView: ExternalView())
        window.isHidden = false
        self.window = window
        TVState.shared.connected = true
    }

    func sceneDidDisconnect(_ scene: UIScene) {
        window = nil
        TVState.shared.connected = false
    }
}

struct ExternalView: View {
    @ObservedObject private var tv = TVState.shared
    @AppStorage("server") private var server = defaultServer

    var body: some View {
        ZStack {
            appBackground.ignoresSafeArea()
            if let code = tv.code, let base = serverURL(from: server),
               let url = URL(string: "/tv/" + code + "?ecran=1", relativeTo: base) {
                ScreenWebView(url: url).id(url.absoluteString).ignoresSafeArea()
            } else {
                VStack(spacing: 24) {
                    Text("Bloume Party").font(.system(size: 64, weight: .black))
                    Text("Crée ou rejoins un salon sur l’iPhone").font(.title)
                }
                .foregroundStyle(.white)
            }
        }
    }
}

/// Page télé : personne ne peut la toucher, le son doit donc démarrer seul.
struct ScreenWebView: UIViewRepresentable {
    let url: URL

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        let view = WKWebView(frame: .zero, configuration: configuration)
        view.isOpaque = false
        view.backgroundColor = UIColor(appBackground)
        view.load(URLRequest(url: url))
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {}
}
