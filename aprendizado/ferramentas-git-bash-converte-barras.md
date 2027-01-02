---
data: 2026-12-25
area: ferramentas
arquivos: [.github/workflows/ci.yml]
status: ativa
---

# O Git Bash troca opções com barra por caminhos

**Sintoma:** ao conferir commits intermediários numa `git worktree`,
`cmd //c mklink /J <junção> <node_modules>` respondeu `Opção inválida`, a
junção não foi criada e o `npx tsc` da pasta temporária não achou o
TypeScript (o `npx` chegou a oferecer baixar o `oxlint`). Antes, o
`actionlint` em Docker com `-w /repo` também recebeu um caminho trocado.

**Causa:** o Git Bash (MSYS) converte argumentos que começam com `/` em
caminhos do Windows antes de chamar um programa do Windows. `/J` virou um
caminho, e o `mklink` não reconheceu a opção. O mesmo acontece com `/c`,
`/d` e caminhos de dentro de containers.

**Correção:** `MSYS_NO_PATHCONV=1 cmd /c mklink /J "<junção>" "<destino>"`,
com os dois caminhos já no formato do Windows (`cygpath -w`). A remoção da
junção segue a mesma forma: `MSYS_NO_PATHCONV=1 cmd /c rmdir "<junção>"`.
No Docker, `MSYS_NO_PATHCONV=1` e `$(pwd -W)` para montar a pasta. O `git show
<branch>:.github/...` também precisa dele: os dois-pontos seguidos de ponto viram `;` e
`\`, e o git diz `unknown revision`. O `docker run --tmpfs /var/lib/...` também: `invalid mount
path: 'C'`.

**Como evitar:** ao passar opções com barra (`/J`, `/c`) ou caminhos de
Linux para programas do Windows ou do Docker pelo Git Bash, prefixe o comando
com `MSYS_NO_PATHCONV=1`. Use `npx --no-install` em pastas temporárias: se a
ferramenta não estiver lá, o comando falha em vez de baixar outra versão.

**Ocorrências:** 2026-12-25 (actionlint do CI; junção do `node_modules` na
conferência dos commits dos avisos); 2027-01-02 (`git show` na cópia de segurança;
`--tmpfs` do banco descartável).
