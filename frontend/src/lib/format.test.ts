import { describe, expect, it } from 'vitest'
import { initials, normalize, plural, safeHost } from './format'

describe('safeHost', () => {
  it('devolve o host de URLs http e https', () => {
    expect(safeHost('https://agenda.exemplo.com/painel?aba=1')).toBe('agenda.exemplo.com')
    expect(safeHost('http://localhost:4000')).toBe('localhost:4000')
  })

  it.each(['javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'ftp://arquivos.exemplo.com', 'sem esquema'])(
    'recusa %s (não vira link)',
    (url) => {
      expect(safeHost(url)).toBeNull()
    },
  )
})

describe('initials', () => {
  it('usa as duas primeiras palavras, pulando as curtas como "de"', () => {
    expect(initials('Recursos Humanos')).toBe('RH')
    expect(initials('Gestão de Projetos')).toBe('GP')
  })

  it('ignora pontuação', () => {
    expect(initials('Contabilidade (teste)')).toBe('CT')
  })

  it('com uma palavra só, usa as duas primeiras letras', () => {
    expect(initials('estoque')).toBe('Es')
  })

  it('nome vazio não quebra', () => {
    expect(initials('')).toBe('')
  })
})

describe('normalize', () => {
  it('tira acentos e maiúsculas para a busca', () => {
    expect(normalize('Gestão de PROJETOS')).toBe('gestao de projetos')
  })
})

describe('plural', () => {
  it('escolhe singular só para 1', () => {
    expect(plural(1, 'usuário', 'usuários')).toBe('1 usuário')
    expect(plural(0, 'usuário', 'usuários')).toBe('0 usuários')
    expect(plural(3, 'usuário', 'usuários')).toBe('3 usuários')
  })
})
