import type { Cuenta, LoginResponse, MeResponse } from '@/features/auth/types';
import api from './api';
import { toApiError } from './errors';

interface TokenResponse {
  message: string;
  data: { token: string; token_type: 'Bearer' };
}

export const authService = {
  /** POST /auth/login. Revoca las sesiones anteriores de la cuenta (una sesión activa). */
  async login(email: string, password: string): Promise<{ token: string; cuenta: Cuenta }> {
    try {
      const res = await api.post<LoginResponse>('/auth/login', { email, password }, { skipSessionExpiry: true });
      return { token: res.data.data.token, cuenta: res.data.data.cuenta };
    } catch (error) {
      throw toApiError(error);
    }
  },

  /** GET /auth/me */
  async me(signal?: AbortSignal): Promise<Cuenta> {
    const res = await api.get<MeResponse>('/auth/me', { signal, skipSessionExpiry: true });
    return res.data.data;
  },

  /**
   * POST /auth/logout. Se puede pasar un token explícito para revocar una
   * sesión que no se llegó a guardar (por ejemplo, la de una cuenta sin rol
   * de administrador).
   */
  async logout(token?: string): Promise<void> {
    await api.post('/auth/logout', null, {
      skipSessionExpiry: true,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
  },

  /** POST /auth/refresh-token: rota el token (el anterior queda revocado). */
  async renovarToken(): Promise<string> {
    try {
      const res = await api.post<TokenResponse>('/auth/refresh-token');
      return res.data.data.token;
    } catch (error) {
      throw toApiError(error);
    }
  },

  /** POST /auth/password/olvide: siempre 202 (no revela si el email existe). */
  async olvidePassword(email: string): Promise<string> {
    try {
      const res = await api.post<{ message: string }>('/auth/password/olvide', { email }, { skipSessionExpiry: true });
      return res.data.message;
    } catch (error) {
      throw toApiError(error);
    }
  },

  /** POST /auth/password/restablecer con el código de 6 dígitos recibido por mail. */
  async restablecerPassword(datos: { email: string; codigo: string; password: string; password_confirmation: string }): Promise<string> {
    try {
      const res = await api.post<{ message: string }>('/auth/password/restablecer', datos, { skipSessionExpiry: true });
      return res.data.message;
    } catch (error) {
      throw toApiError(error);
    }
  },

  /** PUT /auth/password: devuelve el token nuevo (el anterior queda revocado). */
  async cambiarPassword(datos: { password_actual: string; password: string; password_confirmation: string }): Promise<string> {
    try {
      const res = await api.put<TokenResponse>('/auth/password', datos);
      return res.data.data.token;
    } catch (error) {
      throw toApiError(error);
    }
  },
};
