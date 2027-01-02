# Central App

[![CI](https://github.com/xrosflare/centralApp/actions/workflows/ci.yml/badge.svg)](https://github.com/xrosflare/centralApp/actions/workflows/ci.yml)

Portal que reúne os demais projetos: o usuário entra uma vez e vê os apps
que pode acessar, com um clique para abrir cada um. Na tela, o nome é **Central dos
Seus Apps**.

| Pasta       | O que é                                                          |
| ----------- | ---------------------------------------------------------------- |
| `backend/`  | API em NestJS 12 + TypeORM + PostgreSQL (com `Dockerfile`)       |
| `frontend/` | React 19 + Vite + React Router, servido por nginx no Docker      |
| `database/` | Imagem do PostgreSQL e a cópia diária do banco (`backup/`)       |
| raiz        | `docker-compose.yml`, `.env.example` e scripts dos dois projetos |

## Como rodar

Os arquivos `.env.example` já vêm prontos para rodar no seu computador: basta
copiar. Ao iniciar, a API aplica as migrations e cria as contas de
desenvolvimento.

| Usuário   | Senha   | Perfil        | E-mail                  |
| --------- | ------- | ------------- | ----------------------- |
| `admin`   | `admin` | administrador | `admin@central.local`   |
| `testerA` | `12345` | usuário comum | `testera@central.local` |
| `testerB` | `12345` | usuário comum | `testerb@central.local` |

O login aceita o usuário ou o e-mail, sem diferenciar maiúsculas. Essas contas
existem só com `SEED_DEV_USERS=true` e são restauradas a cada inicialização
(senha, perfil e status voltam ao padrão). Para publicar num servidor, veja
[Produção](#produção).

Quem preferir uma conta própria usa **Criar conta**, na tela de login
(`SIGNUP_ENABLED=true`, já ligado nos `.env.example`). A conta nasce como
usuário comum e sem apps: um administrador libera os que ela vai usar.

As fotos da tela de entrada lembram os apps da Central e vêm com o projeto. Todas são de
uso livre (CC0):

| Foto | App | Origem |
| --- | --- | --- |
| Poltronas de cinema | Minha Coleção | [rawpixel](https://www.rawpixel.com/image/5921030/photo-image-background-public-domain-red) |
| Disco de animação (fenacistoscópio) | Minha Coleção | [rawpixel](https://www.rawpixel.com/image/7665479/phenakistoscope-3g07690u) |
| Lombadas de livros | Minha Coleção | [rawpixel](https://www.rawpixel.com/image/5904487/photo-image-book-public-domain-black) |
| Tênis de corrida | Hábitos | [JESHOOTS.com, no StockSnap](https://stocksnap.io/photo/running-shoes-645GI8G1W4) |

O interruptor **Modo escuro** fica no login e no cabeçalho. Sem escolha salva,
o site segue o tema do sistema operacional.

### Administração

Quem é administrador vê **Administração** no cabeçalho (`/admin`):

- **Usuários**: cria, edita, desativa e exclui contas, troca o perfil e liga
  os apps que cada pessoa pode abrir;
- **Apps**: cadastra os atalhos da tela inicial (nome, endereço,
  descrição e ícone), com prévia de como vão aparecer, e mostra quantas
  pessoas têm acesso a cada um. Em **Editar**, liga o login único de um app
  integrado e gera as credenciais dele.

Por segurança, o administrador não consegue rebaixar, desativar nem excluir a
própria conta.

### Opção 1: tudo em containers (só precisa do Docker)

```bash
cp .env.example .env     # os valores de exemplo funcionam localmente
npm run docker:up        # ou: docker compose up -d --build
```

Acesse http://localhost:8080. O nginx do frontend serve o site e encaminha
`/api` e o login único (`/oidc` e `/.well-known/openid-configuration`) para o
container da API; o banco fica num volume (`pgdata`), então os
dados sobrevivem a `docker compose down`. Para apagar tudo, inclusive os dados:
`docker compose down -v`. Há uma [cópia por dia](#cópia-de-segurança) fora do volume.

### Opção 2: desenvolvimento local (Node.js 22+ e Docker)

```bash
npm run setup            # instala as dependências do backend e do frontend
cp backend/.env.example backend/.env   # os valores de exemplo funcionam localmente
npm run db:up            # sobe só o PostgreSQL (porta 5432)

npm run dev:backend      # API em http://localhost:3000/api (recarrega ao salvar)
npm run dev:frontend     # em outro terminal: http://localhost:5173
```

Em desenvolvimento, o Vite encaminha `/api` e o login único para a porta 3000.
Para usar o login único assim, ponha `OIDC_ISSUER=http://localhost:5173` no
`backend/.env`: é o endereço que o navegador e as aplicações usam.

### Abrir em outro aparelho (rede local)

Para usar a Central no celular ou em outro computador da mesma rede, com tudo em
containers (opção 1):

1. Descubra o IP deste computador (no Windows, `ipconfig`, "Endereço IPv4"), ponha em
   `LAN_HOST` no `.env` e rode `docker compose up -d`.
2. No outro aparelho, abra `http://<IP>:8080/certificado.crt` e instale o
   certificado. É uma vez por aparelho, e vale para todos os apps desta máquina:
   - **iPhone e iPad** (pelo Safari): Ajustes → Perfil Baixado → Instalar, em até 8
     minutos; depois Ajustes → Geral → Sobre → Certificados Confiáveis → ligue "Apps
     locais".
   - **Android:** Configurações → Segurança → Criptografia e credenciais → Instalar um
     certificado → Certificado de CA. O caminho muda um pouco entre as marcas.
   - **Windows:** abra o arquivo → Instalar Certificado → Usuário Atual → "Autoridades
     de Certificação Raiz Confiáveis".
3. Abra `https://<IP>:8443`. O endereço `http://<IP>:8080` leva a ele.

Sem instalar o certificado, o navegador mostra um aviso e deixa continuar; o iPhone,
porém, pode não tocar áudio e vídeo assim. O https é necessário: fora do `localhost`, o
navegador só guarda a sessão nele.

- **O IP mudou?** Troque o `LAN_HOST` e rode `docker compose up -d`. O certificado
  instalado continua valendo. Para o IP não mudar, reserve-o no roteador.
- **Quem alcança:** só a rede local, e só o site. O banco e a API direta atendem apenas
  neste computador. Com `SEED_DEV_USERS=true`, quem estiver na
  rede entra com `admin`/`admin`: em rede que você não controla, use `false`.
- **O certificado** só vale para `localhost` e endereços de rede doméstica: não serve
  para se passar por um site da internet. Fica em `~/.local-https`; não compartilhe a
  subpasta `private`. Se ela for apagada, nasce outro, e os aparelhos precisam instalar
  de novo.
- O Vite (porta 5173) continua só neste computador.

Para o login único valer pela rede, ponha também `OIDC_ISSUER=https://<IP>:8443` no
`.env` e troque os endereços de cada aplicação. O passo a passo está no
[INTEGRACAO.md](INTEGRACAO.md#pela-rede-local).

## Variáveis de ambiente

Cada `.env.example` explica, variável por variável, o que configurar. Copie o
arquivo para `.env` no mesmo lugar; para uso local não é preciso mudar nada. Os
arquivos `.env` nunca vão para o git.

| Arquivo                 | Quando usar                                         |
| ----------------------- | --------------------------------------------------- |
| `.env.example`          | Rodando tudo com Docker Compose (opção 1)           |
| `backend/.env.example`  | Rodando a API com `npm` (opção 2)                   |
| `frontend/.env.example` | Só se a API ficar em outro domínio (`VITE_API_URL`) |

A API valida as variáveis ao iniciar e não sobe se faltar alguma obrigatória,
como as do banco (`DB_USER`, `DB_PASSWORD`, `DB_NAME`). O login único usa
`OIDC_ISSUER` (o endereço público da Central) e `OIDC_SECRET` (protege as chaves
de assinatura; obrigatório em produção). Os prazos da sessão ficam em `SESSION_IDLE_TTL` (tempo sem uso,
padrão 2h) e `SESSION_ABSOLUTE_TTL` (validade máxima, padrão 12h).

## Produção

Com `NODE_ENV=production` (o padrão do `docker-compose.yml` quando o `.env` não
define outro valor), a API **se recusa a iniciar** se `SEED_DEV_USERS=true`.
Antes de publicar:

- [ ] `NODE_ENV=production` e `SEED_DEV_USERS=false`;
- [ ] site em `https`: o cookie de sessão é `Secure`, e fora do `localhost` o
  navegador só o aceita em `https`;
- [ ] `DB_PASSWORD` longa e aleatória, antes de o banco ser criado;
- [ ] `ADMIN_EMAIL` e `ADMIN_PASSWORD`: o primeiro administrador, criado só
  quando o banco não tem nenhum usuário;
- [ ] `SIGNUP_ENABLED=false`, a menos que queira que qualquer visitante crie
  uma conta;
- [ ] `CORS_ORIGINS` com o endereço público do site;
- [ ] `OIDC_ISSUER` com o mesmo endereço público e `OIDC_SECRET` longo e
  aleatório. Trocar o `OIDC_SECRET` depois derruba os logins nas aplicações, e
  todos entram de novo.

Um banco que já rodou com `SEED_DEV_USERS=true` guarda as contas de
desenvolvimento com senhas fracas: comece com um banco novo ou desative-as pela
API.

## API

Todas as rotas ficam sob `/api` e exigem a sessão, exceto as marcadas como
públicas. O login devolve a sessão no cookie `__Host-central_sid` (`HttpOnly`,
`Secure`, `SameSite=Lax`), que o navegador manda sozinho nas chamadas
seguintes; a API não aceita token no header `Authorization`. Exemplos prontos
em [`backend/requests.http`](backend/requests.http).

| Método | Rota                 | Acesso     | Descrição                                     |
| ------ | -------------------- | ---------- | --------------------------------------------- |
| GET    | `/health`            | público    | Saúde da API e do banco                       |
| GET    | `/auth/options`      | público    | Se o cadastro está aberto (`signupEnabled`)   |
| POST   | `/auth/signup`       | público    | Cria conta comum (`name`, `username`, `email`, `password`) e já abre a sessão; só com `SIGNUP_ENABLED=true` |
| POST   | `/auth/login`        | público    | Login com `login` (usuário ou e-mail) e `password`; abre a sessão no cookie e devolve `{ user }` |
| POST   | `/auth/logout`       | público    | Encerra a sessão deste navegador na hora (204, mesmo sem sessão) |
| GET    | `/auth/me`           | logado     | Dados do usuário logado                       |
| GET    | `/systems/mine`      | logado     | Apps ativos que o usuário pode acessar    |
| GET    | `/systems`           | admin      | Todos os apps (inclusive inativos)        |
| GET    | `/systems/:id`       | admin      | Um app                                    |
| POST   | `/systems`           | admin      | Cria app (`name`, `url`, `description`, `iconUrl`, `isActive`) |
| PATCH  | `/systems/:id`       | admin      | Atualiza app                              |
| DELETE | `/systems/:id`       | admin      | Exclui app                                |
| PUT    | `/systems/:id/integration` | admin | Liga o login único (devolve as credenciais uma vez) ou muda os endereços |
| POST   | `/systems/:id/integration/secret` | admin | Gera um segredo novo; o anterior deixa de valer |
| DELETE | `/systems/:id/integration` | admin | Desliga o login único                         |
| GET    | `/oidc/interaction/:uid` | público | Passagem do login único: segue o login, ou leva à tela de login ou à de sem acesso |
| POST   | `/oidc/accounts/missing` | app integrado | Dos `subs` enviados, os que não têm mais conta; exige o `client_id` e o segredo do app |
| GET    | `/users`             | admin      | Lista usuários com seus apps              |
| GET    | `/users/:id`         | admin      | Um usuário                                    |
| POST   | `/users`             | admin      | Cria usuário (`username` e `systemIds` opcionais) |
| PATCH  | `/users/:id`         | admin      | Atualiza usuário (inclusive senha e papel)    |
| DELETE | `/users/:id`         | admin      | Exclui usuário                                |
| PUT    | `/users/:id/systems` | admin      | Define a lista de apps do usuário         |

Fora de `/api`, o login único responde em `/.well-known/openid-configuration` e
em `/oidc/*`, como descreve o [INTEGRACAO.md](INTEGRACAO.md).

O administrador vê todos os apps ativos na tela inicial; os demais
usuários veem apenas os apps vinculados a eles.

## Segurança

- Senhas com hash **scrypt** (`@nestjs/authentication`); o hash nunca sai da API.
- Login com verificação de tempo constante: usuário inexistente, senha errada e
  usuário inativo recebem a mesma resposta, no mesmo tempo.
- Senhas cadastradas pela API exigem 8+ caracteres, com letra e número. Só as
  contas de desenvolvimento fogem da regra, e elas são proibidas em produção.
- **Sessão no servidor** (tabela `sessions` do PostgreSQL), num cookie
  `HttpOnly` que o JavaScript da página não lê. O banco guarda só o hash do
  valor do cookie. "Sair" apaga a sessão na hora, e ela também acaba depois de
  `SESSION_IDLE_TTL` sem uso ou de `SESSION_ABSOLUTE_TTL` desde o login. O
  usuário é recarregado do banco a cada requisição: desativar ou excluir
  alguém encerra a sessão dele na hora.
- Proteção contra CSRF: POST, PUT, PATCH e DELETE vindos de página de outra
  origem são recusados (403), assim como o login enviado por ela. Origens
  extras confiáveis são as de `CORS_ORIGINS`.
- Autorização por política (`@nestjs/authorization`): toda rota precisa
  declarar quem pode acessá-la, e o que não declara é negado.
- Rate limit: 5 tentativas de login por minuto por IP, 10 cadastros por hora
  por IP e `THROTTLE_LIMIT` requisições por minuto nas demais rotas.
- O cadastro público só cria usuários comuns, ativos e sem apps: papel,
  status e apps enviados no corpo são descartados. Ele revela se um
  usuário ou e-mail já existe (409), o normal num cadastro.
- **Login único** com a biblioteca certificada `oidc-provider`: PKCE
  obrigatório, endereços de retorno exatos, tokens de 5 minutos assinados com
  ES256 e presos à sessão da Central. As chaves privadas ficam cifradas no banco
  (`OIDC_SECRET`), e códigos, tokens e segredos dos apps, só como hash.
- `helmet` (cabeçalhos de segurança), CORS restrito a `CORS_ORIGINS`,
  validação de toda entrada com Zod e URLs de apps limitadas a http/https.
- O administrador não consegue excluir, desativar ou rebaixar a si mesmo.
- Variáveis de ambiente validadas na inicialização: a API não sobe com
  configuração faltando, nem em produção com as contas de desenvolvimento
  ligadas.

## Integração de aplicações (login único)

Além de portal, a Central é o login das outras aplicações: uma aplicação
integrada não tem login próprio, entra pela Central (OpenID Connect) e sai junto
quando a sessão da Central acaba, em qualquer das duas pontas. Só entra quem o
administrador liberou. Apps do tipo link só abrem o endereço.

Para ligar: em **Administração → Apps**, abra **Editar → Ligar login único**,
confira os endereços e cole no `.env` da aplicação as credenciais que aparecem.
O contrato, com o que cada aplicação precisa ter, está em
[INTEGRACAO.md](INTEGRACAO.md).

## Banco de dados

O schema muda apenas por migrations (o `synchronize` do TypeORM fica desligado).
Depois de alterar uma entidade:

```bash
cd backend
npm run migration:generate -- src/database/migrations/NomeDaMudanca
```

A API aplica as migrations pendentes ao iniciar. Também existem
`npm run migration:run` e `npm run migration:revert`.

### Cópia de segurança

Com o app no Docker, o serviço `backup` faz uma cópia do banco por dia, na pasta
`BACKUP_DIR` do `.env` (padrão `~/Backups/central`). De preferência, **em outro disco**.

- **Quando:** no primeiro minuto do dia ou, com o computador desligado, assim que o Docker
  voltar. Cada cópia só vale depois de abrir num PostgreSQL descartável.
- **Quantas ficam:** as últimas 14 (`BACKUP_KEEP`) e a primeira de cada mês, para sempre.
- **O que tem:** tudo, menos as sessões, os códigos de login e a chave que assina os logins.
  O arquivo não é cifrado, e tem os dados de todos os usuários e o hash das senhas.
- **Os outros apps dependem dela:** os dados de cada pessoa estão ligados ao id dela aqui.
  Uma conta criada de novo tem outro id, e não encontra os hábitos nem os filmes de antes.
- **Está em dia?** `docker ps` mostra `central-app-backup` como `healthy`. Se aparecer
  `unhealthy`, não há cópia de hoje nem de ontem: veja o motivo em
  `docker compose logs backup`.

```bash
npm run db:backup        # faz uma cópia agora, que nunca é apagada sozinha
npm run db:backups       # mostra as cópias
```

Para restaurar, com o nome como aparece na lista:

```bash
docker compose stop backend
docker compose exec backup backup.sh restore central-2027-01-01.dump
docker compose start backend
```

O banco volta a ser o da cópia, a Central cria outra chave, e todos entram de novo, aqui e
nos outros apps. O que havia nele antes vira outra cópia, `...-antes-de-restaurar.dump`, para
desfazer do mesmo jeito. Se o volume foi apagado, rode `docker compose up -d` primeiro. Se o
computador quebrou, instale a Central em outro e ponha o arquivo na pasta `BACKUP_DIR` dele.

## Testes

```bash
npm test               # unitários do backend e do frontend
npm run test:backend   # só o backend
npm run test:frontend  # só o frontend
npm run test:e2e       # fluxo de login de ponta a ponta (precisa do banco rodando)
npm run test:backup    # cópia e restauração, num banco descartável (Docker; no Windows, pelo Git Bash)
npm run lint
```

Os dois projetos usam Vitest. O frontend testa no jsdom com a Testing Library.
Toda funcionalidade nova ou correção vem com testes: as regras estão em
[TESTES.md](TESTES.md). O que já quebrou e como evitar que se repita fica em
[aprendizado/](aprendizado/README.md), uma lição por arquivo.

### CI (GitHub Actions)

A cada push e a cada pull request para `develop` ou `main`, o
[workflow de CI](.github/workflows/ci.yml) roda nas máquinas do GitHub: lint,
testes unitários do backend e do frontend, e2e contra o PostgreSQL do projeto
(com o cadastro aberto e fechado), build, e as imagens Docker sobem em modo de
produção para um teste de fumaça. Não precisa de servidor, domínio nem
segredo. O resultado aparece na aba **Actions** e no próprio pull request.

Para que nada entre em `main` e `develop` sem o CI verde, proteja as duas
branches (uma vez só, na tela do GitHub):

1. **Settings → Branches → Add branch ruleset** (ou *Add classic branch
   protection rule*), com o alvo `main`; depois repita para `develop`.
2. Marque **Require a pull request before merging**.
3. Marque **Require status checks to pass** e adicione os jobs do CI:
   `Backend (lint, unitários, build)`, `Frontend (lint, testes, build)`,
   `Backend e2e (cadastro aberto)`, `Backend e2e (cadastro fechado)` e
   `Docker (imagens e teste de fumaça)`. Eles só aparecem na busca depois que
   o CI rodar pelo menos uma vez.
4. Salve.

Ainda não há deploy automático: por enquanto a aplicação roda na máquina do
autor, atualizada com `git pull` e `npm run docker:up` depois de cada merge na
`main`.
