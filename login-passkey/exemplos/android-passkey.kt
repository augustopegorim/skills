// Trechos Android (Kotlin). Origem: Patrimônio app-android 0.7.0 (ui/Screens.kt e ui/WebShell.kt).
//
// app/build.gradle.kts (versões FIXADAS; compileSdk 35, AGP 8.7+):
//   implementation("androidx.credentials:credentials:1.5.0")
//   implementation("androidx.credentials:credentials-play-services-auth:1.5.0") // Android 13 ou mais antigo
//   implementation("androidx.webkit:webkit:1.14.0")                              // WebSettingsCompat.setWebAuthenticationSupport
//
// Servidor: /.well-known/assetlinks.json precisa ter as DUAS relações e a impressão SHA-256 da chave que assina o APK:
//   [{ "relation": ["delegate_permission/common.handle_all_urls", "delegate_permission/common.get_login_creds"],
//      "target": { "namespace": "android_app", "package_name": "br.com.exemplo.app", "sha256_cert_fingerprints": ["AA:BB:…"] } }]
// e aceitar a origem "android:apk-key-hash:<base64url do SHA-256 da chave>" (o módulo faz isso com androidCerts()).
// NUNCA gere uma chave nova do app para isso: use a impressão da chave que já assina o APK publicado.

// ---- 1) Login nativo com o Credential Manager ----
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetPublicKeyCredentialOption
import androidx.credentials.PublicKeyCredential
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.NoCredentialException

// LISTA FIXA no código (não o endereço digitado na tela): senão um servidor falso digitado pede ao Android a passkey do site
// verdadeiro e repassa a resposta (relay). Só chame o Credential Manager se o servidor estiver aqui E o rpId pedido for o mesmo.
val PASSKEY_HOSTS = setOf("patrimoniocode.com")
fun passkeyHost(url: String): String? =
    android.net.Uri.parse(url.trim()).takeIf { it.scheme == "https" }?.host?.lowercase()?.takeIf { it in PASSKEY_HOSTS }

suspend fun entrarComDigital(ctx: android.content.Context, api: Api, server: String, company: String): JSONObject {
    val host = passkeyHost(server) ?: error("Digital/rosto só com o servidor oficial.")
    val co = JSONObject().apply { if (company.isNotBlank()) put("company", company) }
    val opts = api.post("/api/mobile/login/passkey/options", co)                       // JSON das opções, do jeito que o servidor mandou
    if (opts.optString("rpId").lowercase() != host) error("O servidor pediu a digital/rosto de outro endereço: recusado.")
    val res = CredentialManager.create(ctx).getCredential(ctx, GetCredentialRequest(listOf(GetPublicKeyCredentialOption(opts.toString()))))
    val cred = res.credential as? PublicKeyCredential ?: error("O aparelho não devolveu uma chave de acesso.")
    val body = JSONObject(co.toString()).put("response", JSONObject(cred.authenticationResponseJson)).put("device", "${android.os.Build.MANUFACTURER} ${android.os.Build.MODEL}")
    return api.post("/api/mobile/login/passkey/verify", body)                          // { token, user }
}
// Erros: GetCredentialCancellationException = cancelou; NoCredentialException = nenhuma passkey deste site no aparelho
// (mande cadastrar em Minha conta → Segurança); GetCredentialException = outro problema (e.type).
// Mostre o botão só no Android 9+ (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P).

// ---- 2) WebView: cadastrar/usar passkey dentro das telas web ----
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewFeature

fun ligarPasskeyNoWebView(w: android.webkit.WebView, base: String) {
    // só quando o WebView abre o servidor oficial (a mesma lista fixa) — e o WebView não navega para outros domínios
    if (passkeyHost(base) != null && WebViewFeature.isFeatureSupported(WebViewFeature.WEB_AUTHENTICATION))
        WebSettingsCompat.setWebAuthenticationSupport(w.settings, WebSettingsCompat.WEB_AUTHENTICATION_SUPPORT_FOR_APP)
}
// Com FOR_APP o WebView usa a identidade do app (precisa do get_login_creds no assetlinks.json). O servidor deve aceitar
// tanto a origem https://domínio quanto a android:apk-key-hash:… (o módulo aceita as duas para o domínio principal).
