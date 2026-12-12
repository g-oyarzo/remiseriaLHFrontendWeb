import axios from 'axios';
import { env } from '@/config/env';
import { sessionEvents } from './sessionEvents';
import { tokenStorage } from './tokenStorage';

declare module 'axios' {
  interface AxiosRequestConfig {
    /**
     * No tratar un 401 como "sesión vencida" (por ejemplo, credenciales
     * inválidas en el login o el logout de un token ya revocado).
     */
    skipSessionExpiry?: boolean;
  }
}

/**
 * Cliente HTTP único del panel.
 * - Base: VITE_API_URL (por ejemplo http://localhost/api/v1).
 * - Siempre envía Accept: application/json (sin él, Laravel puede responder
 *   HTML o redirigir en vez de un 401 JSON).
 * - Autenticación Bearer de Sanctum.
 * - Un 401 en una ruta autenticada avisa al AuthContext (sesión vencida o
 *   revocada por un login en otro dispositivo: una sesión activa por cuenta).
 */
const api = axios.create({
  baseURL: env.apiUrl,
  timeout: 20_000,
  headers: {
    Accept: 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token && !config.headers.Authorization) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401 && !error.config?.skipSessionExpiry) {
      if (tokenStorage.get()) {
        tokenStorage.clear();
        sessionEvents.emitExpired();
      }
    }
    return Promise.reject(error);
  },
);

export default api;
