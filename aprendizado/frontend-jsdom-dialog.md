---
data: 2026-12-25
area: frontend
arquivos: [frontend/src/test/setup.ts, frontend/src/components/Dialog.tsx]
status: ativa
---

# O jsdom não abre `<dialog>`

**Sintoma:** os primeiros testes das telas de administração falharam com
`TypeError: dialog.showModal is not a function` ao abrir o diálogo de novo
usuário ou sistema.

**Causa:** o jsdom (31) conhece o elemento `<dialog>` e o atributo `open`, mas
não implementa `showModal()`, `show()` nem `close()`. O `Dialog.tsx` usa o
`<dialog>` nativo, então qualquer teste que abre um diálogo quebra.

**Correção:** `frontend/src/test/setup.ts` define um `showModal()` que liga
`open` e um `close()` que desliga e dispara o evento `close`, só quando o
jsdom não os tem. Assim o diálogo aparece com o papel `dialog` e o nome do
título, e `onClose` roda como no navegador.

**Como evitar:** o polyfill não prende o foco nem trata o Esc: isso só um
navegador de verdade confere (veja a pendência de testes no navegador). Se um
teste depender desses detalhes, não o escreva no jsdom. Quando o jsdom
implementar o `<dialog>`, o polyfill deixa de agir sozinho.

**Ocorrências:** 2026-12-25 (toasts nas telas de administração).
