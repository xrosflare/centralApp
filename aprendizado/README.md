# Aprendizado

Registro do que já quebrou nesta aplicação e de como evitar que se repita. O
objetivo é que o Claude, e quem mais trabalhar aqui, erre menos sem precisar
reler o histórico inteiro:

- o [INDICE.md](INDICE.md) tem uma regra por linha e fica sempre no contexto
  (o `CLAUDE.md` o importa);
- o arquivo de cada lição só é lido quando a tarefa mexe naquela área.

## Quando registrar

Sempre que, durante uma tarefa:

- um teste falhar sem ser de propósito. O teste escrito para reproduzir um bug
  antes da correção deve falhar, então não conta;
- lint, build, migration, Docker ou algum comando quebrar;
- um bug aparecer na revisão, no navegador ou em produção;
- uma suposição sobre o código, o banco ou o ambiente se mostrar errada.

Registre depois de corrigir, com a causa já entendida, e antes de dar a tarefa
como pronta. No resumo da tarefa, diga qual lição criou ou atualizou.

## Antes de criar

Procure no índice e na pasta (`grep -ril "<arquivo ou mensagem de erro>" aprendizado/`).
Se a mesma causa já estiver registrada, **atualize a lição existente**:
acrescente a data em "Ocorrências" e melhore o "Como evitar". Lição que se
repete pede uma proteção automática (veja [Promover](#promover)).

## Como escrever

Crie um arquivo `aprendizado/<area>-<resumo-curto>.md`, em minúsculas e com
hífens (ex.: `frontend-css-largura-percentual.md`). As áreas são: `backend`,
`frontend`, `testes`, `banco`, `docker`, `git` e `ferramentas`.

```markdown
---
data: AAAA-MM-DD
area: frontend
arquivos: [frontend/src/components/Dialog.tsx]
status: ativa
---

# O erro em uma frase

**Sintoma:** o que se viu: comando e um trecho curto da mensagem de erro.

**Causa:** por que aconteceu.

**Correção:** o que foi feito (arquivo, commit ou teste que agora cobre o caso).

**Como evitar:** a regra prática para a próxima vez.

**Ocorrências:** AAAA-MM-DD (tarefa em poucas palavras).
```

Depois, acrescente uma linha na seção da área no [INDICE.md](INDICE.md), com a
mesma regra do "Como evitar" resumida:

```markdown
- [Título curto](arquivo.md): a regra em uma frase.
```

Cuidados:

- **Curto:** a lição deve caber numa tela. O que não ajuda a evitar o erro fica
  de fora.
- **Sem segredos:** nada de senhas, tokens, conteúdo de `.env` nem dados
  pessoais nas mensagens copiadas. As contas de desenvolvimento documentadas
  podem aparecer.
- **Aponte para o código:** cite o arquivo e, se houver, o teste que cobre o caso.
- **Fato, não suposição:** se a causa não ficou clara, diga isso.

## Promover

A melhor lição é a que não depende de ser lida. Quando der, transforme-a em:

1. um teste ou uma regra de lint que pegue o erro sozinho;
2. uma regra no `CLAUDE.md` ou no `TESTES.md`, se valer para o projeto todo.

Depois de promovida, troque o `status` para `"promovida: <onde>"` (com aspas,
por causa dos dois-pontos) e tire a linha do índice: o arquivo fica como
histórico. Se o índice passar de umas 80 linhas,
junte as lições parecidas e promova as que se repetem.
