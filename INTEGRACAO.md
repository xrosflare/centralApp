# Integração de aplicações com a Central (login único)

> **Status: planejado.** Hoje a Central é só o portal: lista os sistemas
> liberados para o usuário e abre a URL de cada um. O login único descrito aqui
> ainda não existe; o primeiro passo (sessão revogável no servidor, em cookie)
> já está pronto. A seção [O que falta na Central](#o-que-falta-na-central)
> diz o que construir. Este arquivo é o contrato entre a Central e as
> aplicações apontadas por ela: uma mudança aqui vale para as duas pontas.

## Dois tipos de sistema

| Tipo | Como funciona | Login |
| --- | --- | --- |
| **Link** (como hoje) | A Central só abre a URL da aplicação. | Fica a cargo da aplicação, que pode nem ter login. |
| **Integrado** | A aplicação não tem login próprio: quem diz quem é o usuário é a Central. | Login único e saída única com a Central. |

Os sistemas do tipo link continuam funcionando sem mudança nenhuma.

## Regras do contrato

1. **Quem autentica é a Central.** A aplicação integrada não tem tela de login,
   cadastro nem senha.
2. **Só entra quem a Central libera:** usuário ativo e com o sistema liberado
   na administração da Central.
3. **A sessão é uma só.** A sessão da aplicação depende da sessão da Central, e
   quando uma termina, terminam todas:
   - sair na Central encerra a Central e todas as aplicações abertas;
   - sair numa aplicação encerra essa aplicação, a Central e as outras;
   - se a sessão da Central expirar, se o usuário for desativado ou se perder o
     acesso ao sistema, a aplicação encerra a sessão.
4. **Protocolo padrão:** OpenID Connect (fluxo *authorization code* com PKCE)
   e OpenID Connect Back-Channel Logout. Nada de formato próprio, token na URL
   ou segredo compartilhado.
5. **A aplicação nunca recebe segredo nem chave privada da Central.** Ela
   confere os tokens pela chave pública da Central (JWKS) e não consegue emitir tokens em
   nome dela.

## Como funciona

### Entrar

```mermaid
sequenceDiagram
    participant N as Navegador
    participant A as Aplicação (backend)
    participant C as Central
    N->>A: abre a aplicação (pelo portal ou direto)
    A-->>N: sem sessão, redireciona para a Central
    N->>C: /authorize (client_id, redirect_uri, PKCE, state, nonce)
    Note over C: já entrou? usuário ativo?<br/>sistema liberado?
    C-->>N: pede a senha, se preciso, e volta com um code
    N->>A: /callback?code&state
    A->>C: troca o code por tokens (com client_secret)
    C-->>A: ID token (sub, sid) e tokens de acesso
    A-->>N: cria a sessão da aplicação (cookie HttpOnly)
```

Se o usuário já entrou na Central, a senha não é pedida de novo: ele clica no
sistema no portal e já entra.

### Quando o login cai

Dois mecanismos, os dois obrigatórios:

1. **Aviso imediato (back-channel logout).** Ao encerrar uma sessão, a Central
   faz um `POST` na URL de aviso de cada aplicação em que aquela sessão entrou,
   com um *logout token* assinado que traz o `sid` (sessão da Central) e o
   `sub` (usuário). A aplicação confere a assinatura e apaga as sessões com
   aquele `sid`. Na próxima requisição, a API da aplicação responde 401 e o
   frontend manda o usuário para a Central, que mostra o login.
2. **Rede de segurança (revalidação).** O aviso pode se perder, por exemplo se
   a aplicação estava fora do ar. Por isso o backend da aplicação revalida a
   sessão com a Central a cada **5 minutos** no máximo, renovando o token. Se a
   Central recusar, a sessão acaba. Assim, nenhuma sessão de aplicação
   sobrevive mais de 5 minutos à sessão da Central.

### Sair

- **Numa aplicação:** o botão "Sair" chama o backend da aplicação, que apaga a
  sessão local e devolve a URL de saída da Central (`end_session_endpoint`,
  com `id_token_hint` e `post_logout_redirect_uri`). O navegador vai até a
  Central, que encerra a sessão central e avisa as outras aplicações, como no
  aviso imediato acima.
- **Na Central:** a Central encerra a sessão e avisa todas as aplicações em que
  ela entrou.

## O que cada aplicação integrada precisa ter

### Cadastro na Central

Na administração de sistemas, além de nome, URL, descrição e ícone:

| Campo | Exemplo | Para quê |
| --- | --- | --- |
| `client_id` | gerado pela Central | identifica a aplicação |
| `client_secret` | gerado pela Central, mostrado uma vez | a aplicação prova quem é ao trocar o code |
| URLs de retorno do login | `http://localhost:8090/api/auth/oidc/central/callback` | lista exata; a Central recusa qualquer outra |
| URLs de retorno da saída | `http://localhost:8090/` | para onde o navegador volta depois de sair |
| URL do aviso de saída | `http://localhost:8090/api/auth/backchannel-logout` | onde a Central avisa que a sessão acabou |

### Variáveis de ambiente do backend

Documentadas no `.env.example` da aplicação, seguindo o modelo da Central:

| Variável | Exemplo | O que é |
| --- | --- | --- |
| `CENTRAL_ISSUER` | `http://localhost:8080` | Endereço público da Central (o `iss` dos tokens). Obrigatória. |
| `CENTRAL_CLIENT_ID` | `agenda` | Gerado no cadastro do sistema na Central. Obrigatória. |
| `CENTRAL_CLIENT_SECRET` | (segredo) | Gerado no cadastro e mostrado uma vez. Obrigatória; nunca vai para o git. |
| `APP_URL` | `http://localhost:8090` | Endereço público da aplicação, usado para montar a URL de retorno. Obrigatória. |

### Backend

- **Login pela Central** com o OIDC do `@nestjs/authentication`, o mesmo pacote
  da Central: um provedor `central` com `{ issuer, clientId, clientSecret }`.
  O pacote faz o fluxo com PKCE, `state` e `nonce`, confere a assinatura do ID
  token pelas chaves da Central e checa `iss`, `aud`, `exp` e `nonce`. As rotas
  ficam em `GET /api/auth/oidc/central/login` e
  `GET /api/auth/oidc/central/callback`.
- **Sessão própria no servidor**, em cookie `HttpOnly` (sessões do
  `@nestjs/authentication`, com store no banco), guardando o `sub` e o `sid` da
  Central. Nada de token no `localStorage`.
- **Cookie com nome próprio** (`session.cookieName`, ex.: `__Host-agenda_sid`):
  com o padrão `__Host-sid`, as aplicações sobrescreveriam o cookie umas das
  outras (veja [Rodando tudo na mesma máquina](#rodando-tudo-na-mesma-máquina)
  e os [nomes reservados](#nomes)).
- **Usuário identificado pelo `sub`** (o id do usuário na Central), não pelo
  e-mail, que pode mudar. Os dados da aplicação ficam ligados ao `sub`.
- **`POST /api/auth/backchannel-logout`**: rota pública, mas que só aceita um
  logout token válido. Ele precisa ter assinatura pelo JWKS da Central, `iss`
  igual a `CENTRAL_ISSUER`, `aud` igual ao `client_id`, `iat` recente, o evento
  `http://schemas.openid.net/event/backchannel-logout` e nenhum `nonce`. A rota
  apaga todas as sessões com aquele `sid` (ou todas as do `sub`, se o token
  vier sem `sid`). A aplicação escreve esta rota, porque o pacote não
  implementa o back-channel logout.
- **Revalidação a cada 5 minutos**, renovando o token na Central. Se a Central
  recusar, a sessão acaba.
- **`POST /api/auth/logout`**: apaga a sessão e devolve a URL de saída da
  Central.
- **Papéis internos são da aplicação:** o que o usuário pode fazer dentro dela
  é decisão dela. Quem pode entrar é decisão da Central.

### Frontend

- **Sem tela de login:** sem sessão, o frontend navega para
  `/api/auth/oidc/central/login?redirectTo=<página atual>`.
- **Qualquer 401 da API** faz o mesmo. A Central decide se precisa pedir a senha.
- **"Sair"** chama `POST /api/auth/logout` e navega para a URL devolvida.
- **Um link "Voltar para a Central"** no cabeçalho.

### Testes

No `TESTES.md` da aplicação, além dos testes das próprias funcionalidades:

- callback com `state` errado ou sem o cookie do login é recusado;
- ID token com assinatura, `iss` ou `aud` errados é recusado;
- um logout token válido derruba a sessão;
- um logout token inválido (assinatura, `aud`, com `nonce`) recebe 400 e a
  sessão continua;
- sem sessão, ou com a sessão encerrada, a API responde 401 e o frontend manda
  para a Central.

## Portas e nomes de cada aplicação

Esta seção já vale para toda aplicação do autor que roda nesta máquina,
integrada ou só link. Cada aplicação tem uma **faixa** de portas, de 10 em 10,
e nomes com o próprio prefixo. A Central é a faixa 0 e **nunca muda**: outras
aplicações e este contrato contam com os endereços dela.

### Portas

| Faixa | Aplicação | Site (nginx) | API | PostgreSQL | Vite (dev) |
| --- | --- | --- | --- | --- | --- |
| 0 | Central | 8080 | 3000 | 5432 | 5173 |
| 1 | Hábitos (`habits`) | 8090 | 3010 | 5442 | 5183 |

**Próxima faixa livre: 2** (site 8100, API 3020, PostgreSQL 5452, Vite 5193).

A faixa N usa: site `8080 + 10N`, API `3000 + 10N`, PostgreSQL `5432 + 10N`
e Vite `5173 + 10N`. O passo de 10 evita que uma aplicação caia na porta da
vizinha quando uma ferramenta pula para a porta seguinte (o Vite tenta a porta
+1 se a dele estiver ocupada). Por isso, todo `vite.config.ts` usa
`strictPort: true`: com a porta ocupada, o Vite para com erro em vez de pular.

As portas **dentro** dos containers (3000 da API, 80 do nginx, 5432 do
PostgreSQL) podem se repetir entre aplicações, porque cada container tem a
própria rede. Só as portas publicadas no computador precisam ser únicas.

### Nomes

`<app>` é o nome curto da aplicação, em minúsculas e sem espaços (ex.: `agenda`).

| O quê | Central (reservado) | Outra aplicação |
| --- | --- | --- |
| Projeto do Docker Compose (`name:` no `docker-compose.yml`) | `centralapp` | `<app>` |
| Containers | `central-app-db`, `central-app-backend`, `central-app-frontend` | `<app>-db`, `<app>-backend`, `<app>-frontend` |
| Imagens | `centralapp-db`, `centralapp-backend`, `centralapp-frontend` | `<app>-db`, `<app>-backend`, `<app>-frontend` |
| Volume do banco | `centralapp_pgdata` | `<app>_pgdata` |
| Rede do Docker | `centralapp_default` | `<app>_default` |
| Banco e usuário do PostgreSQL | `central_app` / `central` | `<app>` / `<app>` |
| Chaves no `localStorage` | `central.theme` (o `central.token` do login antigo é apagado ao abrir) | prefixo `<app>.` |
| Cookie de sessão | `__Host-central_sid` | `__Host-<app>_sid` |

### Ao criar uma aplicação

1. Pegue a próxima faixa livre e confira se as portas estão mesmo livres na
   máquina (no Windows: `netstat -ano | findstr :8090`).
2. Use as portas e os nomes acima no `docker-compose.yml` (com `name: <app>`
   fixo), nos `.env.example` e no `vite.config.ts`.
3. Registre a aplicação na tabela de portas e atualize a "próxima faixa livre",
   num PR na Central, no dia em que a aplicação nascer. Esta tabela é a fonte da
   verdade: aplicação fora dela não existe para quem escolhe a próxima porta.

## Rodando tudo na mesma máquina

- **Uma faixa de portas por aplicação**, conforme
  [Portas e nomes de cada aplicação](#portas-e-nomes-de-cada-aplicação).
- **Cookies não separam por porta.** No `localhost`, um cookie vale para todas
  as portas: por isso cada aplicação dá um nome próprio ao cookie de sessão. O
  cookie temporário do login (`__Host-oidc_tx`) também é comum a todas, e dois
  logins ao mesmo tempo no mesmo navegador podem atrapalhar um ao outro (basta
  tentar de novo). Com um domínio para cada aplicação, isso deixa de acontecer.
- **O `issuer` é uma URL só,** a mesma para o navegador e para o backend da
  aplicação. Dentro de um container, `localhost` é o próprio container: o
  backend da aplicação precisa alcançar a Central pelo mesmo endereço que o
  navegador usa (por exemplo, uma rede Docker compartilhada com o nome resolvido
  igual nos dois lados). O mesmo vale para a Central chamar a URL de aviso de
  saída da aplicação. Isso se decide ao implementar.
- **`http` só no `localhost`.** O pacote recusa `http` em outros endereços.
  Numa VPS, tudo em `https`.

## O que falta na Central

Ordem sugerida. Cada passo vem com testes, como pede o [TESTES.md](TESTES.md):

1. **Sessão revogável (pronto).** A sessão fica no servidor (sessões do
   `@nestjs/authentication`, tabela `sessions` no PostgreSQL), no cookie
   `HttpOnly` `__Host-central_sid`. `POST /api/auth/logout` a encerra na hora,
   e ela também acaba depois de `SESSION_IDLE_TTL` sem uso ou de
   `SESSION_ABSOLUTE_TTL` desde o login. É esse cookie que o `/authorize` vai
   ler, porque ele é uma navegação do navegador.
2. **Chaves de assinatura assimétricas** (ES256 ou RS256), publicadas num JWKS
   e com rotação. A chave privada fica só na Central.
3. **Provedor OpenID Connect:** discovery
   (`/.well-known/openid-configuration`), `authorize`, `token`, `jwks`,
   `userinfo`, `end_session` e back-channel logout. Usar uma biblioteca de
   provedor certificada (ex.: `oidc-provider`), nunca escrever o protocolo à mão.
4. **Cadastro de clientes** na administração de sistemas, com os campos da
   tabela acima. O segredo é guardado como hash e mostrado uma vez.
5. **Regras de acesso:** o `authorize` só emite o código para usuário ativo e
   com o sistema liberado. Desativar o usuário ou tirar o acesso dele dispara o
   aviso de saída nas sessões afetadas.
6. **Portal:** o card de um sistema integrado abre a aplicação normalmente, e
   ela mesma inicia o login. Sair na Central dispara os avisos.

Variáveis novas na Central (chaves, issuer) seguem a lista de lugares do
[CLAUDE.md](CLAUDE.md#variáveis-de-ambiente).
