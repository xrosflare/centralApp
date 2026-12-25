import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiActivity, authApi, onUnauthorized, systemsApi, usersApi } from './client'

/** Troca o fetch global por uma resposta fixa e devolve o espião. */
function mockFetch(status: number, body?: unknown) {
  const response =
    body === undefined
      ? new Response(null, { status })
      : new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Erro que a promessa rejeitou, para conferir status e mensagem juntos. */
async function rejection(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => null,
    (reason: unknown) => reason,
  )
  expect(error).toBeInstanceOf(ApiError)
  return error as ApiError
}

afterEach(() => onUnauthorized(null))

describe('requisições', () => {
  it('manda o cookie da sessão e o corpo em JSON, sem header Authorization', async () => {
    const fetchMock = mockFetch(201, { id: '1' })
    const input = { name: 'Agenda', url: 'https://agenda.exemplo.com', description: null, iconUrl: null, isActive: true }

    await systemsApi.create(input)

    const [url, init] = fetchMock.mock.calls[0]
    const headers = new Headers(init?.headers)
    expect(url).toBe('/api/systems')
    expect(init?.method).toBe('POST')
    expect(init?.credentials).toBe('include')
    expect(headers.has('Authorization')).toBe(false)
    expect(headers.get('Content-Type')).toBe('application/json')
    expect(JSON.parse(String(init?.body))).toEqual(input)
  })

  it('codifica o id na URL e aceita 204 sem corpo', async () => {
    const fetchMock = mockFetch(204)

    await expect(usersApi.remove('a/b?c')).resolves.toBeUndefined()
    expect(fetchMock.mock.calls[0][0]).toBe('/api/users/a%2Fb%3Fc')
  })

  it('sair é um POST em /auth/logout', async () => {
    const fetchMock = mockFetch(204)

    await expect(authApi.logout()).resolves.toBeUndefined()

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/auth/logout')
    expect(init?.method).toBe('POST')
    expect(init?.credentials).toBe('include')
  })
})

describe('atividade da API', () => {
  it('conta a chamada enquanto ela não termina e avisa quem escuta', async () => {
    let answer!: (response: Response) => void
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(() => new Promise((resolve) => (answer = resolve))))
    const listener = vi.fn()
    const unsubscribe = apiActivity.subscribe(listener)

    const call = systemsApi.mine()
    expect(apiActivity.pending()).toBe(1)

    answer(new Response('[]', { status: 200 }))
    await call
    expect(apiActivity.pending()).toBe(0)
    expect(listener).toHaveBeenCalledTimes(2)
    unsubscribe()
  })

  it('para de contar também quando a chamada falha', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch')))

    await rejection(systemsApi.mine())

    expect(apiActivity.pending()).toBe(0)
  })
})

describe('mensagens de erro', () => {
  it('junta os erros de validação sem o prefixo do campo', async () => {
    mockFetch(400, { message: ['password: A senha precisa de um número', 'email: E-mail inválido'] })

    const error = await rejection(usersApi.create({} as never))

    expect(error.status).toBe(400)
    expect(error.message).toBe('A senha precisa de um número\nE-mail inválido')
  })

  it('explica o limite de tentativas (429)', async () => {
    mockFetch(429, { message: 'ThrottlerException: Too Many Requests' })

    const error = await rejection(authApi.login('admin', 'errada'))

    expect(error.message).toBe('Muitas tentativas seguidas. Aguarde um pouco e tente de novo.')
  })

  it('login recusado não diz se o usuário existe', async () => {
    mockFetch(401, { message: 'Invalid credentials' })

    const error = await rejection(authApi.login('ninguem', 'errada'))

    expect(error.message).toBe('Usuário ou senha inválidos.')
  })

  it('401 avisa que a sessão acabou', async () => {
    const handler = vi.fn()
    onUnauthorized(handler)
    mockFetch(401, { message: 'Unauthorized' })

    const error = await rejection(authApi.me())

    expect(handler).toHaveBeenCalledOnce()
    expect(error.message).toBe('Sua sessão terminou. Entre novamente.')
  })

  it('servidor fora do ar vira status 0 com mensagem clara', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch')))

    const error = await rejection(systemsApi.mine())

    expect(error.status).toBe(0)
    expect(error.message).toMatch(/Não foi possível conectar/)
  })
})
