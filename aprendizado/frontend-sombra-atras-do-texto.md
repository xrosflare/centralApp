---
data: 2026-12-28
area: frontend
arquivos: [frontend/src/components/Collage.module.css, frontend/src/components/AuthLayout.module.css]
status: ativa
---

# O nome saía da sombra numa janela baixa

**Sintoma:** na tela de entrada, com a janela em 1366×500, o fim do nome ficava sobre a foto
clara do tênis, com contraste 1,0. Em 1366×768 estava tudo certo.

**Causa:** a sombra ia até 22% da altura do painel, e o nome tem tamanho e margem que não
dependem da altura. Com a janela mais baixa, a sombra encolheu e o nome não.

**Correção:** o painel publica a margem e o tamanho do nome (`--brand-space`,
`--brand-size`), e a sombra vai até onde cada texto termina. O pior contraste passou a 8,0.

**Como evitar:** sombra atrás de texto usa as medidas do texto, nunca uma parte da caixa. Nas
conferências, inclua uma janela larga e baixa (1366×500) e meça o contraste: esconda o texto,
fotografe a área dele e compare a cor do texto com o ponto mais claro do fundo.

**Ocorrências:** 2026-12-28 (fotos na tela de entrada).
