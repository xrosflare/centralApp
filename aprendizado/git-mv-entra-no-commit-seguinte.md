---
data: 2026-12-25
area: git
arquivos: [frontend/src/components/Form.module.css]
status: ativa
---

# `git mv` entra no commit seguinte, mesmo que seja de outra etapa

**Sintoma:** duas vezes, a renomeação do CSS dos formulários do frontend (feita
com `git mv`) apareceu dentro de um commit do backend.

**Causa:** o `git mv` já deixa a renomeação preparada (staged). O
`git add <arquivos da etapa> && git commit` seguinte leva junto tudo o que já
estava preparado.

**Correção:** `git reset --soft HEAD~1`, `git restore --staged` nos caminhos
da renomeação e um novo commit só com a etapa certa. A renomeação foi para o
commit do frontend.

**Como evitar:** antes de cada commit, rode `git diff --cached --stat` e
confira que só os arquivos da etapa estão preparados. Depois de um `git mv`,
faça logo o commit da renomeação ou lembre que ela ficou preparada.

**Ocorrências:** 2026-12-25 (cadastro público); 2026-12-25 (tela de administração).
