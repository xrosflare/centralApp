import type { User, UserRole } from './user.entity.js';

export interface UserResponse {
  id: string;
  name: string;
  username: string | null;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  /** Presente quando os sistemas do usuário foram carregados. */
  systems?: { id: string; name: string }[];
}

/** Mapeia explicitamente os campos públicos: o hash da senha nunca sai da API. */
export function toUserResponse(user: User): UserResponse {
  return {
    id: user.id,
    name: user.name,
    username: user.username ?? null,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    ...(user.systems && {
      systems: user.systems.map((system) => ({
        id: system.id,
        name: system.name,
      })),
    }),
  };
}
