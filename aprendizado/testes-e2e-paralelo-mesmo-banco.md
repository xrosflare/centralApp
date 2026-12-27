---
data: 2026-12-26
area: testes
arquivos: [backend/vitest.config.e2e.ts, backend/test/session.store.e2e-spec.ts, backend/src/auth/session.store.ts]
status: ativa
---

# Arquivos e2e em paralelo podem apagar a sessão um do outro

**Sintoma:** apareceu no app Hábitos, que usa o mesmo store e o mesmo teste de
sessões da Central: o CI passou numa branch e falhou em outra com o mesmo
commit. No `session.store.e2e-spec.ts`: `AssertionError: one deleteSession()
call deleted it, the others found it gone (0 !== 1)`. Na Central ainda não
tinha falhado, mas a configuração era a mesma.

**Causa:** o Vitest roda os arquivos em paralelo, e todos usam o mesmo banco. O
contrato do `@nestjs/authentication` cria sessões com data fixa de 2023, já
vencidas para o relógio real. Cada login do `auth.e2e-spec.ts` chama
`createSession`, que apaga as sessões vencidas. Se o login cai no meio de um
caso do contrato, a sessão some. O código do app está certo: só o isolamento
dos testes falha.

**Correção:** `fileParallelism: false` no `vitest.config.e2e.ts`. No Hábitos, a
causa foi confirmada rodando o contrato com a mesma limpeza em laço no banco: 5
dos 7 casos falharam, inclusive o do CI.

**Como evitar:** arquivos e2e que dividem um banco rodam um por vez; paralelo, só
com um banco por arquivo. Falha que some ao rodar de novo tem causa: compare o
que roda ao mesmo tempo antes de repetir o CI. Usar o app no navegador durante o
e2e local (mesmo banco) pode causar a mesma falha.

**Ocorrências:** 2026-12-26 (CI do app Hábitos; corrigido aqui por prevenção).
