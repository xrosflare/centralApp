---
data: 2026-12-25
area: git
arquivos: [frontend/src/App.tsx, frontend/src/pages/LoginPage.tsx]
status: ativa
---

# Testar um commit intermediário com `git stash` deu conflito

**Sintoma:** para conferir se um commit intermediário compilava, as mudanças
foram guardadas com `git stash` e a árvore voltou àquele commit. No
`git stash pop`, deu conflito em `App.tsx` e `LoginPage.tsx`.

**Causa:** o stash tinha mudanças nos mesmos arquivos que a volta ao commit
alterou.

**Correção:** os arquivos foram restaurados das cópias de segurança e
conferidos byte a byte contra o stash antes do `git stash drop`.

**Como evitar:** não mexa na árvore de trabalho para testar outro commit. Use
`git worktree add <pasta-temporária> <commit>` e `git worktree remove` no fim.
Se ligar o `node_modules` à pasta temporária com uma junção, crie-a com
`MSYS_NO_PATHCONV=1 cmd /c mklink /J "<junção>" "<node_modules>"` e remova-a
com `MSYS_NO_PATHCONV=1 cmd /c rmdir "<junção>"`, nunca com `rm -rf`, que pode
apagar o conteúdo do `node_modules` original (veja
[ferramentas-git-bash-converte-barras.md](ferramentas-git-bash-converte-barras.md)).

**Ocorrências:** 2026-12-25 (conferência de commits intermediários).
