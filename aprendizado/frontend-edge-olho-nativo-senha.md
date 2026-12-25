---
data: 2026-12-25
area: frontend
arquivos: [frontend/src/components/Form.module.css, frontend/src/components/PasswordField.tsx]
status: ativa
---

# Edge mostra um segundo botão de revelar senha

**Sintoma:** no Edge, os campos de senha tinham o "olho" nativo do navegador
além do nosso botão "Mostrar".

**Causa:** o Edge acrescenta o pseudoelemento `::-ms-reveal` a todo
`input type="password"`.

**Correção:** `.input::-ms-reveal { display: none; }` em `Form.module.css`.

**Como evitar:** campo de senha sempre pelo `PasswordField`, que já usa essa
classe. Confira telas novas no Edge, o navegador dos roteiros do Playwright
neste projeto.

**Ocorrências:** 2026-12-25 (formulários com senha).
