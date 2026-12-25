---
data: 2026-12-25
area: frontend
arquivos: [frontend/src/components/SystemPort.tsx, frontend/src/components/SystemSocket.tsx]
status: ativa
---

# Classe inexistente no CSS Module vira `undefined` sem aviso

**Sintoma:** `SystemPort.tsx` usava `styles.placeholder`, que não existia no
`SystemPort.module.css`. O estilo simplesmente não aparecia, sem erro de
TypeScript, lint ou build.

**Causa:** os CSS Modules do Vite não tipam as classes: `styles.qualquerCoisa`
é `undefined`, e o React omite o atributo.

**Correção:** a referência foi removida. O estado vazio do soquete fica no
`SystemSocket` (prop `placeholder`, classe no `SystemSocket.module.css`).

**Como evitar:** ao usar ou renomear uma classe, confira que ela existe no
`.module.css` do próprio componente (`grep -n "\.nome" Componente.module.css`).
Ao apagar uma classe do CSS, procure os usos no `.tsx`.

**Ocorrências:** 2026-12-25 (soquete dos sistemas).
