import { QueryFailedError } from 'typeorm';

export const PG_UNIQUE_VIOLATION = '23505';
export const PG_FOREIGN_KEY_VIOLATION = '23503';

interface PgDriverError {
  code?: string;
  constraint?: string;
}

function driverError(error: unknown): PgDriverError | undefined {
  if (!(error instanceof QueryFailedError)) return undefined;
  return error.driverError as PgDriverError | undefined;
}

/** Verifica o código de erro do PostgreSQL vindo de uma query do TypeORM. */
export function isPgError(error: unknown, code: string): boolean {
  return driverError(error)?.code === code;
}

/** Nome da constraint violada (ex.: `uq_users_email`), quando houver. */
export function pgConstraint(error: unknown): string | undefined {
  return driverError(error)?.constraint;
}
