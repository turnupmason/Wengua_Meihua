import UIKit
import WebKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = WenguaBridgeViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

/// The bridge with the app's own native pieces registered (no separate project files to add).
class WenguaBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(PdfExportPlugin())
    }
}

/// 导出问事录为 PDF（2026-12-03 用户：导出的 PDF 太丑了，重新弄）：网页那边排好的 A4 文档（domain/exportRecords
/// 的 recordsHtml）在一个看不见的网页里排版，按 A4 分页画成 PDF，页脚写品牌与页码，再交给系统分享
/// （存到「文件」、微信、邮件、打印）。
@objc(PdfExportPlugin)
public class PdfExportPlugin: CAPPlugin, CAPBridgedPlugin, WKNavigationDelegate {
    public let identifier = "PdfExportPlugin"
    public let jsName = "PdfExport"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "share", returnType: CAPPluginReturnPromise)
    ]

    private var pending: CAPPluginCall?
    private var web: WKWebView?
    private var fileName = "Wengua.pdf"
    private var docTitle = "Wengua"
    private var footer = "Wengua Labs"

    @objc func share(_ call: CAPPluginCall) {
        guard let html = call.getString("html"), !html.isEmpty else {
            call.reject("html missing")
            return
        }
        DispatchQueue.main.async {
            self.pending?.reject("superseded")
            self.finishWeb()
            self.pending = call
            self.fileName = PdfExportPlugin.safeName(call.getString("fileName") ?? "Wengua.pdf")
            self.docTitle = call.getString("title") ?? "Wengua"
            self.footer = call.getString("footer") ?? "Wengua Labs"
            // A4 at 72 dpi; kept in the view tree but off screen so WebKit lays it out.
            let view = WKWebView(frame: CGRect(x: -2000, y: 0, width: 595, height: 842))
            view.isOpaque = false
            view.navigationDelegate = self
            self.bridge?.viewController?.view.addSubview(view)
            self.web = view
            view.loadHTMLString(html, baseURL: nil)
        }
    }

    public func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        // Wait for the inlined fonts before drawing.
        webView.evaluateJavaScript("document.fonts && document.fonts.status") { _, _ in
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { self.render(webView) }
        }
    }

    public func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        fail(error.localizedDescription)
    }

    public func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        fail(error.localizedDescription)
    }

    private func render(_ webView: WKWebView) {
        guard webView === web, let call = pending else { return }
        let paper = CGRect(x: 0, y: 0, width: 595.2, height: 841.8)
        let renderer = PagedPdfRenderer()
        renderer.footerText = footer
        renderer.headerHeight = 10
        renderer.footerHeight = 26
        renderer.addPrintFormatter(webView.viewPrintFormatter(), startingAtPageAt: 0)
        renderer.setValue(NSValue(cgRect: paper), forKey: "paperRect")
        renderer.setValue(NSValue(cgRect: paper.insetBy(dx: 42, dy: 34)), forKey: "printableRect")

        let data = NSMutableData()
        UIGraphicsBeginPDFContextToData(data, paper, [kCGPDFContextTitle as String: docTitle, kCGPDFContextCreator as String: "Wengua Labs"])
        let count = renderer.numberOfPages
        renderer.prepare(forDrawingPages: NSRange(location: 0, length: count))
        let bounds = UIGraphicsGetPDFContextBounds()
        for i in 0..<count {
            UIGraphicsBeginPDFPage()
            renderer.drawPage(at: i, in: bounds)
        }
        UIGraphicsEndPDFContext()

        let url = FileManager.default.temporaryDirectory.appendingPathComponent(fileName)
        do {
            try? FileManager.default.removeItem(at: url)
            try data.write(to: url, options: .atomic)
        } catch {
            fail(error.localizedDescription)
            return
        }
        finishWeb()
        guard let host = bridge?.viewController else {
            fail("no view")
            return
        }
        let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        if let pop = sheet.popoverPresentationController {
            pop.sourceView = host.view
            pop.sourceRect = CGRect(x: host.view.bounds.midX, y: host.view.bounds.maxY - 80, width: 1, height: 1)
            pop.permittedArrowDirections = []
        }
        sheet.completionWithItemsHandler = { _, completed, _, _ in
            call.resolve(["completed": completed])
        }
        pending = nil
        host.present(sheet, animated: true)
    }

    private func fail(_ message: String) {
        finishWeb()
        pending?.reject(message)
        pending = nil
    }

    private func finishWeb() {
        web?.navigationDelegate = nil
        web?.removeFromSuperview()
        web = nil
    }

    private static func safeName(_ name: String) -> String {
        let bad = CharacterSet(charactersIn: "/\\:?%*|\"<>")
        let clean = name.components(separatedBy: bad).joined(separator: "-")
        return clean.lowercased().hasSuffix(".pdf") ? clean : clean + ".pdf"
    }
}

/// Pages with the brand on the left of the footer and the page number on the right.
final class PagedPdfRenderer: UIPrintPageRenderer {
    var footerText = ""

    override func drawFooterForPage(at pageIndex: Int, in footerRect: CGRect) {
        let ink = UIColor(red: 0.56, green: 0.53, blue: 0.45, alpha: 1)
        let attrs: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 7.5), .foregroundColor: ink]
        let left = NSAttributedString(string: footerText, attributes: attrs)
        let right = NSAttributedString(string: "\(pageIndex + 1) / \(numberOfPages)", attributes: attrs)
        let y = footerRect.maxY - left.size().height - 2
        left.draw(at: CGPoint(x: footerRect.minX, y: y))
        right.draw(at: CGPoint(x: footerRect.maxX - right.size().width, y: y))
        let line = UIBezierPath()
        line.move(to: CGPoint(x: footerRect.minX, y: y - 6))
        line.addLine(to: CGPoint(x: footerRect.maxX, y: y - 6))
        line.lineWidth = 0.4
        UIColor(red: 0.85, green: 0.8, blue: 0.7, alpha: 1).setStroke()
        line.stroke()
    }
}
