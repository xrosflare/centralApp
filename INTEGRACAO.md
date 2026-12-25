# Integração de aplicações com a Central (login único)

> **Status: planejado.** Hoje a Central é só o portal: lista os sistemas
> liberados para o usuário e abre a URL de cada um. O login único descrito aqui
> ainda não existe. A seção [O que falta na Central](#o-que-falta-na-central)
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
5. **A aplicação nunca recebe o `JWT_SECRET` da Central.** Ela confere os
   tokens pela chave pública da Central (JWKS) e não consegue emitir tokens em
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
| URLs de retorno do login | `http://localhost:4000/api/auth/oidc/central/callback` | lista exata; a Central recusa qualquer outra |
| URLs de retorno da saída | `http://localhost:4000/` | para onde o navegador volta depois de sair |
| URL do aviso de saída | `http://localhost:4000/api/auth/backchannel-logout` | onde a Central avisa que a sessão acabou |

### Variáveis de ambiente do backend

Documentadas no `.env.example` da aplicação, seguindo o modelo da Central:

| Variável | Exemplo | O que é |
| --- | --- | --- |
| `CENTRAL_ISSUER` | `http://localhost:8080` | Endereço público da Central (o `iss` dos tokens). Obrigatória. |
| `CENTRAL_CLIENT_ID` | `agenda` | Gerado no cadastro do sistema na Central. Obrigatória. |
| `CENTRAL_CLIENT_SECRET` | (segredo) | Gerado no cadastro e mostrado uma vez. Obrigatória; nunca vai para o git. |
| `APP_URL` | `http://localhost:4000` | Endereço público da aplicação, usado para montar a URL de retorno. Obrigatória. |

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
  o padrão `__Host-sid` colide com o da Central e o das outras aplicações (veja
  [Rodando tudo na mesma máquina](#rodando-tudo-na-mesma-máquina)).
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

## Rodando tudo na mesma máquina

- **Uma porta por aplicação:** a Central em `http://localhost:8080` e as
  aplicações em outras portas (4000, 4100...).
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

1. **Sessão revogável.** Hoje o login devolve um JWT de 8 horas guardado no
   `localStorage`, e "Sair" só apaga o token no navegador: o token continua
   valendo até expirar. A troca é por uma sessão no servidor, em cookie
   `HttpOnly` (sessões do `@nestjs/authentication`, com store no PostgreSQL), e
   uma rota de saída que encerra a sessão. O cookie também é necessário porque
   o `/authorize` é uma navegação do navegador, que não leva o token do
   `localStorage`.
2. **Chaves de assinatura assimétricas** (ES256 ou RS256), publicadas num JWKS
   e com rotação. O `JWT_SECRET` continua sendo só da Central.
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
