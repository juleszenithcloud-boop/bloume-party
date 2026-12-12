import SwiftUI
import WebKit

struct WebView: UIViewRepresentable {
    let url: URL
    let tvConnected: Bool
    @Binding var path: String
    @Binding var failed: Bool

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        let view = WKWebView(frame: .zero, configuration: configuration)
        view.navigationDelegate = context.coordinator
        view.allowsBackForwardNavigationGestures = true
        view.isOpaque = false
        view.backgroundColor = UIColor(appBackground)
        // Next.js change de page sans rechargement : on observe l'adresse.
        context.coordinator.observation = view.observe(\.url) { view, _ in
            let current = view.url?.path ?? "/"
            DispatchQueue.main.async { context.coordinator.parent.path = current.isEmpty ? "/" : current }
        }
        view.load(URLRequest(url: url))
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {
        context.coordinator.parent = self
        // La télé affiche le salon : l'iPhone passe en manette.
        if tvConnected, path.hasPrefix("/tv/"), let code = roomCode(in: path),
           let join = URL(string: "/join/" + code, relativeTo: url), view.url?.path.hasPrefix("/tv/") == true {
            view.load(URLRequest(url: join))
        }
    }

    final class Coordinator: NSObject, WKNavigationDelegate {
        var parent: WebView
        var observation: NSKeyValueObservation?

        init(_ parent: WebView) { self.parent = parent }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            if (error as NSError).code != NSURLErrorCancelled { parent.failed = true }
        }

        // iOS peut tuer la page en arrière-plan : on la recharge, la place du joueur est gardée.
        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            webView.reload()
        }
    }
}
