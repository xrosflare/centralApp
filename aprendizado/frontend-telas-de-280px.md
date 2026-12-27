---
data: 2026-12-26
area: frontend
arquivos: [frontend/src/components/AuthLayout.module.css, frontend/src/pages/admin/Admin.module.css, frontend/src/components/Form.module.css]
status: ativa
---

# Em 280 e 320 px, as telas saíam pela lateral

**Sintoma:** no login, 36 px de rolagem lateral em 280 px; na administração, 85 px
em 280 e 45 px em 320, com "Salvar" e "Copiar" cortados nos diálogos. O texto de
um botão de duas linhas encostava na borda.

**Causa:** quatro coisas que impedem um elemento de encolher:

- coluna `1fr` cresce com o conteúdo, porque o mínimo dela é `auto`;
- item de um flex não fica menor que o conteúdo (`min-width: auto`);
- rodapé de diálogo sem `flex-wrap` e botão com `height` fixa;
- `.visually-hidden` é `position: absolute`: dentro de um bloco que rola sem
  `position: relative`, escapa da rolagem e alarga a página. O Firefox não mostra
  esse caso; o Chrome e o WebKit, sim.

**Correção:** `minmax(0, 1fr)`, `min-width: 0`, `flex-wrap: wrap`, `min-height` no
lugar de `height` e `position: relative` no `.tableWrap`.

**Como evitar:** tela nova é medida a partir de 280 px, no Chrome, no Firefox e no
WebKit, e a foto da menor largura é olhada: o texto encostado na borda do botão
não aparece na medição.

**Ocorrências:** 2026-12-26 (login único).
