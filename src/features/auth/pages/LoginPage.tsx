import { useState, type SubmitEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import logoIcon from '@/assets/LogoIcon.svg';
import { Icon } from '@/components/common/Icon';
import { Spinner } from '@/components/common/Spinner';
import { Alert } from '@/components/feedback/states';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/services/errors';
import { esAdministrador } from '../types';

interface EstadoNavegacion {
  from?: string;
  /** Viene de /recuperar con la contraseña ya restablecida. */
  restablecida?: boolean;
}

function mensajeLogin(error: ApiError): string {
  if (error.status === 401) return 'Correo electrónico o contraseña incorrectos.';
  if (error.status === 429) {
    const minutos = error.retryAfterSeconds ? Math.ceil(error.retryAfterSeconds / 60) : null;
    return minutos
      ? `Demasiados intentos fallidos. Intentá de nuevo en ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}.`
      : 'Demasiados intentos fallidos. Esperá unos minutos antes de volver a intentar.';
  }
  return error.message;
}

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [recordar, setRecordar] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(false);
  const { login, cuenta, motivoSalida } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const estado = location.state as EstadoNavegacion | null;
  const destino = estado?.from ?? '/dashboard';

  if (cuenta && esAdministrador(cuenta)) return <Navigate to={destino} replace />;

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      await login(email, password, recordar);
      navigate(destino, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError({ message: 'No se pudo iniciar sesión.', status: null }));
      setPassword('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-surface font-body">
      <div className="absolute inset-0 bg-gradient-to-br from-surface via-surface to-surface-container-highest" aria-hidden="true" />

      <main className="relative z-10 w-full max-w-md px-4 py-8 sm:px-6">
        <div className="flex flex-col items-center rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-[0px_8px_16px_rgba(0,0,0,0.1)] sm:p-8">
          <div className="mb-6 flex h-20 w-20 items-center justify-center">
            <img src={logoIcon} alt="Logo Remisería LH" className="h-full w-full object-contain" />
          </div>

          <div className="mb-6 w-full text-center">
            <h1 className="mb-2 text-xl font-bold text-on-surface">Panel de Control</h1>
            <p className="text-sm text-on-surface-variant">Acceso exclusivo para personal autorizado</p>
          </div>

          {estado?.restablecida && !error ? (
            <Alert tipo="exito" className="mb-4 w-full">
              Contraseña restablecida. Ingresá con la nueva.
            </Alert>
          ) : null}
          {motivoSalida === 'sesion_vencida' && !error ? (
            <Alert tipo="advertencia" className="mb-4 w-full">
              Tu sesión venció o se inició en otro dispositivo. Volvé a ingresar.
            </Alert>
          ) : null}
          {motivoSalida === 'sin_permiso' && !error ? (
            <Alert tipo="error" className="mb-4 w-full">
              La cuenta guardada no tiene permisos de administrador.
            </Alert>
          ) : null}
          {error ? (
            <Alert tipo="error" className="mb-4 w-full">
              {mensajeLogin(error)}
            </Alert>
          ) : null}

          <form onSubmit={handleSubmit} className="flex w-full flex-col gap-4" noValidate={false}>
            <div className="flex flex-col gap-1">
              <label htmlFor="email" className="text-sm font-semibold text-on-surface-variant">
                Correo electrónico
              </label>
              <div className="relative">
                <Icon name="mail" className="absolute left-3 top-1/2 -translate-y-1/2 text-lg text-on-surface-variant/70" />
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  placeholder="admin@remiserialh.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full rounded border border-outline-variant bg-surface py-2 pl-10 pr-4 text-on-surface transition-all focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/20"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="password" className="text-sm font-semibold text-on-surface-variant">
                Contraseña
              </label>
              <div className="relative">
                <Icon name="lock" className="absolute left-3 top-1/2 -translate-y-1/2 text-lg text-on-surface-variant/70" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full rounded border border-outline-variant bg-surface py-2 pl-10 pr-10 text-on-surface transition-all focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant transition-colors hover:text-primary-container focus:outline-none"
                >
                  <Icon name={showPassword ? 'visibility_off' : 'visibility'} className="text-lg" />
                </button>
              </div>
            </div>

            <label className="group mt-1 flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={recordar}
                onChange={(e) => setRecordar(e.target.checked)}
                className="h-4 w-4 cursor-pointer rounded border-outline-variant accent-primary-container"
              />
              <span className="text-sm text-on-surface-variant transition-colors group-hover:text-on-surface">
                Mantener la sesión iniciada en este equipo
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded bg-primary-container px-4 py-3 font-bold text-on-primary transition-all hover:bg-primary focus:outline-none focus:ring-4 focus:ring-primary-container/30 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? <Spinner className="h-4 w-4" /> : null}
              {loading ? 'Ingresando…' : 'Iniciar sesión'}
              {!loading ? <Icon name="arrow_forward" className="text-sm font-bold" /> : null}
            </button>
          </form>

          <Link to="/recuperar" className="mt-6 text-center text-sm font-semibold text-primary hover:underline">
            ¿Olvidaste tu contraseña?
          </Link>

          <div className="mt-6 w-full border-t border-outline-variant/30 pt-4 text-center">
            <p className="text-sm text-on-surface-variant/70">© {new Date().getFullYear()} Remisería LH. Todos los derechos reservados.</p>
          </div>
        </div>
      </main>
    </div>
  );
}
