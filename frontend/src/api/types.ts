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

export interface LoginResponse {
  accessToken: string
  tokenType: 'Bearer'
  expiresIn: number
  user: User
}
