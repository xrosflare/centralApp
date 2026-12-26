---
data: 2026-12-26
area: testes
arquivos: [frontend/src/auth/options.ts, frontend/src/auth/ContinueLogin.test.tsx]
status: ativa
---

# O botão "Criar conta" não aparecia, mesmo com a API falsa dizendo que sim

**Sintoma:** um teste novo do `LoginPage` respondia `signupEnabled: true` e não
achava o link "Criar conta". Sozinho, passava.

**Causa:** `useAuthOptions` busca as opções uma vez por carregamento da página e
guarda no módulo. Os testes de um mesmo arquivo dividem o módulo: vale a resposta
do primeiro teste (`false`), e a API falsa dos outros nem é chamada.

**Correção:** os testes que precisam do cadastro aberto ficaram num arquivo
próprio, em que todos respondem a mesma coisa.

**Como evitar:** código que guarda estado no módulo dá ao arquivo de teste um
valor só. Use uma resposta por arquivo (o Vitest isola os arquivos).

**Ocorrências:** 2026-12-26 (telas do login único).
