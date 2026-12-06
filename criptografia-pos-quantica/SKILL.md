---
name: criptografia-pos-quantica
description: Regra da casa — TODO sistema do Augusto (Patrimônio, Balanço, Midermato, Lunamar, Armazém, Vidraçaria e os próximos) nasce com criptografia pós-quântica onde ela importa — assinatura HÍBRIDA (Ed25519 + ML-DSA-65, FIPS 204) para tudo o que manda ordem a programa instalado (atualização, comando, agente, app), troca de chaves híbrida (X25519MLKEM768) no TLS, dados guardados em AES-256-GCM. Use ao criar sistema novo, ao criar chave de assinatura, agente, atualização automática, token assinado, API entre sistemas, ou quando pedirem "pós-quântica", "quântica", "ML-DSA", "ML-KEM", "trocar RSA".
---

# Criptografia pós-quântica — regra de todo sistema

**Regra (Augusto, 06/12/2026):** todo programa nosso tem chave pós-quântica. Nada de criptografia de chave pública "só clássica"
(RSA, ECDSA, Ed25519, X25519 sozinhos) em código novo, **exceto onde a lei ou o padrão externo obriga** (lista no fim).
Modelo pronto e testado: Patrimônio, ADR 0019 (`docs/adr/0019-assinatura-pos-quantica-dos-agentes.md`).

## O que usar (só o que vem pronto na linguagem; nada de biblioteca de terceiros para isso)

| Para quê | Usar | Onde já vem |
|---|---|---|
| **Assinar** ordem/atualização/token que um programa instalado obedece | **Híbrida: Ed25519 + ML-DSA-65**, as duas conferidas | Node **24.7+** (`crypto`, tipo `ml-dsa-65`); Go **1.27+** (`crypto/mldsa`) |
| **Troca de chaves** (TLS, canal próprio) | **X25519MLKEM768** (híbrida) | Go 1.24+ `crypto/tls` (padrão); Cloudflare (padrão para navegadores); Node 24 + OpenSSL 3.5 |
| Encapsular uma chave para alguém (cifrar para um destinatário) | **ML-KEM-768 + X25519** (híbrido) | Node 24.7+ (`ml-kem-768`, `MLKEM768-X25519`); Go `crypto/mlkem` |
| Dados guardados (banco, arquivos, backup) | **AES-256-GCM** (IV novo a cada gravação) | já resiste a computador quântico (Grover só divide a força por 2) |
| Senha | scrypt/argon2id | sem mudança |
| Hash de integridade | SHA-256 ou mais | sem mudança |

Por que **híbrida** e não só ML-DSA: se um dia acharem falha no algoritmo novo, a Ed25519 continua protegendo; para falsificar é
preciso quebrar AS DUAS. É o que recomendam NIST/ANSSI/BSI na transição.

## Como fazer uma assinatura híbrida (passo a passo)

1. **Chave**: a ML-DSA-65 é guardada como **semente de 32 bytes em hex** (igual à Ed25519). Criada UMA vez por comando que **nunca
   sobrescreve** (`O_EXCL`), com cópia no backup. Registre num ADR: perder ou trocar a chave = programas instalados deixam de aceitar.
2. **Assinar** (servidor, Node 24): mesmo texto canônico, duas assinaturas, **dois campos** (`sig` e `sig_pq`). Exemplo em
   `exemplos/node-assinatura-hibrida.js` (inclui o PKCS#8 da semente e o teste de que o Go aceita).
3. **Conferir** (programa instalado, Go 1.27): `Join(sig, sigPQ)` → `"ed25519.mldsa"`; `Verify` exige a Ed25519 **e**, com a chave
   ML-DSA embutida, a ML-DSA. Exemplo em `exemplos/go-sign-hibrido.go`.
4. **Texto canônico com prefixo por finalidade** (`app-control-v1\n…`, `app-manifest-v1\n…`): assinatura de um tipo nunca vale como outro.
5. **Duas fases quando já há programas instalados**: fase 1 — campo novo opcional (os antigos ignoram; os novos conferem se veio);
   fase 2 — obrigatório (`RequirePQ=1` no build) quando todos anunciarem a capacidade (ex.: `pq1` no relatório). **Sistema novo
   começa direto na fase 2.**
6. **Chave pública embutida no build** (ex.: `-ldflags "-X …PubKeyPQHex=…"`) e publicada ao lado dos arquivos (`control-pq.pub`)
   para conferência.
7. **Testes obrigatórios**: híbrida válida passa; só Ed25519 (fase 2) recusa; ML-DSA de outra chave recusa; ML-DSA corrompida
   recusa; Ed25519 errada com ML-DSA certa recusa; texto alterado recusa; prefixo de outra finalidade recusa; Node assina → Go confere.

## Onde NÃO trocar (obrigação externa) — documente como exceção
- **NF-e / NFC-e / NFS-e / PDF assinado com certificado ICP-Brasil**: RSA exigido pela SEFAZ/Receita/ICP-Brasil.
- **Passkey/WebAuthn**: algoritmos que o aparelho oferece (ES256/RS256); ainda não há PQ nos navegadores.
- **Assinatura do APK Android, Authenticode (Certum)**: o sistema operacional define.
- **SSH/WireGuard de terceiros**: use o que a ferramenta tiver de híbrido (OpenSSH 9.9+ `mlkem768x25519-sha256`; WireGuard com
  `PresharedKey` como reforço).
Quando a obrigação mudar (ICP-Brasil anunciar PQ), migre.

## Conferência rápida (checkup)
- [ ] Toda assinatura que comanda programa instalado é híbrida (Ed25519 + ML-DSA-65) e o programa confere as duas.
- [ ] Chave ML-DSA criada uma vez, nunca sobrescrita, em backup, com ADR.
- [ ] Node ≥ 24.7 / Go ≥ 1.27 no build (`engines`, `go.mod`, `FROM` do Dockerfile).
- [ ] TLS com X25519MLKEM768 onde controlamos o servidor; atrás da Cloudflare, ela já oferece.
- [ ] Dados guardados em AES-256-GCM; nada de AES-128 nem chave fraca.
- [ ] RSA/ECDSA só nas exceções acima, cada uma anotada.
