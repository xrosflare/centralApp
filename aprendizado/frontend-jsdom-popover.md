---
data: 2026-12-25
area: frontend
arquivos: [frontend/src/toast/ToastProvider.tsx]
status: ativa
---

# O jsdom esconde `popover`, mas não sabe abrir

**Sintoma:** depois de pôr `popover="manual"` na região dos avisos (para ela
ficar na camada do topo, por cima de diálogos), 14 testes falharam com
`Unable to find an accessible element with the role "region" and name
"Notificações"`, embora a `<section>` aparecesse no HTML impresso.

**Causa:** suposição errada. O jsdom (31) aplica a regra do navegador que
deixa `[popover]` fechado com `display: none`, mas não implementa
`showPopover()` nem `hidePopover()`. O elemento nunca abre, e a Testing
Library o trata como invisível.

**Correção:** o `ToastProvider` só põe o atributo `popover` quando
`HTMLElement.prototype.showPopover` existe. No jsdom (e em navegador sem
popover) os avisos ficam por cima só pelo `z-index`. O teste da camada do
topo define `showPopover`/`hidePopover` falsos no protótipo e os apaga no
`finally`.

**Como evitar:** antes de usar uma API nova do navegador numa tela testada no
jsdom, confira num teste rápido o que o jsdom faz com ela (estilo aplicado e
métodos existentes), não só se o método existe. Comportamento da camada do
topo (ficar por cima do fundo de um diálogo) só se confere num navegador de
verdade.

**Ocorrências:** 2026-12-25 (avisos no canto superior direito).
