'use strict';
// Assinatura HÍBRIDA (Ed25519 + ML-DSA-65) no servidor — Node 24.7+ (ML-DSA nativo no crypto). Sem biblioteca de terceiros.
// Origem: Patrimônio, monitor.js (ADR 0019, 06/12/2026). Conferido: a assinatura ML-DSA do Node é aceita pelo Go 1.27 (crypto/mldsa).
//   node node-assinatura-hibrida.js        → mostra um exemplo e confere as duas assinaturas
const crypto = require('crypto');

// As duas chaves são guardadas como SEMENTE de 32 bytes em hex (arquivo com chmod 600, criado uma vez, nunca sobrescrito).
// PKCS#8 montado a partir da semente:
const edFromSeed = hex => crypto.createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.from(hex, 'hex')]), format: 'der', type: 'pkcs8' });
// ML-DSA-65: OID 2.16.840.1.101.3.4.3.18 + [0] OCTET STRING de 32 bytes (forma "só semente" do FIPS 204 / RFC 9881)
const pqFromSeed = hex => crypto.createPrivateKey({ key: Buffer.concat([Buffer.from('3034020100300b060960864801650304031204228020', 'hex'), Buffer.from(hex, 'hex')]), format: 'der', type: 'pkcs8' });

// texto canônico com PREFIXO por finalidade (assinatura de um tipo nunca vale como outro)
const canon = (finalidade, texto) => Buffer.from(`${finalidade}-v1\n${texto}`);

function assinar(edKey, pqKey, finalidade, texto) {
  const msg = canon(finalidade, texto);
  return { sig: crypto.sign(null, msg, edKey).toString('base64'), sig_pq: crypto.sign(null, msg, pqKey).toString('base64') }; // dois campos
}
function conferir(edPub, pqPub, finalidade, texto, { sig, sig_pq }, exigirPQ = true) {
  const msg = canon(finalidade, texto);
  const ed = crypto.verify(null, msg, edPub, Buffer.from(String(sig || ''), 'base64'));
  if (!ed) return false;
  if (!sig_pq) return !exigirPQ; // fase 1 (programas antigos no caminho) aceita sem; sistema novo: exigirPQ = true
  try { return crypto.verify(null, msg, pqPub, Buffer.from(sig_pq, 'base64')); } catch { return false; }
}

if (require.main === module) {
  const edSeed = crypto.randomBytes(32).toString('hex'), pqSeed = crypto.randomBytes(32).toString('hex');
  const edKey = edFromSeed(edSeed), pqKey = pqFromSeed(pqSeed), edPub = crypto.createPublicKey(edKey), pqPub = crypto.createPublicKey(pqKey);
  const pqPubHex = Buffer.from(pqPub.export({ format: 'jwk' }).pub, 'base64url').toString('hex'); // 1952 bytes: vai embutida no programa
  const s = assinar(edKey, pqKey, 'app-control', '{"acao":"atualizar"}');
  console.log({ tipo: pqKey.asymmetricKeyType, pub_pq_bytes: pqPubHex.length / 2, sig_pq_bytes: Buffer.from(s.sig_pq, 'base64').length,
    valida: conferir(edPub, pqPub, 'app-control', '{"acao":"atualizar"}', s),
    alterada: conferir(edPub, pqPub, 'app-control', '{"acao":"apagar"}', s),
    outra_finalidade: conferir(edPub, pqPub, 'app-manifest', '{"acao":"atualizar"}', s),
    sem_pq_exigindo: conferir(edPub, pqPub, 'app-control', '{"acao":"atualizar"}', { sig: s.sig }) });
}
module.exports = { edFromSeed, pqFromSeed, assinar, conferir };
