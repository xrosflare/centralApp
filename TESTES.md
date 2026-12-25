# Testes: toda funcionalidade nova vem com testes

Regras de teste da Central App, para o Claude e para quem contribuir. O
[CLAUDE.md](CLAUDE.md) importa este arquivo, então ele vale em toda sessão. O
objetivo é que nada quebre quando uma mudança chegar à produção.

## A regra

Toda funcionalidade nova, mudança de comportamento ou correção de bug vem com
testes **no mesmo branch**, no backend e no frontend, conforme o que mudou. A
tarefa só está pronta quando os testes novos passam junto com os antigos.

- **Correção de bug:** primeiro escreva o teste que reproduz o bug e veja-o
  falhar; depois corrija.
- **Mudança de comportamento intencional:** atualize o teste antigo e diga no
  resumo o que mudou e por quê.
- **Nunca faça um teste passar enfraquecendo-o:** nada de `.skip`, `.only`,
  asserção apagada ou valor esperado trocado pelo que o código devolve sem
  entender por quê. Também não afrouxe regras de segurança (política de senha,
  travas de produção, permissões) para um teste passar.
- **Teste que falhou sem ser de propósito vira lição:** depois de corrigir,
  registre a causa em [aprendizado/](aprendizado/README.md). O mesmo vale para
  lint, build ou e2e quebrados.

## Ferramentas

| Onde | Executor | Apoio | Arquivos |
| --- | --- | --- | --- |
| Backend, unitário | Vitest | `@nestjs/testing` se precisar do Nest | `src/**/*.spec.ts`, ao lado do código |
| Backend, e2e | Vitest + Supertest | app real + PostgreSQL | `test/*.e2e-spec.ts` |
| Frontend | Vitest + jsdom | Testing Library (`react`, `user-event`, `jest-dom`) | `src/**/*.test.ts(x)`, ao lado do código |

- **Vitest, não Jest.** A API é a mesma do Jest (`describe`, `it`, `expect`,
  mocks), mas os mocks são `vi.fn()`, `vi.spyOn()` e `vi.stubGlobal()`. Os dois
  projetos são ESM e usam Vite, onde o Jest só funciona com configuração
  experimental. Não instale Jest nem misture os dois.
- **Jenkins não é framework de teste:** é um servidor de CI que roda estes
  mesmos comandos a cada push ou PR (veja [Integração contínua](#integração-contínua)).
- No backend os testes usam os globais do Vitest (`describe` e `vi` sem import).
  No frontend, importe de `vitest`.
- No frontend, o Vitest desfaz `vi.spyOn` e `vi.stubGlobal` entre os testes, e
  `src/test/setup.ts` desmonta o que foi renderizado e limpa o `localStorage`.

## O que testar em cada mudança

Teste o que a pessoa usuária ou quem chama a API percebe, não detalhes internos.

### Backend

| Mudou | Teste |
| --- | --- |
| Schema Zod (`*.schemas.ts`) | `*.schemas.spec.ts`: aceita o válido; recusa o inválido com a mensagem em português; normaliza (trim, minúsculas); descarta campos que o corpo não pode escolher (`role`, `isActive`, `systemIds`). |
| Regra de negócio em service | `*.service.spec.ts` com repositório falso (`vi.fn()`): caminho feliz, 404 quando `affected` é 0, 409 em conflito, e as proteções (ex.: o admin não remove o próprio acesso). |
| Rota nova ou permissão | e2e em `test/`: 401 sem token, 403 para usuário comum em rota de admin, 400 com corpo inválido, sucesso para quem pode. |
| Variável de ambiente | `config/env.spec.ts`: valor padrão, valor inválido e as travas de produção. |
| Migration | rode o e2e: o `test/global-setup.ts` aplica as migrations antes. |

### Frontend

| Mudou | Teste |
| --- | --- |
| Função pura em `lib/` | `*.test.ts` com entradas e saídas, inclusive vazias e maliciosas (ex.: `lib/format.test.ts`). |
| Chamada em `api/client.ts` | `api/client.test.ts` com `fetch` falso: URL, método, corpo, token e a mensagem de erro que a tela mostra. |
| Componente ou página | `*.test.tsx` com a Testing Library: o que a pessoa vê e faz (papel, rótulo, texto), não classes CSS nem estado interno. Cliques e digitação com `userEvent.setup()` (ex.: `components/PasswordField.test.tsx`). |
| Rota protegida ou tela que depende da sessão | `renderWithAuth` e `fakeUser` de `src/test/auth.tsx`: sessão falsa e roteador em memória (ex.: `auth/RequireAdmin.test.tsx`). |

Telas que buscam dados não acessam a rede: troque o módulo com
`vi.mock('../api/client', ...)` ou o `fetch` com `vi.stubGlobal`.

## Como escrever

- Dê nomes em português que descrevam o comportamento: `it('recusa senha sem número')`.
- Um comportamento por teste. Separe preparar, agir e conferir com linhas em branco.
- Busque elementos como a pessoa: `getByRole`, `getByLabelText`, `getByText`.
  `getByTestId` só em último caso.
- Use dados fictícios: e-mails `@exemplo.com`, URLs em `exemplo.com`.
- No e2e, dê nomes que identifiquem o teste ao que for criado e apague tudo em
  `finally`. O banco local pode ter dados de quem desenvolve: não suponha banco
  vazio nem contagem fixa, e não apague nem altere o que já estava lá. Use as
  contas de desenvolvimento (`admin`/`admin` com `SEED_DEV_USERS=true`) só para
  entrar.
- Ao testar uma regra importante, confira que o teste falha quando ela quebra:
  estrague a linha, rode, desfaça.

## Antes de dar a tarefa como pronta

Antes de abrir PR para `develop` e antes de promover `develop` para `main`:

```bash
npm run lint      # backend e frontend
npm test          # unitários do backend e do frontend
npm run db:up     # se o banco não estiver rodando
npm run test:e2e  # e2e do backend
npm run build     # backend e frontend (o tsc confere também os tipos dos testes)
```

No resumo, diga quais testes criou, o resultado de cada comando e as lições
registradas em `aprendizado/`. Se algum comando não pôde rodar (ex.: sem
Docker para o e2e), diga isso em vez de dar como verificado.

## Integração contínua

O GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)) roda
este mesmo checklist em todo push e em todo PR para `develop` e `main`, nas
máquinas do GitHub, sem servidor nem segredos:

| Job | O que confere |
| --- | --- |
| Backend (lint, unitários, build) | `npm run lint`, `npm test` e `npm run build` no `backend/` |
| Frontend (lint, testes, build) | o mesmo no `frontend/` |
| Backend e2e (cadastro aberto / fechado) | `npm run test:e2e` contra o PostgreSQL do `database/`, uma vez com `SIGNUP_ENABLED=true` e outra com `false` |
| Docker (imagens e teste de fumaça) | `docker compose build`, sobe tudo com `NODE_ENV=production` e confere pelo nginx a API, o site, o fallback da SPA e o 401 sem token |

- Um PR só está pronto com todos os jobs verdes. Se o CI falhar, corrija na
  mesma branch e registre a lição em `aprendizado/`.
- Ao mudar scripts, versão do Node, variáveis de ambiente ou o
  `docker-compose.yml`, confira se o `ci.yml` precisa acompanhar.
- O CI usa valores descartáveis (banco local do job, `JWT_SECRET` de teste ou
  gerado na hora). Segredos de verdade só entram quando houver deploy, nos
  *Secrets* do GitHub, nunca no repositório.
