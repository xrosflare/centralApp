import type { System } from './system.entity.js';

export interface SystemResponse {
  id: string;
  name: string;
  description: string | null;
  url: string;
  iconUrl: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function toSystemResponse(system: System): SystemResponse {
  return {
    id: system.id,
    name: system.name,
    description: system.description,
    url: system.url,
    iconUrl: system.iconUrl,
    isActive: system.isActive,
    createdAt: system.createdAt,
    updatedAt: system.updatedAt,
  };
}
