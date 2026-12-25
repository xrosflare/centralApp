---
data: 2026-12-25
area: ferramentas
arquivos: []
status: ativa
---

# Capturas de tela foram parar na raiz do repositório

**Sintoma:** depois de um roteiro do Playwright, apareceram imagens `.png` na
raiz do projeto, prontas para entrar num commit.

**Causa:** o roteiro salvava com caminho relativo, e a pasta atual era a do
projeto.

**Correção:** as imagens foram movidas para uma pasta temporária, e os roteiros
passaram a usar caminho absoluto.

**Como evitar:** roteiros de verificação (capturas, relatórios, bancos de
teste) gravam fora do repositório, com caminho absoluto numa pasta temporária.
Rode `git status` depois deles e antes de commitar.

**Ocorrências:** 2026-12-25 (verificação visual das telas).
