// Conferência HÍBRIDA (Ed25519 + ML-DSA-65) no programa instalado — Go 1.27+ (crypto/mldsa). Sem biblioteca de terceiros.
// Origem: Patrimônio, monitor-agent/internal/sign (sign.go + sign_pq.go, ADR 0019, 06/12/2026).
// As chaves públicas entram no build:  go build -ldflags "-X pacote/sign.PubKeyHex=<ed25519 hex> -X pacote/sign.PubKeyPQHex=<ml-dsa hex> -X pacote/sign.RequirePQ=1"
package sign

import (
	"crypto/ed25519"
	"crypto/mldsa"
	"encoding/base64"
	"encoding/hex"
	"strings"
)

var (
	PubKeyHex   = "" // Ed25519 (32 bytes, hex)
	PubKeyPQHex = "" // ML-DSA-65 (1952 bytes, hex)
	RequirePQ   = "" // "1" = a parte ML-DSA é obrigatória (sistema novo: sempre "1")
)

// Join junta os dois campos do JSON (sig, sig_pq) no formato que Verify entende: "ed25519.mldsa".
func Join(sig, sigPQ string) string {
	if strings.TrimSpace(sigPQ) == "" {
		return sig
	}
	return strings.TrimSpace(sig) + "." + strings.TrimSpace(sigPQ)
}

// Verify: a Ed25519 é SEMPRE obrigatória; a ML-DSA também, quando a chave dela está embutida (ou RequirePQ="1").
func Verify(msg []byte, sigB64 string) bool {
	pk, err := hex.DecodeString(PubKeyHex)
	if err != nil || len(pk) != ed25519.PublicKeySize || sigB64 == "" {
		return false
	}
	edPart, pqPart, _ := strings.Cut(strings.TrimSpace(sigB64), ".")
	s, err := base64.StdEncoding.DecodeString(edPart)
	if err != nil || len(s) != ed25519.SignatureSize || !ed25519.Verify(pk, msg, s) {
		return false
	}
	b, err := hex.DecodeString(PubKeyPQHex)
	if err != nil || len(b) == 0 {
		return RequirePQ != "1"
	}
	pq, err := mldsa.NewPublicKey(mldsa.MLDSA65(), b)
	if err != nil {
		return false
	}
	if pqPart == "" {
		return RequirePQ != "1"
	}
	ps, err := base64.StdEncoding.DecodeString(pqPart)
	return err == nil && mldsa.Verify(pq, msg, ps, nil) == nil
}

// Criar a chave ML-DSA (uma vez; nunca sobrescrever — use os.O_EXCL ao gravar a semente):
//   seed := make([]byte, 32); rand.Read(seed); sk, _ := mldsa.NewPrivateKey(mldsa.MLDSA65(), seed)
//   pública: hex.EncodeToString(sk.PublicKey().Bytes())
