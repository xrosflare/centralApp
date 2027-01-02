# Central App: instruções para o Claude

Portal que reúne os demais projetos do autor: o usuário faz login uma vez e vê
os apps que pode acessar. Responda e escreva textos de interface em
**português do Brasil**.

## Estrutura

- `backend/`: API NestJS 12 (ESM), TypeORM e PostgreSQL. Convenções específicas
  do Nest estão em [backend/AGENTS.md](backend/AGENTS.md); as skills oficiais do
  Nest ficam em `backend/.claude/skills`.
- `frontend/`: React 19, Vite e React Router, com CSS Modules.
- `database/`: imagem do PostgreSQL (Dockerfile e scripts de inicialização).
  `database/backup/`: a cópia diária do banco.
- Raiz: `docker-compose.yml` (db, backend, frontend), `.env.example` e scripts
  no `package.json`.
- `.github/workflows/ci.yml`: CI no GitHub Actions (lint, testes, e2e, build e
  teste de fumaça das imagens Docker) em todo push e PR. Detalhes no
  [TESTES.md](TESTES.md#integração-contínua).

## Comandos

```bash
npm run setup                 # instala dependências dos dois projetos
npm run db:up                 # só o PostgreSQL, para desenvolvimento local
npm run dev:backend           # API em http://localhost:3000/api
npm run dev:frontend          # site em http://localhost:5173 (proxy de /api)
npm run docker:up             # tudo em containers -> http://localhost:8080
npm test                      # testes unitários do backend e do frontend
npm run test:e2e              # e2e do backend (precisa do banco rodando)
npm run lint && npm run build # antes de considerar uma tarefa pronta
```

## Testes

Toda funcionalidade nova ou correção vem com testes no backend e no frontend,
conforme o que mudou: sem teste, a tarefa não está pronta. As regras completas
(ferramentas, o que testar em cada tipo de mudança, checklist antes do PR)
estão em [TESTES.md](TESTES.md), importado aqui:

@TESTES.md

## Aprendizado

Sempre que um teste falhar sem ser de propósito, algum comando quebrar ou uma
suposição se mostrar errada, registre a lição num arquivo novo em
`aprendizado/` antes de dar a tarefa como pronta: causa, correção e como
evitar. Se a causa já estiver registrada, atualize a lição existente. Como
escrever: [aprendizado/README.md](aprendizado/README.md).

Antes de mexer numa área, siga as regras do índice abaixo e abra a lição que
tocar no que vai mudar. Só o índice fica sempre no contexto:

@aprendizado/INDICE.md

## Pendências

Percebeu algo que falta durante outra tarefa? Não desvie nem resolva por conta
própria: anote em [PENDENCIAS.md](PENDENCIAS.md) (o que falta, onde, por que
importa e de onde veio) e siga a tarefa. No resumo, diga o que anotou. Ao
resolver um item, tire-o da lista no mesmo PR.

## Regras do backend

- Toda rota passa pelo guard global de autenticação. Abra uma rota com
  `@Public()` e declare quem pode usá-la com `@Can(AdminPolicy, 'manage')` ou
  `@Can.Anyone()`: rota sem declaração responde 403.
- Valide entradas com schemas Zod (`*.schemas.ts`) via `@Body({ schema })` e
  `@Param('id', { schema: idParam })`.
- Nunca devolva entidades: mapeie para um tipo de resposta (`to*Response`).
  O hash da senha nunca sai do `UsersService`.
- Schema do banco muda só por migration:
  `cd backend && npm run migration:generate -- src/database/migrations/NomeDaMudanca`.
  Nunca ligue `synchronize`. Leia o SQL gerado antes de commitar.
- Atualize com `repo.update()`/`repo.delete()` checando `affected` (não
  `save()` de entidade carregada) e converta violações de constraint em
  409/400 (`database/pg-errors.ts`).
- Imports relativos terminam em `.js`; testes usam Vitest (`vi.fn()`).

## Regras do frontend

- Chamadas à API passam por `src/api/client.ts`; a sessão fica em `src/auth/`.
- Use os tokens de `src/index.css` (cores, escala tipográfica, raios). A
  identidade é um painel de comutação em aço claro e azul-marinho, com luzes
  de status. Fonte única: Archivo variável (eixo de largura).
- Cores de status, iguais em qualquer lugar: **verde neon** (`--ok`) é tudo
  certo (sucesso, ativo, selecionado, ligado, aba atual); **âmbar**
  (`--attention`) é atenção ou instabilidade (espera longa, sessão
  encerrada, a linha de atividade do cabeçalho); **vermelho** (`--danger`,
  `--danger-on-chrome`) é erro. Sobre a superfície clara, aros e sublinhados
  verdes usam `--ok-mark`, porque o neon some no fundo claro.
- O nome na tela, "Central dos Seus Apps", vem de `src/lib/appName.ts`; o `index.html` o
  repete. Nas frases, use a forma curta: "a Central".
- Na tela, nas mensagens da API e na documentação, diga **app**, nunca "sistema". No código
  continua `System` (`/api/systems`, tabela `systems`), e a administração fica em
  `/admin/apps` (`/admin/sistemas` só redireciona).
- O fundo da tela de entrada é a colagem de `components/Collage.tsx`, com fotos fixas: quem
  ainda não entrou não pode descobrir por ela quais apps estão cadastrados. App novo e de
  verdade ganha uma foto ali, só de uso livre, com a origem no README. Atrás do nome e da
  frase ficam as fotos de textura; as que têm assunto, no meio.
- Há modo escuro (`:root[data-theme='dark']` redefine os tokens). Nada de cor
  fixa em CSS de componente: use as variáveis. Cabeçalho e lado da marca usam
  `--chrome`/`--on-chrome`, escuros nos dois temas. O tema fica em
  `src/theme/useTheme.ts`, e o script do `index.html` aplica antes da
  primeira pintura (mantenha os dois com a mesma regra).
- URLs vindas da API só viram link se forem http/https (`safeHost` em
  `src/lib/format.ts`).
- Telas de quem está logado ficam dentro do `AppShell` (cabeçalho). A
  administração mora em `src/pages/admin/`, atrás do `RequireAdmin`, que é só
  conveniência: quem barra de verdade é a API (403).
- Diálogos usam `components/Dialog.tsx` (`<dialog>` nativo: foco preso, Esc
  fecha, foco volta a quem abriu). Campos reutilizam `components/Form.module.css`
  e `PasswordField`.
- Resposta visual: toda ação (criar, salvar, excluir, sair, criar conta)
  passa por `toast.action(promessa, { loading, success, error })` de
  `useToast()` (`src/toast/`). Se passar de 1 s, aparece o aviso âmbar de
  espera, e o mesmo aviso vira verde ou vermelho no fim; rápida, mostra só o
  resultado. Use `failure('Não foi possível …')` de `src/toast/failure.ts` no
  `error`: ele mostra o motivo da API e deixa o 401 com o aviso âmbar de
  sessão encerrada. Erro de formulário aparece ao lado do campo **e** num
  aviso vermelho (no login também). O botão em andamento fica desabilitado e
  diz o que está fazendo ("Salvando…"). A linha âmbar do cabeçalho
  (`useApiBusy`) mostra chamadas lentas sozinha.
- Os avisos ficam no canto superior direito, logo abaixo do cabeçalho (o
  `AppShell` publica a borda dele em `--header-bottom`), na camada do topo
  (popover), por cima de diálogos abertos. Entram deslizando e a lâmpada
  pisca duas vezes; com `prefers-reduced-motion`, só aparecem.
- Mantenha responsivo, com foco visível por teclado e `prefers-reduced-motion`.

## Contas e login

- Login por `login` (usuário **ou** e-mail, minúsculo) e `password`. O
  `username` é opcional e único (`uq_users_username`).
- Com `SEED_DEV_USERS=true`, o `SeedService` garante a cada start as contas de
  `src/users/dev-users.ts`: `admin`/`admin`, `testerA`/`12345` e
  `testerB`/`12345`. Use-as para testar localmente; não peça credenciais.
- Essas senhas fracas furam a política de senha de propósito. A política forte
  (`passwordSchema`) continua valendo para quem é criado pela API: não a
  afrouxe.
- `src/config/env.ts` recusa `NODE_ENV=production` com `SEED_DEV_USERS=true`.
  Mantenha essa trava.
- A sessão fica no servidor: cookie `HttpOnly` `__Host-central_sid`
  (`SessionAuth`, `TypeOrmSessionStore`, tabela `sessions`). Sair é
  `POST /api/auth/logout`, e os prazos vêm de `SESSION_IDLE_TTL` e
  `SESSION_ABSOLUTE_TTL`. Não volte a guardar token no navegador nem a aceitar
  `Authorization: Bearer`. A proteção contra CSRF (`enableCsrfProtection`) e o
  `session.trustedOrigins` usam a mesma lista do CORS (`CORS_ORIGINS`).
- Cadastro público (`POST /api/auth/signup`, tela `/criar-conta`) só com
  `SIGNUP_ENABLED=true`. O `signupSchema` aceita apenas nome, usuário, e-mail e
  senha, e o `AuthService` força `role: 'user'`: nunca deixe o corpo escolher
  papel, status ou sistemas. O front pergunta em `GET /api/auth/options` se
  mostra o botão.

## Integração de aplicações (login único)

A Central também é o login das outras aplicações do autor: elas não têm login
próprio, entram pela Central (OpenID Connect) e saem junto quando a sessão dela
acaba. O contrato, e onde fica cada parte, está em
[INTEGRACAO.md](INTEGRACAO.md).

- Ao mexer em login, sessão, tokens ou cadastro de sistemas, leia o contrato
  antes e não o quebre. Se precisar mudá-lo, atualize o `INTEGRACAO.md` no
  mesmo PR.
- Ao criar uma aplicação que será apontada pela Central, siga a seção "O que
  cada aplicação integrada precisa ter".
- Sistemas do tipo link só abrem a URL e não têm `client_id`.
- O protocolo é da biblioteca `oidc-provider`: configure-a em
  `src/oidc/oidc-provider.service.ts`, nunca escreva um endpoint dele à mão.
- `POST /api/oidc/accounts/missing` é nosso, fora do protocolo: diz a um app integrado
  (`ClientGuard`) quais contas foram excluídas. Com essa resposta, ele apaga dados: conta
  desativada ou sem acesso nunca pode entrar nela.
- Tudo o que o provedor guarda (`oidc.store.ts`) está preso à sessão da Central
  e só vale enquanto ela valer. O id vai para o banco como hash.
- Mudou quem pode entrar (saída, usuário, liberação, sistema)? Chame
  `AccessChanges.changed()` no fim da operação: é o que dispara o aviso de saída.
- O segredo de um sistema aparece uma vez, na resposta que o criou. Não o
  devolva em outra rota nem o escreva em log.
- `?continuar=` (login, cadastro e `/sem-acesso`) só aceita
  `/api/oidc/interaction/<id>` (`src/auth/continue.ts`): não o abra para outros
  destinos.

## Portas e nomes reservados

A Central ocupa **sempre** estes recursos na máquina do autor. Nenhuma outra
aplicação os usa, e eles não mudam:

| Recurso | Reservado para a Central |
| --- | --- |
| Portas | 8080 (site), 3000 (API), 5432 (PostgreSQL), 5173 (Vite, com `strictPort`), 8443 (https na rede local) |
| Docker | projeto `centralapp` (fixo no `docker-compose.yml`); containers `central-app-db`, `central-app-backup`, `central-app-backend` e `central-app-frontend`; volume `centralapp_pgdata` |
| Banco | `central_app`, usuário `central` |

Ao ajudar a criar outra aplicação, escolha a próxima faixa livre de portas e
os nomes pela regra do [INTEGRACAO.md](INTEGRACAO.md#portas-e-nomes-de-cada-aplicação)
e registre a aplicação na tabela de lá, no mesmo dia.

## Rede local (`LAN_HOST`)

- Com `LAN_HOST` no `.env` da raiz, o nginx atende também em `https://<LAN_HOST>:8443`,
  para abrir a Central em outro aparelho. Passo a passo no README, "Abrir em outro
  aparelho"; login único pela rede no [INTEGRACAO.md](INTEGRACAO.md#pela-rede-local).
- `frontend/lan-https.sh` cria o certificado quando o container sobe. O arquivo é igual na
  Central, no Hábitos e no Minha Coleção: mudou aqui, mude nos três.
- O certificado raiz vale só para `localhost` e redes domésticas (`nameConstraints`), e a
  chave dele nunca chega ao backend, que recebe apenas a pasta `public`.
- Na rede aparece só o site: banco e API ficam presos a `127.0.0.1` na compose.
- O aviso de saída (`localFetch`) alcança o próprio `LAN_HOST`, e só ele: os outros
  endereços internos continuam recusados.
- Não troque o `$host` do nginx por `$http_host`: sem a porta, a proteção contra CSRF
  recusa um site que aponte o próprio nome para este computador.

## Cópia de segurança (`database/backup/`)

- O banco em uso tem dados de verdade. Nunca rode `docker compose down -v` nele, e teste
  numa cópia separada (`docker compose -p`, com outras portas, outros nomes de container e
  outro `BACKUP_DIR`).
- O serviço `backup` faz uma cópia por dia em `BACKUP_DIR` e só dá o nome definitivo depois
  de abri-la num PostgreSQL descartável.
- A pasta é igual na Central, no Hábitos e no Minha Coleção: mudou aqui, mude nos três. O que
  é de um app só vem das variáveis do Compose.
- Só apaga cópia com o nome exato de uma diária, e nunca a primeira do mês.
- Tabela nova com token ou segredo entra em `BACKUP_SKIP_DATA`.
- Os outros apps ligam os dados ao id do usuário daqui (`sub`): perder a tabela `users` deixa
  os dados deles sem dono.
- Subiu a versão do PostgreSQL? Mude os dois `Dockerfile` juntos.

## Variáveis de ambiente

Ao criar ou mudar uma variável, atualize **todos** estes lugares:

1. `backend/src/config/env.ts` (schema validado na inicialização);
2. `backend/.env.example` e `.env.example` da raiz, com um comentário dizendo o
   que é, se é obrigatória, um exemplo e como gerar quando for segredo;
3. `docker-compose.yml` (bloco `environment` do serviço);
4. `.github/workflows/ci.yml`, se o e2e ou o teste de fumaça precisarem dela.

Arquivos `.env` nunca são commitados nem lidos para dentro de imagens Docker.

## Commits e pull requests

- Branches: `main` é produção e `develop` junta o que está pronto. Crie
  `feat/*` ou `fix/*` a partir de `develop` e abra PR para `develop`.
- Commits pequenos, um por etapa lógica, no formato Conventional Commits com
  descrição em português: `feat(backend): ...`, `fix(frontend): ...`,
  `docs: ...`, `build: ...`, `test: ...`, `chore: ...`.
- **Não adicione linhas de co-autoria** (`Co-Authored-By`) nem assinaturas
  "Generated with ..." em commits e PRs.
- Só faça commit ou push quando a pessoa pedir.
