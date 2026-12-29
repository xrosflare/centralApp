import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { AuthLayout } from './AuthLayout'

const brand = () => within(screen.getByRole('region', { name: 'Central dos Seus Apps' }))

describe('Lado da marca, nas telas de entrada', () => {
  it('mostra o nome e a frase dos apps', () => {
    render(<AuthLayout />, { wrapper: MemoryRouter })

    expect(brand().getByRole('heading', { level: 1, name: 'Central dos Seus Apps' })).toBeVisible()
    expect(brand().getByText('Um único acesso para todos os seus apps.')).toBeVisible()
  })

  it('o fundo tem as fotos dos apps, que são enfeite para quem ouve a tela', () => {
    const { container } = render(<AuthLayout />, { wrapper: MemoryRouter })

    expect(container.querySelectorAll('img')).toHaveLength(4)
    expect(brand().queryByRole('img')).not.toBeInTheDocument()
  })
})
