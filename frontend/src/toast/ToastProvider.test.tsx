import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useToast, type ToastApi } from './context'
import { MAX_TOASTS, SLOW_ACTION_MS, ToastProvider } from './ToastProvider'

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

/** Promessa que o teste resolve ou rejeita quando quiser, como uma API lenta. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const messages = {
  loading: 'Salvando alterações…',
  success: (saved: { name: string }) => `Alterações em “${saved.name}” salvas.`,
  error: (error: unknown) => ({ message: 'Não foi possível salvar.', description: String((error as Error).message) }),
}

afterEach(() => {
  vi.useRealTimers()
})

describe('ToastProvider', () => {
  it('mostra o aviso de sucesso (verde) e o anuncia sem interromper o leitor de tela', () => {
    const toast = setup()

    act(() => {
      toast.success('Usuário criado.', { description: 'Já pode entrar.' })
    })

    expect(within(region()).getByRole('listitem')).toHaveAttribute('data-kind', 'success')
    expect(within(region()).getByText('Usuário criado.')).toBeVisible()
    expect(within(region()).getByText('Já pode entrar.')).toBeVisible()
    expect(politeRegion()).toHaveTextContent('Usuário criado. Já pode entrar.')
    expect(urgentRegion()).toBeEmptyDOMElement()
  })

  it('anuncia erros (vermelho) na região urgente', () => {
    const toast = setup()

    act(() => {
      toast.error('Não foi possível sair.')
    })

    expect(within(region()).getByRole('listitem')).toHaveAttribute('data-kind', 'error')
    expect(within(region()).getByText('Não foi possível sair.')).toBeVisible()
    expect(urgentRegion()).toHaveTextContent('Não foi possível sair.')
    expect(politeRegion()).toBeEmptyDOMElement()
  })

  it('não deixa a região de avisos na página quando não há aviso', () => {
    setup()

    expect(screen.queryByRole('region', { name: 'Notificações' })).not.toBeInTheDocument()
  })

  it('aviso de atenção é âmbar, educado e fica 8 segundos', () => {
    vi.useFakeTimers()
    const toast = setup()

    act(() => {
      toast.warning('Sua sessão terminou.')
    })

    expect(within(region()).getByRole('listitem')).toHaveAttribute('data-kind', 'warning')
    expect(politeRegion()).toHaveTextContent('Sua sessão terminou.')
    act(() => {
      vi.advanceTimersByTime(7999)
    })
    expect(within(region()).getByText('Sua sessão terminou.')).toBeInTheDocument()
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(screen.queryByRole('region', { name: 'Notificações' })).not.toBeInTheDocument()
  })

  it('fecha pelo botão', () => {
    const toast = setup()
    act(() => {
      toast.warning('Sua sessão terminou.')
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

  it('ação rápida mostra só o resultado, sem a espera âmbar', async () => {
    vi.useFakeTimers()
    const toast = setup()
    const save = deferred<{ name: string }>()

    act(() => {
      void toast.action(save.promise, messages)
    })
    await act(async () => {
      vi.advanceTimersByTime(SLOW_ACTION_MS - 1)
      save.resolve({ name: 'Ana Souza' })
    })
    act(() => {
      vi.advanceTimersByTime(SLOW_ACTION_MS)
    })

    const item = within(region()).getByRole('listitem')
    expect(item).toHaveAttribute('data-kind', 'success')
    expect(item).toHaveTextContent('Alterações em “Ana Souza” salvas.')
    expect(screen.queryByText('Salvando alterações…')).not.toBeInTheDocument()
  })

  it('ação lenta mostra a espera em âmbar, e o mesmo aviso fica verde quando termina', async () => {
    vi.useFakeTimers()
    const toast = setup()
    const save = deferred<{ name: string }>()

    act(() => {
      void toast.action(save.promise, messages)
    })
    act(() => {
      vi.advanceTimersByTime(SLOW_ACTION_MS)
    })
    const item = within(region()).getByRole('listitem')
    expect(item).toHaveAttribute('data-kind', 'loading')
    expect(item).toHaveTextContent('Salvando alterações…')
    expect(politeRegion()).toHaveTextContent('Salvando alterações…')

    // A espera não some sozinha, por mais que a API demore.
    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    await act(async () => {
      save.resolve({ name: 'Ana Souza' })
    })

    expect(within(region()).getAllByRole('listitem')).toEqual([item])
    expect(item).toHaveAttribute('data-kind', 'success')
    expect(item).toHaveTextContent('Alterações em “Ana Souza” salvas.')
    expect(politeRegion()).toHaveTextContent('Alterações em “Ana Souza” salvas.')
  })

  it('o resultado de uma ação lenta conta os 5 segundos a partir do fim, não do começo', async () => {
    vi.useFakeTimers()
    const toast = setup()
    const save = deferred<{ name: string }>()
    act(() => {
      void toast.action(save.promise, messages)
    })
    act(() => {
      vi.advanceTimersByTime(10_000)
    })

    await act(async () => {
      save.resolve({ name: 'Ana Souza' })
    })
    act(() => {
      vi.advanceTimersByTime(4999)
    })
    expect(within(region()).getByRole('listitem')).toHaveAttribute('data-kind', 'success')
    act(() => {
      vi.advanceTimersByTime(1)
    })

    expect(screen.queryByRole('region', { name: 'Notificações' })).not.toBeInTheDocument()
  })

  it('ação lenta que falha: a espera vira erro vermelho, urgente, e quem chamou recebe o erro', async () => {
    vi.useFakeTimers()
    const toast = setup()
    const save = deferred<{ name: string }>()
    let result!: Promise<{ name: string }>
    act(() => {
      result = toast.action(save.promise, messages)
    })
    act(() => {
      vi.advanceTimersByTime(SLOW_ACTION_MS)
    })
    const item = within(region()).getByRole('listitem')

    await act(async () => {
      save.reject(new Error('E-mail já cadastrado.'))
      await expect(result).rejects.toThrow('E-mail já cadastrado.')
    })

    expect(item).toHaveAttribute('data-kind', 'error')
    expect(item).toHaveTextContent('Não foi possível salvar.')
    expect(item).toHaveTextContent('E-mail já cadastrado.')
    expect(urgentRegion()).toHaveTextContent('Não foi possível salvar. E-mail já cadastrado.')
  })

  it('ação que falha sem mensagem de erro tira a espera e não mostra aviso vermelho', async () => {
    vi.useFakeTimers()
    const toast = setup()
    const save = deferred<void>()
    let result!: Promise<void>
    act(() => {
      result = toast.action(save.promise, { loading: 'Salvando…', success: 'Salvo.', error: () => null })
    })
    act(() => {
      vi.advanceTimersByTime(SLOW_ACTION_MS)
    })
    expect(within(region()).getByText('Salvando…')).toBeInTheDocument()

    await act(async () => {
      save.reject(new Error('sessão encerrada'))
      await result.catch(() => {})
    })

    expect(screen.queryByRole('region', { name: 'Notificações' })).not.toBeInTheDocument()
  })

  it('põe os avisos na camada do topo e os traz para a frente de um diálogo aberto depois', () => {
    const showPopover = vi.fn()
    const hidePopover = vi.fn()
    Object.assign(HTMLElement.prototype, { showPopover, hidePopover })
    const dialog = document.createElement('dialog')
    try {
      const toast = setup()

      act(() => {
        toast.success('Primeiro.')
      })
      expect(showPopover).toHaveBeenCalledOnce()
      expect(hidePopover).not.toHaveBeenCalled()

      dialog.setAttribute('open', '')
      document.body.append(dialog)
      act(() => {
        toast.error('Segundo.')
      })

      expect(hidePopover).toHaveBeenCalledOnce()
      expect(showPopover).toHaveBeenCalledTimes(2)
    } finally {
      dialog.remove()
      Reflect.deleteProperty(HTMLElement.prototype, 'showPopover')
      Reflect.deleteProperty(HTMLElement.prototype, 'hidePopover')
    }
  })

  it('useToast fora do provider explica o erro', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => renderHook(() => useToast())).toThrow('useToast precisa estar dentro de <ToastProvider>')
  })
})
