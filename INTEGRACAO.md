# Integração de aplicações com a Central (login único)

> **Status: em uso.** A Central já é o provedor de login descrito aqui (veja
> [Como a Central faz a parte dela](#como-a-central-faz-a-parte-dela)). Este
> arquivo é o contrato entre a Central e as aplicações apontadas por ela: uma
> mudança aqui vale para as duas pontas.

## Dois tipos de app

| Tipo | Como funciona | Login |
| --- | --- | --- |
| **Link** | A Central só abre a URL da aplicação. | Fica a cargo da aplicação, que pode nem ter login. |
| **Integrado** | A aplicação não tem login próprio: quem diz quem é o usuário é a Central. | Login único e saída única com a Central. |

Os apps do tipo link continuam funcionando sem mudança nenhuma.

## Regras do contrato

1. **Quem autentica é a Central.** A aplicação integrada não tem tela de login,
   cadastro nem senha.
2. **Só entra quem a Central libera:** usuário ativo e com o app liberado
   na administração da Central.
3. **A sessão é uma só.** A sessão da aplicação depende da sessão da Central, e
   quando uma termina, terminam todas:
   - sair na Central encerra a Central e todas as aplicações abertas;
   - sair numa aplicação encerra essa aplicação, a Central e as outras;
   - se a sessão da Central expirar, se o usuário for desativado ou se perder o
     acesso ao app, a aplicação encerra a sessão.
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
    Note over C: já entrou? usuário ativo?<br/>app liberado?
    C-->>N: pede a senha, se preciso, e volta com um code
    N->>A: /callback?code&state
    A->>C: troca o code por tokens (com client_secret)
    C-->>A: ID token (sub, sid) e tokens de acesso
    A-->>N: cria a sessão da aplicação (cookie HttpOnly)
```

Se o usuário já entrou na Central, a senha não é pedida de novo: ele clica no
app no portal e já entra. Se o app não está liberado para ele, a Central
mostra a tela "Este app não está liberado para você" e não emite nada.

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

### Quando a conta é excluída

O aviso de saída diz que a sessão acabou, nunca que a conta deixou de existir. Quem precisa
saber, para dar um fim aos dados da pessoa, pergunta:

```http
POST <CENTRAL_ISSUER>/api/oidc/accounts/missing
Authorization: Basic <client_id:client_secret, como no /oidc/token>
Content-Type: application/json

{ "subs": ["<sub>", "<sub>"] }
```

A resposta é `200` com `{ "missing": ["<sub>"] }`: dos ids enviados, os que não têm mais conta.
São de 1 a 1000 por vez.

- Conta **desativada** ou **sem acesso ao app** continua existindo, e não aparece na lista.
- Só vale uma resposta `200` inteira. Com a Central fora do ar, `401` (segredo errado ou app
  inativo nela), `404` (Central antiga) ou qualquer outra coisa, a aplicação não conclui nada e pergunta de novo depois.
- O que fazer com os dados é decisão da aplicação. O Hábitos os guarda por 12 meses, contados
  da primeira vez em que a conta faltou, e só então os apaga, confirmando na mesma hora que
  ela continua faltando.

### Sair

- **Numa aplicação:** o botão "Sair" chama o backend da aplicação, que apaga a
  sessão local e devolve a URL de saída da Central (`end_session_endpoint`,
  com `id_token_hint` e `post_logout_redirect_uri`). O navegador vai até a
  Central, que encerra a sessão central e avisa as outras aplicações, como no
  aviso imediato acima. O `id_token_hint` é obrigatório: sem ele, a Central não
  sai nem pergunta, só mostra o portal (um site qualquer não pode derrubar o
  login de alguém com um link).
- **Na Central:** a Central encerra a sessão e avisa todas as aplicações em que
  ela entrou.

A renovação do token, feita enquanto a pessoa usa a aplicação, conta como uso da
Central: quem passa a tarde numa aplicação não perde a sessão da Central por
ficar sem mexer nela (`SESSION_IDLE_TTL`). A validade máxima desde o login
(`SESSION_ABSOLUTE_TTL`) continua valendo para tudo.

## O que cada aplicação integrada precisa ter

### Cadastro na Central

Em **Administração → Apps**, cadastre o app (nome, URL, descrição e
ícone), abra **Editar** e clique em **Ligar login único**. A Central já sugere os
endereços do modelo padrão, a partir da URL do app:

| Campo na tela | Exemplo | Para quê |
| --- | --- | --- |
| Retorno do login | `http://localhost:8090/api/auth/oidc/central/callback` | lista exata; a Central recusa qualquer outro. Em desenvolvimento, acrescente o do Vite (`http://localhost:5183/…`) |
| Retorno da saída | `http://localhost:8090/saiu` | para onde o navegador volta depois de sair |
| Aviso de saída | `http://localhost:8090/api/auth/backchannel-logout` | onde a Central avisa que a sessão acabou |

Ao ligar, a Central gera o `client_id` e o `client_secret` e mostra os dois **uma
vez**, prontos para colar no `.env` da aplicação. Perdeu o segredo? **Gerar novo
segredo** troca, e o anterior deixa de valer na hora. Depois, libere o app
para quem vai usar, em **Administração → Usuários**.

### Variáveis de ambiente do backend

Documentadas no `.env.example` da aplicação, seguindo o modelo da Central:

| Variável | Exemplo | O que é |
| --- | --- | --- |
| `CENTRAL_ISSUER` | `http://localhost:8080` | Endereço público da Central (o `iss` dos tokens). Obrigatória. |
| `CENTRAL_CLIENT_ID` | `agenda-1a2b3c4d` | Gerado no cadastro do app na Central. Obrigatória. |
| `CENTRAL_CLIENT_SECRET` | (segredo) | Gerado no cadastro e mostrado uma vez. Obrigatória; nunca vai para o git. |
| `APP_URL` | `http://localhost:8090` | Endereço público da aplicação, usado para montar a URL de retorno. Obrigatória. |
| `LOCALHOST_GATEWAY` | `host.docker.internal` | Só em container na mesma máquina: por onde se chega ao `localhost` do computador (veja [Rodando tudo na mesma máquina](#rodando-tudo-na-mesma-máquina)). Vazia fora do Docker. |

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
  `http://schemas.openid.net/event/backchannel-logout` e nenhum `nonce`. O
  cabeçalho dele traz `typ: logout+jwt`, que o separa de um ID token. A rota
  apaga todas as sessões com aquele `sid` (ou todas as do `sub`, se o token
  vier sem `sid`). A aplicação escreve esta rota, porque o pacote não
  implementa o back-channel logout.
- **Revalidação a cada 5 minutos**, renovando o token na Central. Se a Central
  recusar, a sessão acaba.
- **`POST /api/auth/logout`**: apaga a sessão e devolve a URL de saída da
  Central.
- **Dados de quem foi excluído:** decida por quanto tempo guardar e pergunte à Central quem
  não existe mais ([Quando a conta é excluída](#quando-a-conta-é-excluída)). Nunca apague por
  falta de uso nem por um aviso de saída.
- **Papéis internos são da aplicação:** o que o usuário pode fazer dentro dela
  é decisão dela. Quem pode entrar é decisão da Central.

### Frontend

- **Sem tela de login:** sem sessão, o frontend navega para
  `/api/auth/oidc/central/login?redirectTo=<página atual>`.
- **Qualquer 401 da API** faz o mesmo. A Central decide se precisa pedir a senha.
- **Trava contra ida e volta sem fim:** se o navegador recusar o cookie, a Central
  devolve a pessoa na hora e ela volta para a Central, para sempre. Ponha uma
  marca no `redirectTo` (ex.: `/#entrou`): chegar com a marca e sem sessão mostra
  uma explicação, em vez de tentar de novo.
- **"Sair"** chama `POST /api/auth/logout` e navega para a URL devolvida.
- **Uma página pública `/saiu`**, o retorno da saída: diz que a pessoa saiu e tem
  um botão "Entrar de novo". Se a volta fosse para a página inicial, ela
  mandaria a pessoa direto para o login, sem dizer que a saída deu certo.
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

| Faixa | Aplicação | Site (nginx) | API | PostgreSQL | Vite (dev) | HTTPS na rede local |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | Central | 8080 | 3000 | 5432 | 5173 | 8443 |
| 1 | Hábitos (`habits`) | 8090 | 3010 | 5442 | 5183 | 8453 |
| 2 | Minha Coleção (`movies`) | 8100 | 3020 | 5452 | 5193 | 8463 |

**Próxima faixa livre: 3** (site 8110, API 3030, PostgreSQL 5462, Vite 5203, HTTPS 8473).

A faixa N usa: site `8080 + 10N`, API `3000 + 10N`, PostgreSQL `5432 + 10N`,
Vite `5173 + 10N` e HTTPS na rede local `8443 + 10N`. O passo de 10 evita que uma aplicação caia na porta da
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
| Containers | `central-app-db`, `central-app-backup`, `central-app-backend`, `central-app-frontend` | `<app>-db`, `<app>-backup`, `<app>-backend`, `<app>-frontend` |
| Imagens | `centralapp-db`, `centralapp-backup`, `centralapp-backend`, `centralapp-frontend` | `<app>-db`, `<app>-backup`, `<app>-backend`, `<app>-frontend` |
| Volume do banco | `centralapp_pgdata` | `<app>_pgdata` |
| Cópias de segurança (`BACKUP_NAME` e pasta) | `central` | `<app>` |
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
  aplicação: `http://localhost:8080`. Só que, dentro de um container,
  `localhost` é o próprio container. Por isso as duas pontas têm a variável
  `LOCALHOST_GATEWAY`: com `host.docker.internal`, o backend troca **só o
  endereço da conexão** quando a URL é de `localhost`, e a chamada sai do
  container para o computador. A URL que vai nos tokens, e que é conferida, não
  muda. No `docker-compose.yml`, o serviço precisa de
  `extra_hosts: ["host.docker.internal:host-gateway"]` (no Docker Desktop o nome
  já existe; no Linux, não). Vale para a aplicação chamar a Central e para a
  Central chamar o aviso de saída da aplicação.
- **`http` só no `localhost`.** O pacote recusa `http` em outros endereços.
  Numa VPS e na rede local, tudo em `https`.

### Pela rede local

Toda aplicação do autor abre também em outro aparelho da mesma rede, em
`https://<IP do computador>:<porta HTTPS da faixa>`. O que cada uma precisa ter:

- **`LAN_HOST`** no `.env` da raiz: o IP deste computador. O backend só aceita endereço
  de rede doméstica (RFC 1918), não sobe com um público e soma
  `https://<LAN_HOST>:<HTTPS_PORT>` às origens confiáveis. Vazia, nada muda.
- **`frontend/lan-https.sh`**, copiado daqui sem mudanças para
  `/docker-entrypoint.d/40-lan-https.sh` na imagem do nginx (com `openssl`), e
  `include /etc/nginx/lan/*.conf;` no `server` do `nginx.conf`.
- **Um certificado raiz só**, em `~/.local-https` (`LOCAL_HTTPS_DIR`), montado no
  frontend; o backend recebe apenas a subpasta `public` e lê o arquivo na hora de chamar
  outro app (`backend/src/config/local-ca.ts`).
- **Banco e API presos a `127.0.0.1`** na compose: na rede aparece só o site.

Em `APP_ENV=DEV`, isso basta. Para o login único pela rede, o `issuer` e os endereços
cadastrados precisam ser os do IP, e todos passam a usá-los, inclusive neste computador:

1. No `.env` da Central: `LAN_HOST=<IP>` e `OIDC_ISSUER=https://<IP>:8443`.
2. No `.env` de cada aplicação: `LAN_HOST=<IP>`, `APP_URL=https://<IP>:<porta HTTPS>` e
   `CENTRAL_ISSUER=https://<IP>:8443`.
3. Na Central, em **Administração → Apps → Editar**, troque a URL e os três
   endereços do login único. "Retorno do login" e "Retorno da saída" aceitam mais de
   um; o "Aviso de saída", não.

Se o IP mudar, os três passos se repetem: reserve-o no roteador.

### Cópia de segurança

Toda aplicação do autor copia os próprios dados uma vez por dia, para fora do volume. O que
cada uma precisa ter:

- **`database/backup/`**, copiada daqui sem mudanças. É igual em todas: o que é de um app só
  vem das variáveis.
- **O serviço `backup`** no `docker-compose.yml`, com o `BACKUP_NAME` do app e, em
  `BACKUP_SKIP_DATA`, as tabelas de sessão e de token, que vão vazias.
- **`BACKUP_FILES_SQL`** e a pasta montada em `/files`, só se o app guarda arquivos fora do
  banco. A consulta devolve os nomes deles, e um arquivo nunca muda depois de gravado. Exemplo
  no Minha Coleção.
- **`BACKUP_DIR`** no `.env` da raiz, uma pasta por app, de preferência em outro disco.

A cópia da Central vale por todas: os dados das aplicações estão ligados ao `sub`, o id do
usuário aqui. Sem ela, uma conta criada de novo teria outro `sub` e não veria os dados antigos.

## Como a Central faz a parte dela

| Parte | Onde |
| --- | --- |
| Provedor OpenID Connect (biblioteca certificada `oidc-provider`): `/.well-known/openid-configuration` e `/oidc/authorize`, `token`, `userinfo`, `jwks` e `logout` | `backend/src/oidc/oidc-provider.service.ts` |
| Passagem pelas telas: login, "sem acesso" e "problema no login" | `backend/src/oidc/oidc.controller.ts`, `frontend/src/pages/` |
| Tokens e códigos no banco, presos à sessão da Central: sessão encerrada, tudo o que saiu dela deixa de valer | `backend/src/oidc/oidc.store.ts`, `central-sessions.service.ts` |
| Chaves ES256: criadas sozinhas, cifradas no banco com `OIDC_SECRET`, trocadas a cada 90 dias | `backend/src/oidc/signing-keys.service.ts` |
| Aviso de saída, na hora e numa varredura por minuto (sessão que venceu sozinha) | `backend/src/oidc/logout-notices.service.ts` |
| Quais contas foram excluídas, para o app que pergunta com o próprio segredo | `backend/src/oidc/accounts.controller.ts`, `client.guard.ts` |
| Quem avisa que algo mudou: saída, usuário desativado ou excluído, acesso tirado, app inativado | `backend/src/access/access-changes.ts` |
| Cadastro do login único; o segredo fica só como hash | `backend/src/systems/`, `frontend/src/pages/admin/IntegrationDialog.tsx` |

O que vale para toda aplicação integrada:

- **escopos:** `openid`, `profile` (nome e usuário) e `email`. Peça só o que usa;
- **autenticação do cliente:** `client_secret_basic` ou `client_secret_post`, sempre com PKCE;
- **prazos:** código 1 minuto; token de acesso e ID token 5 minutos; refresh token
  enquanto a sessão da Central valer, sem trocar a cada uso;
- **renovação recusada** é `400 invalid_grant`: a aplicação encerra a sessão. Erro
  de rede ou 5xx não é recusa;
- **aviso de saída:** espera 200 ou 204 em até 2,5 segundos e não tenta de novo;
  quem perdeu o aviso descobre na revalidação.
