---
data: 2026-12-25
area: frontend
arquivos: [frontend/src/lib/format.ts, frontend/src/lib/format.test.ts]
status: ativa
---

# Iniciais "C(" para nomes com pontuação

**Sintoma:** o sistema "Contabilidade (teste)" aparecia no soquete com as
iniciais "C(".

**Causa:** `initials` pegava o primeiro caractere de cada palavra, inclusive
pontuação.

**Correção:** só letras e números contam (`lib/format.ts`). Coberto por
`lib/format.test.ts`.

**Como evitar:** funções sobre nomes digitados por pessoas são testadas com
pontuação, acentos, uma palavra só e texto vazio.

**Ocorrências:** 2026-12-25 (administração de sistemas).
