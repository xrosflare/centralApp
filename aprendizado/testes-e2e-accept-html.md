---
data: 2026-12-26
area: testes
arquivos: [backend/test/oidc.e2e-spec.ts, backend/src/oidc/oidc-provider.service.ts]
status: ativa
---

# O provedor respondeu JSON onde o navegador veria uma tela

**Sintoma:** o e2e "não volta para um endereço fora do cadastro" esperava o
redirecionamento para `/problema-no-login` e recebeu 400 com um JSON.

**Causa:** o `oidc-provider` escolhe o formato do erro pelo `Accept`. Só chama o
`renderError` (que leva à tela) se o pedido aceitar `text/html`. O supertest não
manda `Accept`, então recebia a resposta feita para programas.

**Correção:** o navegador de mentira do teste manda `Accept: text/html` nas
navegações, como um navegador de verdade.

**Como evitar:** ao imitar uma navegação no e2e, mande os cabeçalhos que o
navegador manda (`Accept`, `Cookie`) e só esses.

**Ocorrências:** 2026-12-26 (provedor do login único).
