# Índice de aprendizado

Uma regra por linha. Abra a lição (em `aprendizado/`) quando a tarefa mexer
naquela área. Como registrar uma nova: [README.md](README.md).

## Backend

- [Gravação depois da resposta](backend-gravacao-depois-da-resposta.md): o que é gravado sem `await` pode chegar atrasado; a condição (ex.: sessão ainda válida) fica dentro do próprio `UPDATE`.

## Frontend

- [Ref lido no render (Dialog)](frontend-oxlint-refs-no-render.md): valor que o render usa ou passa aos filhos vem de estado ou callback ref, nunca de `useRef`.
- [Classe inexistente no CSS Module](frontend-css-modules-classe-inexistente.md): `styles.x` sem a classe no `.module.css` vira `undefined` sem aviso; confira a classe ao usar, renomear ou apagar.
- [Largura em % quebrou a barra de busca](frontend-css-largura-percentual.md): em barra flex com quebra, use largura em `rem` com `max-width: 100%`, não porcentagem.
- [Telas em 280 e 320 px](frontend-telas-de-280px.md): para poder encolher, use `minmax(0, 1fr)`, `min-width: 0`, `flex-wrap` e `min-height`; bloco que rola leva `position: relative`; meça a partir de 280 px e olhe a foto.
- [Sombra que não acompanha o texto](frontend-sombra-atras-do-texto.md): sombra atrás de texto sobre foto se mede pelo texto, não em % da altura; confira o contraste em janela baixa.
- [Olho nativo de senha no Edge](frontend-edge-olho-nativo-senha.md): campo de senha usa o `PasswordField`, que esconde o `::-ms-reveal`; confira telas novas no Edge.
- [O jsdom não abre `<dialog>`](frontend-jsdom-dialog.md): testes que abrem diálogo dependem do polyfill do `test/setup.ts`; foco preso e Esc só no navegador.
- [O jsdom esconde `popover`](frontend-jsdom-popover.md): o jsdom fecha `[popover]` com `display: none` mas não tem `showPopover`; ponha o atributo só quando o navegador sabe abrir.
- [Espaço dentro do texto oculto](frontend-nome-acessivel-espaco.md): em `Editar <span visually-hidden>nome</span>`, o espaço fica fora do `span`.
- [Iniciais com pontuação](frontend-iniciais-com-pontuacao.md): funções sobre nomes digitados são testadas com pontuação, acentos, uma palavra só e texto vazio.

## Testes e banco

- [e2e em paralelo no mesmo banco](testes-e2e-paralelo-mesmo-banco.md): arquivos que dividem o banco rodam um por vez; teste que ora passa, ora falha com o mesmo código é interferência, não azar.
- [Navegação imitada sem `Accept`](testes-e2e-accept-html.md): no e2e, a navegação falsa manda `Accept: text/html`; sem ele, o provedor de login responde JSON em vez de levar à tela.
- [Limite de login no roteiro dos navegadores](testes-limite-de-login-no-roteiro.md): rodadas seguidas esbarram no 429; reinicie a API da pilha de teste, não afrouxe o limite.
- [Opções de login guardadas no módulo](testes-opcoes-de-login-em-cache.md): `useAuthOptions` vale para o arquivo de teste inteiro; cadastro aberto e fechado ficam em arquivos diferentes.

## Git e ferramentas

- [`git mv` entrou no commit errado](git-mv-entra-no-commit-seguinte.md): antes de cada commit, `git diff --cached --stat` e só os arquivos da etapa.
- [Conflito ao testar commit antigo com stash](git-testar-commit-antigo-sem-stash.md): teste outro commit numa `git worktree`, sem mexer na árvore de trabalho; junção de `node_modules` sai com `rmdir`, nunca `rm -rf`.
- [`sed` mudou a interface errada](ferramentas-sed-em-codigo.md): em TypeScript, edite com substituição exata e contexto único, e veja o `git diff` antes de seguir.
- [Python gravou CRLF no Windows](ferramentas-python-crlf-no-windows.md): script Python grava com `newline='\n'`; confira com `git ls-files --eol`.
- [O Git Bash troca `/J` por caminho](ferramentas-git-bash-converte-barras.md): opções com barra e caminhos de Linux para programas do Windows ou Docker vão com `MSYS_NO_PATHCONV=1`; em pasta temporária, `npx --no-install`.
- [Capturas de tela na raiz do repositório](ferramentas-arquivos-de-verificacao-no-repo.md): roteiros de verificação gravam fora do repositório; rode `git status` depois deles.
- [`curl` do Windows e certificado próprio](ferramentas-curl-do-windows-certificado-proprio.md): no Git Bash, teste o https da rede local com `--ssl-no-revoke`; certificados se comparam pela impressão digital, não pelo texto.
