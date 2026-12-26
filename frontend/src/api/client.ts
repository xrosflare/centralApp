import type {
  AdminSystem,
  AdminUser,
  AuthOptions,
  IntegrationInput,
  IntegrationResult,
  LoginResponse,
  NewUserInput,
  SignupData,
  System,
  SystemInput,
  User,
  UserChanges,
} from './types'

const BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

let unauthorizedHandler: (() => void) | null = null

/**
 * Chamado a cada 401 da API: sem sessão, ou a sessão acabou (saiu em outra
 * aba, ficou parada demais, usuário desativado...). Quem registra decide se
 * havia uma sessão a encerrar.
 */
export function onUnauthorized(handler: (() => void) | null) {
  unauthorizedHandler = handler
}

/** Requisições em andamento, para mostrar que a Central está trabalhando. */
let inFlight = 0
const activityListeners = new Set<() => void>()

function changeInFlight(delta: number) {
  inFlight += delta
  for (const listener of activityListeners) listener()
}

export const apiActivity = {
  subscribe(listener: () => void) {
    activityListeners.add(listener)
    return () => {
      activityListeners.delete(listener)
    }
  },
  pending: () => inFlight,
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  json?: unknown
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  changeInFlight(1)
  try {
    return await send<T>(path, options)
  } finally {
    changeInFlight(-1)
  }
}

async function send<T>(path: string, { json, headers, ...init }: RequestOptions): Promise<T> {
  const finalHeaders = new Headers(headers)
  finalHeaders.set('Accept', 'application/json')
  if (json !== undefined) finalHeaders.set('Content-Type', 'application/json')

  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      // A sessão vai no cookie HttpOnly, que o JavaScript não lê: o navegador
      // o manda sozinho, também para uma API em outra origem (VITE_API_URL).
      credentials: 'include',
      headers: finalHeaders,
      body: json === undefined ? undefined : JSON.stringify(json),
    })
  } catch {
    throw new ApiError(0, 'Não foi possível conectar ao servidor. Verifique se a API está rodando.')
  }

  if (response.status === 204) return undefined as T

  const data: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401) unauthorizedHandler?.()
    throw new ApiError(response.status, errorMessage(response.status, data))
  }
  return data as T
}

function errorMessage(status: number, data: unknown): string {
  if (status === 429) return 'Muitas tentativas seguidas. Aguarde um pouco e tente de novo.'
  const message = (data as { message?: unknown } | null)?.message
  // Erros de validação vêm como "campo: mensagem"; as mensagens já dizem qual é o campo.
  if (Array.isArray(message)) return message.map((item) => String(item).replace(/^[\w.]+: /, '')).join('\n')
  if (typeof message === 'string' && status !== 401) return message
  if (status === 401) return 'Sua sessão terminou. Entre novamente.'
  return 'O servidor não conseguiu atender o pedido. Tente de novo em instantes.'
}

export const authApi = {
  login: async (login: string, password: string) => {
    try {
      return await request<LoginResponse>('/auth/login', {
        method: 'POST',
        json: { login, password },
      })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        throw new ApiError(401, 'Usuário ou senha inválidos.')
      }
      throw error
    }
  },
  /** Cria uma conta de usuário comum e já abre a sessão (só com o cadastro aberto). */
  signup: (data: SignupData) =>
    request<LoginResponse>('/auth/signup', { method: 'POST', json: data }),
  /** Encerra a sessão no servidor: o cookie deixa de valer na hora. */
  logout: () => request<void>('/auth/logout', { method: 'POST' }),
  options: () => request<AuthOptions>('/auth/options'),
  me: () => request<User>('/auth/me'),
}

const byId = (base: string, id: string) => `${base}/${encodeURIComponent(id)}`

export const systemsApi = {
  mine: () => request<System[]>('/systems/mine'),
  // Administração
  list: () => request<AdminSystem[]>('/systems'),
  create: (data: SystemInput) => request<AdminSystem>('/systems', { method: 'POST', json: data }),
  update: (id: string, data: Partial<SystemInput>) =>
    request<AdminSystem>(byId('/systems', id), { method: 'PATCH', json: data }),
  remove: (id: string) => request<void>(byId('/systems', id), { method: 'DELETE' }),
  /** Liga o login único (a resposta traz as credenciais) ou muda os endereços. */
  setIntegration: (id: string, data: IntegrationInput) =>
    request<IntegrationResult>(`${byId('/systems', id)}/integration`, { method: 'PUT', json: data }),
  /** Troca o segredo: o anterior deixa de valer na hora. */
  renewSecret: (id: string) =>
    request<IntegrationResult>(`${byId('/systems', id)}/integration/secret`, { method: 'POST' }),
  /** Desliga o login único: o sistema volta a ser só um link. */
  removeIntegration: (id: string) =>
    request<AdminSystem>(`${byId('/systems', id)}/integration`, { method: 'DELETE' }),
}

/** Administração de usuários (só administradores). */
export const usersApi = {
  list: () => request<AdminUser[]>('/users'),
  create: (data: NewUserInput) => request<AdminUser>('/users', { method: 'POST', json: data }),
  update: (id: string, data: UserChanges) =>
    request<AdminUser>(byId('/users', id), { method: 'PATCH', json: data }),
  /** Substitui a lista de sistemas liberados. */
  setSystems: (id: string, systemIds: string[]) =>
    request<AdminUser>(`${byId('/users', id)}/systems`, { method: 'PUT', json: { systemIds } }),
  remove: (id: string) => request<void>(byId('/users', id), { method: 'DELETE' }),
}
