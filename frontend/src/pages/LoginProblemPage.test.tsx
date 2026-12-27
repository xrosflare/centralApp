import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithAuth } from '../test/auth'
import { LoginProblemPage } from './LoginProblemPage'

const open = (query: string) =>
  renderWithAuth(<LoginProblemPage />, { state: { status: 'anonymous' }, path: `/problema-no-login${query}` })

describe('LoginProblemPage', () => {
  it('explica o erro em português e mostra o código para o administrador', () => {
    open('?codigo=invalid_client')
    expect(screen.getByRole('alert')).toHaveTextContent('A Central não reconhece este sistema')
    expect(screen.getByText('invalid_client')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Voltar para a Central' })).toHaveAttribute('href', '/')
  })

  it('erro desconhecido ganha um texto geral, com o código', () => {
    open('?codigo=erro_novo')
    expect(screen.getByRole('alert')).toHaveTextContent('O login foi interrompido.')
    expect(screen.getByText('erro_novo')).toBeVisible()
  })

  it.each(['', '?codigo=Ligue+para+0800', '?codigo=constructor()'])('não repete na tela um texto qualquer (%s)', (query) => {
    open(query)
    expect(screen.getByRole('alert')).toHaveTextContent('O login foi interrompido.')
    expect(screen.queryByText(/Código para o administrador/)).not.toBeInTheDocument()
  })
})
