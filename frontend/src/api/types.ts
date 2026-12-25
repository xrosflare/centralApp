export type UserRole = 'admin' | 'user'

export interface User {
  id: string
  name: string
  username: string | null
  email: string
  role: UserRole
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface System {
  id: string
  name: string
  description: string | null
  url: string
  iconUrl: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}

/** Usuário como a administração vê: com os sistemas liberados. */
export interface AdminUser extends User {
  systems: { id: string; name: string }[]
}

export interface NewUserInput {
  name: string
  username?: string
  email: string
  password: string
  role: UserRole
  isActive: boolean
  systemIds: string[]
}

export interface UserChanges {
  name?: string
  /** `null` remove o nome de usuário (o login passa a ser só pelo e-mail). */
  username?: string | null
  email?: string
  password?: string
  role?: UserRole
  isActive?: boolean
}

export interface SystemInput {
  name: string
  url: string
  description: string | null
  iconUrl: string | null
  isActive: boolean
}

export interface SignupData {
  name: string
  username: string
  email: string
  password: string
}

/** O que a tela de login precisa saber antes de o usuário entrar. */
export interface AuthOptions {
  signupEnabled: boolean
}

/** Login e cadastro: a sessão vem no cookie HttpOnly, não no corpo. */
export interface LoginResponse {
  user: User
}
