import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { esAdministrador, type Cuenta } from '@/features/auth/types';
import { authService } from '@/services/auth.service';
import { ApiError, toApiError } from '@/services/errors';
import { sessionEvents } from '@/services/sessionEvents';
import { tokenStorage } from '@/services/tokenStorage';

export type MotivoSalida = 'sesion_vencida' | 'sin_permiso' | null;

interface AuthContextType {
  cuenta: Cuenta | null;
  /** Verificando el token guardado contra GET /auth/me. */
  isLoading: boolean;
  /** Por qué se cerró la sesión sin que el usuario lo pidiera (se muestra en el login). */
  motivoSalida: MotivoSalida;
  login: (email: string, password: string, recordar: boolean) => Promise<void>;
  logout: () => Promise<void>;
  /** PUT /auth/password: guarda el token nuevo que devuelve el backend. */
  cambiarPassword: (datos: { password_actual: string; password: string; password_confirmation: string }) => Promise<void>;
}

/**
 * WEB-004 (2026-12-01): el token de Sanctum vence a las 24 h. Con la sesión
 * abierta se rota cuando supera esta antigüedad, igual que la app móvil.
 */
export const ROTAR_TOKEN_DESPUES_MS = 12 * 60 * 60 * 1000;
const REVISAR_ROTACION_CADA_MS = 5 * 60 * 1000;

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const MENSAJE_SOLO_ADMIN = 'Acceso exclusivo para administradores. Tu cuenta no tiene permisos para ingresar al panel.';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [cuenta, setCuenta] = useState<Cuenta | null>(null);
  const [isLoading, setIsLoading] = useState(() => tokenStorage.get() !== null);
  const [motivoSalida, setMotivoSalida] = useState<MotivoSalida>(null);

  // Restaurar la sesión guardada.
  useEffect(() => {
    if (!tokenStorage.get()) return;
    const controlador = new AbortController();
    authService
      .me(controlador.signal)
      .then((me) => {
        if (esAdministrador(me)) {
          setCuenta(me);
        } else {
          tokenStorage.clear();
          setMotivoSalida('sin_permiso');
        }
      })
      .catch((error: unknown) => {
        if (controlador.signal.aborted) return;
        const apiError = toApiError(error);
        // Sin conexión no se descarta el token: puede ser una caída transitoria.
        if (apiError.status === 401 || apiError.status === 403) {
          tokenStorage.clear();
          setMotivoSalida('sesion_vencida');
        }
      })
      .finally(() => {
        if (!controlador.signal.aborted) setIsLoading(false);
      });
    return () => controlador.abort();
  }, []);

  // Un 401 en cualquier pedido (token vencido o revocado por otro login).
  useEffect(
    () =>
      sessionEvents.onExpired(() => {
        setCuenta(null);
        setMotivoSalida('sesion_vencida');
      }),
    [],
  );

  const login = useCallback(async (email: string, password: string, recordar: boolean) => {
    const { token, cuenta: nueva } = await authService.login(email.trim(), password);
    if (!esAdministrador(nueva)) {
      // El backend emitió un token para una cuenta de cliente o conductor:
      // se revoca de inmediato y no se guarda.
      await authService.logout(token).catch(() => undefined);
      throw new ApiError({ message: MENSAJE_SOLO_ADMIN, status: 403 });
    }
    tokenStorage.set(token, recordar);
    setMotivoSalida(null);
    setCuenta(nueva);
  }, []);

  // WEB-004: rotación periódica del token mientras la sesión está abierta.
  useEffect(() => {
    if (!cuenta) return;
    let enCurso = false;
    const revisar = () => {
      if (enCurso || !tokenStorage.get()) return;
      if (Date.now() - tokenStorage.emitidoEn() < ROTAR_TOKEN_DESPUES_MS) return;
      enCurso = true;
      authService
        .renovarToken()
        .then((token) => tokenStorage.reemplazar(token))
        // Un 401 ya lo maneja el interceptor (sesión vencida); otros errores
        // (red) se reintentan en la próxima revisión.
        .catch(() => undefined)
        .finally(() => {
          enCurso = false;
        });
    };
    revisar();
    const intervalo = window.setInterval(revisar, REVISAR_ROTACION_CADA_MS);
    return () => window.clearInterval(intervalo);
  }, [cuenta]);

  const cambiarPassword = useCallback(
    async (datos: { password_actual: string; password: string; password_confirmation: string }) => {
      const token = await authService.cambiarPassword(datos);
      tokenStorage.reemplazar(token);
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      if (tokenStorage.get()) await authService.logout();
    } catch {
      // Aunque falle la revocación remota (sin conexión), se cierra localmente.
    } finally {
      tokenStorage.clear();
      setMotivoSalida(null);
      setCuenta(null);
    }
  }, []);

  const valor = useMemo(
    () => ({ cuenta, isLoading, motivoSalida, login, logout, cambiarPassword }),
    [cuenta, isLoading, motivoSalida, login, logout, cambiarPassword],
  );

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return context;
}
