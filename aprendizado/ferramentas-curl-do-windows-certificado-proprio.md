---
data: 2026-12-27
area: ferramentas
arquivos: [frontend/lan-https.sh, .github/workflows/ci.yml]
status: ativa
---

# O `curl` do Windows recusa o certificado local mesmo com `--cacert`

**Sintoma:** `curl --cacert ca.crt https://<IP>` falhava com "the revocation status is
unknown", como se o certificado raiz estivesse errado. Ele estava certo.

**Causa:** o `curl` do Git Bash usa a conferência do Windows (Schannel), que tenta
consultar se o certificado foi revogado. O nosso não publica essa lista.

**Correção:** `--ssl-no-revoke`, só nos testes feitos no Windows. No CI (Linux) não é
preciso, e a opção nem deve entrar no `ci.yml`.

**Como evitar:** antes de mexer no certificado, repita o teste com o `openssl verify` ou
com o Node. E não compare certificados pelo texto do PEM, que volta com outra
formatação: use a impressão digital (`fingerprint256`).

**Ocorrências:** 2026-12-27 (acesso pela rede local).
