---
data: 2026-12-27
area: backend
arquivos: [backend/src/oidc/central-sessions.service.ts, backend/src/oidc/oidc-provider.service.ts, backend/test/oidc.e2e-spec.ts]
status: ativa
---

# Gravação feita depois da resposta reabriu uma sessão vencida

**Sintoma:** no CI, "sessão vencida por falta de uso é avisada na varredura" falhou com
`expected 400 "Bad Request", got 200 "OK"` num job e passou no outro, com o mesmo código.

**Causa:** ao entregar um token, a Central registra o uso da sessão
(`grant.success` → `touchByUid`) sem segurar a resposta. O teste vencia a sessão logo em
seguida, e o registro atrasado gravava `last_active_at = now()` por cima. O defeito era do
app, não só do teste: registrar uso reabria uma sessão que já tinha vencido.

**Correção:** o `UPDATE` do `touchByUid` só vale para sessão ainda dentro do
`SESSION_IDLE_TTL`. O teste novo chama o registro depois do vencimento, sem depender do
tempo.

**Como evitar:** o que é gravado sem `await` pode chegar em qualquer ordem: ponha a
condição dentro do próprio `UPDATE`. Se um teste ora passa, ora falha, procure o que
continua rodando depois da resposta antes de repetir o CI.

**Ocorrências:** 2026-12-27 (CI da branch `feat/rede-local`).
