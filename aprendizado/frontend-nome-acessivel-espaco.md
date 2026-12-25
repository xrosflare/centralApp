---
data: 2026-12-25
area: frontend
arquivos: [frontend/src/pages/admin/UsersAdminPage.tsx, frontend/src/pages/admin/SystemsAdminPage.tsx]
status: ativa
---

# Espaço dentro do texto oculto sumiu do nome do botão

**Sintoma:** `getByRole('button', { name: 'Editar Ana Souza' })` não achava o
botão, que estava na tela. O nome calculado era `EditarAna Souza`.

**Causa:** o botão era `Editar<span className="visually-hidden"> {nome}</span>`,
com o espaço dentro do `span`. O cálculo do nome acessível do jsdom (e de
alguns leitores de tela) apara o texto de cada elemento antes de juntar, e o
espaço some.

**Correção:** o espaço saiu do `span`: `Editar{' '}<span className="visually-hidden">{nome}</span>`.

**Como evitar:** em texto oculto que completa um rótulo visível, deixe o
espaço fora do elemento oculto. Teste o botão pelo nome completo
(`getByRole('button', { name: ... })`), que é o que o leitor de tela lê.

**Ocorrências:** 2026-12-25 (toasts nas telas de administração).
