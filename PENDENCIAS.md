# Pendências

O que falta na Central e foi percebido durante outras tarefas. Não é o roteiro
do produto: é o que ficou para trás, anotado para não se perder.

## Como usar

- Percebeu algo que falta enquanto fazia outra tarefa? Não desvie: anote aqui
  e siga com a tarefa. Só resolva na hora se a tarefa atual depender disso.
- Cada item diz o que falta, a área, por que importa, onde está no código e de
  onde veio (tarefa e data).
- Item resolvido sai da lista no mesmo PR que o resolve: o histórico do git
  guarda o resto.
- O que depende de uma decisão do autor fica em [Aguardando decisão](#aguardando-decisão).

## Alta

- [ ] **Login único (SSO): passos 2 a 6 do [INTEGRACAO.md](INTEGRACAO.md#o-que-falta-na-central)**
  (backend, frontend). Chaves assimétricas com JWKS, provedor OpenID Connect,
  cadastro de clientes na administração, regras de acesso e o portal. O passo
  1 (sessão revogável) já está pronto; o resto precisa estar pronto antes da
  primeira aplicação integrada. *Origem:* contrato de integração (2026-12-25).

## Média

- [ ] **Testes do backend que já existia** (testes). `SystemsService` e
  `SeedService` não têm testes unitários. O e2e (`backend/test/`) só cobre a
  autenticação: faltam o cadastro de usuários e de sistemas pela API, com 403
  para usuário comum, 400, 404, 409 e a liberação de sistemas.
  *Origem:* criação do TESTES.md (2026-12-25).
- [ ] **Testes do frontend que já existia** (testes). Já têm testes
  `lib/format`, `api/client`, `PasswordField`, `RequireAuth`, `RequireAdmin`,
  `AuthProvider`, `AppShell`, os avisos, o erro de senha no login e, nas
  telas de cadastro e de administração, o aviso de criar e excluir e o erro
  de e-mail repetido. Faltam o login que dá certo levando à página pedida, a
  tela de início, a edição nos diálogos de usuário e sistema (liberação de
  sistemas, proteções do próprio admin), o erro e o "Tentar de novo" do
  `useAdminData`, o `ThemeToggle` e o `useTheme`.
  *Origem:* criação do TESTES.md (2026-12-25).
- [ ] **Atualização automática de dependências** (infra). Configurar o
  Dependabot para o npm do `backend/` e do `frontend/`, os Dockerfiles e as
  GitHub Actions. Cada atualização vira um PR que o CI já testa.
  *Origem:* criação do CI (2026-12-25).
- [ ] **Backup do banco** (infra). Rodando de verdade na máquina do autor, o
  volume `pgdata` é a única cópia dos dados. Falta uma rotina de `pg_dump`
  periódica, com um teste de restauração documentado no README.
  *Origem:* conversa sobre rodar na própria máquina (2026-12-25).

## Baixa

- [ ] **Troca de senha pelo próprio usuário e "Esqueci minha senha"**
  (backend, frontend). Todas as rotas de `/api/users` são só de administrador
  (`backend/src/users/users.controller.ts`): o usuário só troca a senha
  pedindo ao admin. Quando houver troca de senha, ela deve encerrar as outras
  sessões do usuário (`SignInService.signOutEverywhere` e `rotateSession`), e
  cabe uma tela "onde estou conectado" com "sair dos outros dispositivos"
  (`SessionService.list` e `revoke`). *Origem:* revisão das pendências
  (2026-12-25), completada na sessão revogável (2026-12-25).
- [ ] **Entrar pelo IP da máquina na rede local** (infra, segurança). O
  cookie de sessão é `Secure`: o navegador só o aceita em `https` ou em
  `http://localhost`. Abrir por `http://192.168.x.x:8080` (outro aparelho na
  rede) faz o login responder 200 e a próxima chamada dar 401. Quando for
  preciso, sirva o site em `https` (proxy com certificado) em vez de
  desligar o `Secure`. *Origem:* sessão revogável (2026-12-25).
- [ ] **Versão do Node alinhada** (infra, docs). O README pede Node 22+, mas as
  imagens Docker e o CI usam o 24, e não há `.nvmrc` nem `engines` nos
  `package.json`. *Origem:* criação do CI (2026-12-25).
- [ ] **Testes no navegador versionados** (testes). As conferências visuais das
  telas foram feitas com roteiros do Playwright fora do repositório. Testes de
  navegador no CI pegariam regressões de layout como as registradas em
  `aprendizado/frontend-*`. *Origem:* pasta aprendizado (2026-12-25).

## Aguardando decisão

- [ ] **Deploy (CD): VPS ou servidor próprio.** Por enquanto a aplicação roda
  na máquina do autor, atualizada com `git pull` e `npm run docker:up`. Ao
  decidir, criar o workflow de deploy pronto e desligado (disparo manual mais a
  chave `DEPLOY_ENABLED`), com os segredos nos *Secrets* do GitHub.
  *Origem:* conversa sobre CI/CD (2026-12-25).
