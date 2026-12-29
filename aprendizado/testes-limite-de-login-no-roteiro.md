---
data: 2026-12-28
area: testes
arquivos: []
status: ativa
---

# O roteiro dos navegadores parou no limite de login

**Sintoma:** depois de algumas rodadas seguidas, um dos navegadores não passava do login, com
429 no console. Os outros dois passavam.

**Causa:** o login tem um limite próprio de tentativas por minuto, e o `THROTTLE_LIMIT` da
pilha de teste não o muda. Os três navegadores saem do mesmo IP e dividem a conta.

**Correção:** reiniciar só a API da pilha de teste antes de repetir (a contagem fica em
memória).

**Como evitar:** um login por navegador em cada rodada e um reinício entre rodadas próximas.
Não afrouxe o limite nem ignore o 429 no roteiro: ele é proteção e tem de continuar visível.

**Ocorrências:** 2026-12-28 (nome novo e fotos na tela de entrada).
