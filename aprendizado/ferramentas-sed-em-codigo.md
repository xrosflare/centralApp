---
data: 2026-12-25
area: ferramentas
arquivos: [frontend/src/api/types.ts]
status: ativa
---

# `sed` alterou a interface errada em `types.ts`

**Sintoma:** ao acrescentar `username` à interface `User` com `sed`, o campo
entrou também em `System`.

**Causa:** o padrão do `sed` casava com as duas interfaces, que têm campos em
comum (`name`, `isActive`, `createdAt`...).

**Correção:** o campo foi removido de `System`.

**Como evitar:** em código TypeScript, edite com substituição exata e contexto
único (a ferramenta de edição), não com `sed` e padrão genérico. Depois de
qualquer edição em lote, olhe o `git diff` antes de seguir.

**Ocorrências:** 2026-12-25 (login por nome de usuário).
