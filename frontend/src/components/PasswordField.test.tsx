import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PasswordField } from './PasswordField'

function renderField(onChange = vi.fn()) {
  render(
    <PasswordField
      id="senha"
      label="Senha"
      value=""
      onChange={onChange}
      autoComplete="new-password"
      hint="Pelo menos 8 caracteres, com letra e número."
    />,
  )
  return { input: screen.getByLabelText('Senha'), onChange }
}

describe('PasswordField', () => {
  it('começa escondido e "Mostrar" alterna a visibilidade', async () => {
    const user = userEvent.setup()
    const { input } = renderField()
    expect(input).toHaveAttribute('type', 'password')

    await user.click(screen.getByRole('button', { name: 'Mostrar' }))
    expect(input).toHaveAttribute('type', 'text')
    expect(screen.getByRole('button', { name: 'Ocultar' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('button', { name: 'Ocultar' }))
    expect(input).toHaveAttribute('type', 'password')
  })

  it('avisa cada tecla digitada', async () => {
    const user = userEvent.setup()
    const { input, onChange } = renderField()

    await user.type(input, 'a1')

    // Campo controlado com value fixo: cada tecla chega sozinha.
    expect(onChange).toHaveBeenNthCalledWith(1, 'a')
    expect(onChange).toHaveBeenNthCalledWith(2, '1')
  })

  it('liga a dica ao campo para leitores de tela', () => {
    const { input } = renderField()
    expect(input).toHaveAccessibleDescription('Pelo menos 8 caracteres, com letra e número.')
    expect(input).toBeRequired()
  })
})
