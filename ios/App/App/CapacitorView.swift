import SwiftUI
import Capacitor
import LocalAuthentication

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        CebimBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Uygulamaya ozel eklentileri (Face ID) kaydeden kopru.
class CebimBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(BiyometriPlugin())
    }
}

/// Face ID / Touch ID ile kilit acma. Yuz veya parmak izi bilgisine erisilmez;
/// dogrulamayi iOS yapar, uygulamaya sadece "basarili / basarisiz" doner.
@objc(BiyometriPlugin)
public class BiyometriPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "BiyometriPlugin"
    public let jsName = "Biyometri"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "durum", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "dogrula", returnType: CAPPluginReturnPromise)
    ]

    @objc func durum(_ call: CAPPluginCall) {
        let ctx = LAContext()
        var err: NSError?
        let ok = ctx.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &err)
        var tur = "yok"
        if ok {
            switch ctx.biometryType {
            case .faceID: tur = "faceid"
            case .touchID: tur = "touchid"
            default: tur = "biyometri"
            }
        }
        call.resolve(["var": ok, "tur": tur])
    }

    @objc func dogrula(_ call: CAPPluginCall) {
        let ctx = LAContext()
        ctx.localizedFallbackTitle = "PIN kullan"
        ctx.localizedCancelTitle = "Vazgeç"
        let neden = call.getString("neden") ?? "Cebim'i açmak için doğrula"
        ctx.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, localizedReason: neden) { ok, _ in
            DispatchQueue.main.async { call.resolve(["ok": ok]) }
        }
    }
}
