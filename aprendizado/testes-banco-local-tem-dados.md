---
data: 2026-12-25
area: testes
arquivos: [backend/test/auth.e2e-spec.ts]
status: "promovida: TESTES.md, seção Como escrever"
---

# O banco local não está vazio

**Sintoma:** um roteiro de teste no navegador esperava a lista de sistemas
vazia e falhou: o banco de desenvolvimento já tinha sistemas cadastrados à mão
pela pessoa que desenvolve.

**Causa:** supor que o banco só tem o que o seed cria.

**Correção:** o roteiro passou a criar os próprios sistemas, com "(teste)" no
nome, e a apagá-los no fim. Os sistemas que já existiam não foram tocados.

**Como evitar:** e2e e roteiros de navegador nunca supõem banco vazio nem
contagem fixa. Conferem só o que eles mesmos criaram, com nomes
identificáveis, apagam tudo em `finally` e nunca apagam o que não criaram.

**Ocorrências:** 2026-12-25 (tela de administração).
