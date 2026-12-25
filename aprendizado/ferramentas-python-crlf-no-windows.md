---
data: 2026-12-25
area: ferramentas
arquivos: [.env.example, backend/.env.example, docker-compose.yml, .github/workflows/ci.yml]
status: ativa
---

# Script Python gravou arquivos com CRLF no Windows

**Sintoma:** depois de editar quatro arquivos com um script Python
(`Path.write_text`), o `git diff` avisou "CRLF will be replaced by LF" em
todos eles.

**Causa:** no Windows, `write_text()` grava em modo texto e troca cada `\n`
por `\r\n`. O `read_text()` esconde isso, porque converte de volta ao ler. O
repositório usa LF (`.gitattributes` com `eol=lf`). Os arquivos que passaram
pelo Prettier logo depois voltaram a LF sozinhos, e por isso só os outros
apareceram.

**Correção:** os quatro arquivos voltaram a LF com `sed -i 's/\r$//'`, e o
`git ls-files --eol` confirmou `w/lf`.

**Como evitar:** em script Python, grave com
`write_text(texto, encoding='utf-8', newline='\n')`. Depois de editar em lote,
rode `git ls-files --eol <arquivos>` ou veja se o `git diff` avisa de CRLF.

**Ocorrências:** 2026-12-25 (sessão revogável).
