import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useToast, type ToastApi } from './context'
import { MAX_TOASTS, ToastProvider } from './ToastProvider'

/** Renderiza o provider e devolve a API dos avisos, para chamar dentro de `act`. */
function setup(): ToastApi {
  let api: ToastApi | null = null
  function Grab() {
    api = useToast()
    return null
  }
  render(
    <ToastProvider>
      <Grab />
    </ToastProvider>,
  )
  return api!
}

const region = () => screen.getByRole('region', { name: 'Notificações' })
const politeRegion = () => document.querySelector('[aria-live="polite"]')!
const urgentRegion = () => document.querySelector('[aria-live="assertive"]')!

afterEach(() => {
  vi.useRealTimers()
})

describe('ToastProvider', () => {
  it('mostra o aviso de sucesso e o anuncia sem interromper o leitor de tela', () => {
    const toast = setup()

    act(() => {
      toast.success('Usuário criado.', { description: 'Já pode entrar.' })
    })

    expect(within(region()).getByText('Usuário criado.')).toBeVisible()
    expect(within(region()).getByText('Já pode entrar.')).toBeVisible()
    expect(politeRegion()).toHaveTextContent('Usuário criado. Já pode entrar.')
    expect(urgentRegion()).toBeEmptyDOMElement()
  })

  it('anuncia erros na região urgente', () => {
    const toast = setup()

    act(() => {
      toast.error('Não foi possível sair.')
    })

    expect(within(region()).getByText('Não foi possível sair.')).toBeVisible()
    expect(urgentRegion()).toHaveTextContent('Não foi possível sair.')
    expect(politeRegion()).toBeEmptyDOMElement()
  })

  it('não deixa a região de avisos na página quando não há aviso', () => {
    setup()

    expect(screen.queryByRole('region', { name: 'Notificações' })).not.toBeInTheDocument()
  })

  it('fecha pelo botão', () => {
    const toast = setup()
    act(() => {
      toast.info('Sua sessão terminou.')
    })

    fireEvent.click(screen.getByRole('button', { name: 'Fechar aviso' }))

    expect(screen.queryByText('Sua sessão terminou.', { selector: 'li p' })).not.toBeInTheDocument()
  })

  it('o sucesso some sozinho depois de 5 segundos', () => {
    vi.useFakeTimers()
    const toast = setup()
    act(() => {
      toast.success('Alterações salvas.')
    })

    act(() => {
      vi.advanceTimersByTime(4999)
    })
    expect(within(region()).getByText('Alterações salvas.')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(screen.queryByRole('region', { name: 'Notificações' })).not.toBeInTheDocument()
  })

  it('o erro fica mais tempo: 8 segundos', () => {
    vi.useFakeTimers()
    const toast = setup()
    act(() => {
      toast.error('Não foi possível salvar.')
    })

    act(() => {
      vi.advanceTimersByTime(7999)
    })
    expect(within(region()).getByText('Não foi possível salvar.')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(screen.queryByRole('region', { name: 'Notificações' })).not.toBeInTheDocument()
  })

  it('não some enquanto o ponteiro está em cima, e retoma o tempo que faltava', () => {
    vi.useFakeTimers()
    const toast = setup()
    act(() => {
      toast.success('Sistema excluído.')
    })
    const item = within(region()).getByRole('listitem')

    act(() => {
      vi.advanceTimersByTime(3000)
    })
    fireEvent.mouseEnter(item)
    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    expect(item).toBeInTheDocument()

    fireEvent.mouseLeave(item)
    act(() => {
      vi.advanceTimersByTime(1999)
    })
    expect(item).toBeInTheDocument()
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(item).not.toBeInTheDocument()
  })

  it('não some enquanto o foco do teclado está nele', () => {
    vi.useFakeTimers()
    const toast = setup()
    act(() => {
      toast.success('Conta criada.')
    })

    act(() => {
      screen.getByRole('button', { name: 'Fechar aviso' }).focus()
    })
    act(() => {
      vi.advanceTimersByTime(60_000)
    })

    expect(within(region()).getByText('Conta criada.')).toBeInTheDocument()
  })

  it(`mostra no máximo ${MAX_TOASTS} avisos: o mais antigo sai`, () => {
    const toast = setup()

    act(() => {
      for (let n = 1; n <= MAX_TOASTS + 1; n += 1) toast.success(`Aviso ${n}`)
    })

    const items = within(region()).getAllByRole('listitem')
    expect(items).toHaveLength(MAX_TOASTS)
    expect(within(region()).queryByText('Aviso 1')).not.toBeInTheDocument()
    expect(within(region()).getByText(`Aviso ${MAX_TOASTS + 1}`)).toBeInTheDocument()
  })

  it('useToast fora do provider explica o erro', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => renderHook(() => useToast())).toThrow('useToast precisa estar dentro de <ToastProvider>')
  })
})
