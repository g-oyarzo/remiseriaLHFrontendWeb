import type { Persona, RolCuenta } from '@/types/api';

/**
 * Cuenta autenticada tal como la devuelven POST /auth/login y GET /auth/me.
 * El backend serializa el rol en minúsculas ("administrador", "cliente",
 * "conductor"); ver App\Enums\RolPersona.
 */
export interface Cuenta {
  id: number;
  email: string;
  rol: RolCuenta;
  persona: Persona;
}

export interface LoginResponse {
  message: string;
  data: {
    token: string;
    token_type: 'Bearer';
    cuenta: Cuenta;
  };
}

export interface MeResponse {
  data: Cuenta;
}

/** Normaliza el rol para compararlo sin depender de mayúsculas o espacios. */
export function esAdministrador(cuenta: Pick<Cuenta, 'rol'> | null | undefined): boolean {
  return (cuenta?.rol ?? '').toString().trim().toLowerCase() === 'administrador';
}
