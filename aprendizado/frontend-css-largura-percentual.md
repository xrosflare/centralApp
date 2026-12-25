---
data: 2026-12-25
area: frontend
arquivos: [frontend/src/pages/admin/Admin.module.css]
status: ativa
---

# Largura em porcentagem fez a barra de busca quebrar linha

**Sintoma:** na administração, o campo de busca e o botão "Novo usuário" caíam
em linhas diferentes mesmo com espaço sobrando (visto na captura de tela).

**Causa:** o campo tinha largura em porcentagem dentro de `.actions`, um flex
com `flex-wrap` que se dimensiona pelo conteúdo. A porcentagem depende da
largura do pai, que depende do filho: a referência é cíclica, e o navegador
resolve forçando a quebra.

**Correção:** `.search { width: 18rem; max-width: 100%; }`.

**Como evitar:** em barras de ferramentas flex com quebra, use largura em `rem`
com `max-width: 100%`. Confira a tela no navegador em largura de desktop e de
celular.

**Ocorrências:** 2026-12-25 (tela de administração).
