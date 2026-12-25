# Central App

Portal que reúne os demais projetos: o usuário entra uma vez e vê os sistemas
que pode acessar, com um clique para abrir cada um.

| Pasta       | O que é                                                            |
| ----------- | ------------------------------------------------------------------ |
| `backend/`  | API em NestJS 12 + TypeORM + PostgreSQL                            |
| `frontend/` | React 19 + Vite + React Router (login e tela inicial)              |
| raiz        | `docker-compose.yml` (PostgreSQL) e scripts que rodam os dois apps |

## Como rodar

Pré-requisitos: Node.js 22 ou superior e Docker.

```bash
npm run setup            # instala as dependências do backend e do frontend
cp backend/.env.example backend/.env   # e ajuste JWT_SECRET e ADMIN_PASSWORD
npm run db:up            # sobe o PostgreSQL (porta 5432)

npm run dev:backend      # API em http://localhost:3000/api
npm run dev:frontend     # em outro terminal: http://localhost:5173
```

Na primeira inicialização a API aplica as migrations e cria o administrador
definido em `ADMIN_EMAIL` / `ADMIN_PASSWORD` (só quando o banco não tem
nenhum usuário). Em desenvolvimento, o Vite encaminha `/api` para a porta 3000.

## API

Todas as rotas ficam sob `/api` e exigem `Authorization: Bearer <token>`,
exceto as marcadas como públicas. Exemplos prontos em
[`backend/requests.http`](backend/requests.http).

| Método | Rota                 | Acesso     | Descrição                                     |
| ------ | -------------------- | ---------- | --------------------------------------------- |
| GET    | `/health`            | público    | Saúde da API e do banco                       |
| POST   | `/auth/login`        | público    | Login; devolve `accessToken` e o usuário      |
| GET    | `/auth/me`           | logado     | Dados do usuário logado                       |
| GET    | `/systems/mine`      | logado     | Sistemas ativos que o usuário pode acessar    |
| GET    | `/systems`           | admin      | Todos os sistemas (inclusive inativos)        |
| GET    | `/systems/:id`       | admin      | Um sistema                                    |
| POST   | `/systems`           | admin      | Cria sistema (`name`, `url`, `description`, `iconUrl`, `isActive`) |
| PATCH  | `/systems/:id`       | admin      | Atualiza sistema                              |
| DELETE | `/systems/:id`       | admin      | Exclui sistema                                |
| GET    | `/users`             | admin      | Lista usuários com seus sistemas              |
| GET    | `/users/:id`         | admin      | Um usuário                                    |
| POST   | `/users`             | admin      | Cria usuário (`systemIds` opcional)           |
| PATCH  | `/users/:id`         | admin      | Atualiza usuário (inclusive senha e papel)    |
| DELETE | `/users/:id`         | admin      | Exclui usuário                                |
| PUT    | `/users/:id/systems` | admin      | Define a lista de sistemas do usuário         |

O administrador vê todos os sistemas ativos na tela inicial; os demais
usuários veem apenas os sistemas vinculados a eles.

## Segurança

- Senhas com hash **scrypt** (`@nestjs/authentication`); o hash nunca sai da API.
- Login com verificação de tempo constante: e-mail inexistente, senha errada e
  usuário inativo recebem a mesma resposta, no mesmo tempo.
- **JWT** assinado com `JWT_SECRET` (mínimo de 32 caracteres), com validade em
  `JWT_TTL`, `issuer` e `audience`. O usuário é recarregado do banco a cada
  requisição: desativar ou excluir alguém vale na hora.
- Autorização por política (`@nestjs/authorization`): toda rota precisa
  declarar quem pode acessá-la, e o que não declara é negado.
- Rate limit: 5 tentativas de login por minuto por IP e `THROTTLE_LIMIT`
  requisições por minuto nas demais rotas.
- `helmet` (cabeçalhos de segurança), CORS restrito a `CORS_ORIGINS`,
  validação de toda entrada com Zod e URLs de sistemas limitadas a http/https.
- O administrador não consegue excluir, desativar ou rebaixar a si mesmo.
- Variáveis de ambiente validadas na inicialização: a API não sobe com
  configuração faltando.

## Banco de dados

O schema muda apenas por migrations (o `synchronize` do TypeORM fica desligado).
Depois de alterar uma entidade:

```bash
cd backend
npm run migration:generate -- src/database/migrations/NomeDaMudanca
```

A API aplica as migrations pendentes ao iniciar. Também existem
`npm run migration:run` e `npm run migration:revert`.

## Testes

```bash
npm test          # testes unitários do backend
npm run test:e2e  # fluxo de login de ponta a ponta (precisa do banco rodando)
npm run lint
```
