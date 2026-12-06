# Origem

Escrita em 06/12/2026 a partir da implementação do Patrimônio (ADR 0019: assinatura híbrida Ed25519 + ML-DSA-65 dos agentes),
por pedido do Augusto: "coloca a instrução na pasta de skills que todo programa deve ter chave pós-quântica".
Padrões: FIPS 203 (ML-KEM), FIPS 204 (ML-DSA). Implementações usadas: Node.js 24 `crypto` (ML-DSA/ML-KEM nativos, OpenSSL 3.5) e
Go 1.27 `crypto/mldsa` / `crypto/mlkem` (biblioteca padrão). Nenhum código de terceiros copiado.
