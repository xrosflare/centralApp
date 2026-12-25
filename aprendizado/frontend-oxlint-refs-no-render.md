---
data: 2026-12-25
area: frontend
arquivos: [frontend/src/components/Dialog.tsx]
status: ativa
---

# `react(refs)`: ref usado durante o render no Dialog

**Sintoma:** `npm run lint` no frontend acusou
`react(refs): Cannot access refs during render` em `components/Dialog.tsx`.

**Causa:** o `close`, que lia `ref.current`, era criado no render e passado aos
filhos (`children(close)`). Um filho poderia chamá-lo durante o próprio render.

**Correção:** o elemento passou a ficar em estado, por callback ref:
`const [dialog, setDialog] = useState<HTMLDialogElement | null>(null)` e
`<dialog ref={setDialog}>`. O `close` usa `dialog`.

**Como evitar:** valor que o render usa ou entrega aos filhos vem de estado ou
de callback ref. `useRef` só é lido em efeitos e handlers.

**Ocorrências:** 2026-12-25 (diálogos da administração).
