import type {
  AdminUser,
  AuthOptions,
  LoginResponse,
  NewUserInput,
  SignupData,
  System,
  SystemInput,
  User,
  UserChanges,
} from './types'

const BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')
const TOKEN_KEY = 'central.token'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

let unauthorizedHandler: (() => void) | null = null

/** Chamado quando a API recusa o token salvo (expirado, usuário desativado...). */
export function onUnauthorized(handler: (() => void) | null) {
  unauthorizedHandler = handler
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  json?: unknown
}

async function request<T>(path: string, { json, headers, ...init }: RequestOptions = {}): Promise<T> {
  const token = tokenStorage.get()
  const finalHeaders = new Headers(headers)
  finalHeaders.set('Accept', 'application/json')
  if (token) finalHeaders.set('Authorization', `Bearer ${token}`)
  if (json !== undefined) finalHeaders.set('Content-Type', 'application/json')

  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: finalHeaders,
      body: json === undefined ? undefined : JSON.stringify(json),
    })
  } catch {
    throw new ApiError(0, 'Não foi possível conectar ao servidor. Verifique se a API está rodando.')
  }

  if (response.status === 204) return undefined as T

  const data: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401 && token) unauthorizedHandler?.()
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
  /** Cria uma conta de usuário comum e já devolve o token (só com o cadastro aberto). */
  signup: (data: SignupData) =>
    request<LoginResponse>('/auth/signup', { method: 'POST', json: data }),
  options: () => request<AuthOptions>('/auth/options'),
  me: () => request<User>('/auth/me'),
}

const byId = (base: string, id: string) => `${base}/${encodeURIComponent(id)}`

export const systemsApi = {
  mine: () => request<System[]>('/systems/mine'),
  // Administração
  list: () => request<System[]>('/systems'),
  create: (data: SystemInput) => request<System>('/systems', { method: 'POST', json: data }),
  update: (id: string, data: Partial<SystemInput>) =>
    request<System>(byId('/systems', id), { method: 'PATCH', json: data }),
  remove: (id: string) => request<void>(byId('/systems', id), { method: 'DELETE' }),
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
