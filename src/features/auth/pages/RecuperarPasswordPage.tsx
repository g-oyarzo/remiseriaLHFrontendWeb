import { useState, type SubmitEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import logoIcon from '@/assets/LogoIcon.svg';
import { Button } from '@/components/common/Button';
import { Alert } from '@/components/feedback/states';
import { TextField } from '@/components/forms/Field';
import { authService } from '@/services/auth.service';
import { ApiError } from '@/services/errors';

/**
 * WEB-005 (2026-12-01): recuperación de contraseña en dos pasos.
 * 1) POST /auth/password/olvide (siempre la misma respuesta).
 * 2) POST /auth/password/restablecer con el código de 6 dígitos del mail.
 */
export default function RecuperarPasswordPage() {
  const navigate = useNavigate();
  const [paso, setPaso] = useState<'email' | 'codigo'>('email');
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [password, setPassword] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [cargando, setCargando] = useState(false);

  const comoApiError = (e: unknown) => (e instanceof ApiError ? e : new ApiError({ message: 'No se pudo completar la operación.', status: null }));

  const pedirCodigo = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (cargando) return;
    setError(null);
    setCargando(true);
    try {
      setAviso(await authService.olvidePassword(email.trim()));
      setPaso('codigo');
    } catch (err) {
      setError(comoApiError(err));
    } finally {
      setCargando(false);
    }
  };

  const restablecer = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (cargando) return;
    setError(null);
    if (password !== confirmacion) {
      setError(new ApiError({ message: 'Las contraseñas no coinciden.', status: 422, fieldErrors: { password_confirmation: ['Las contraseñas no coinciden.'] } }));
      return;
    }
    setCargando(true);
    try {
      await authService.restablecerPassword({ email: email.trim(), codigo: codigo.trim(), password, password_confirmation: confirmacion });
      navigate('/login', { replace: true, state: { restablecida: true } });
    } catch (err) {
      setError(comoApiError(err));
    } finally {
      setCargando(false);
    }
  };

  const mensajeError = error
    ? error.status === 429
      ? 'Demasiados pedidos. Esperá unos minutos antes de volver a intentar.'
      : (error.campo('codigo') ?? error.campo('email') ?? error.campo('password') ?? error.message)
    : null;

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-surface font-body">
      <main className="w-full max-w-md px-4 py-8 sm:px-6">
        <div className="flex flex-col items-center rounded-xl border border-outline-variant bg-surface-container-lowest p-6 shadow-[0px_8px_16px_rgba(0,0,0,0.1)] sm:p-8">
          <img src={logoIcon} alt="Logo Remisería LH" className="mb-6 h-16 w-16 object-contain" />
          <h1 className="mb-2 text-xl font-bold text-on-surface">Recuperar contraseña</h1>
          <p className="mb-6 text-center text-sm text-on-surface-variant">
            {paso === 'email'
              ? 'Ingresá el correo de tu cuenta. Si está registrado, te enviaremos un código de 6 dígitos.'
              : 'Ingresá el código que recibiste por correo y tu nueva contraseña.'}
          </p>

          {aviso && paso === 'codigo' && !error ? (
            <Alert tipo="info" className="mb-4 w-full">
              {aviso}
            </Alert>
          ) : null}
          {mensajeError ? (
            <Alert tipo="error" className="mb-4 w-full">
              {mensajeError}
            </Alert>
          ) : null}

          {paso === 'email' ? (
            <form onSubmit={pedirCodigo} className="flex w-full flex-col gap-4">
              <TextField
                id="recuperar-email"
                label="Correo electrónico"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Button type="submit" loading={cargando}>
                Enviar código
              </Button>
            </form>
          ) : (
            <form onSubmit={restablecer} className="flex w-full flex-col gap-4">
              <TextField
                id="recuperar-codigo"
                label="Código"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                required
                mono
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
              />
              <TextField
                id="recuperar-password"
                label="Nueva contraseña"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                hint="Mínimo 8 caracteres."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <TextField
                id="recuperar-confirmacion"
                label="Repetir contraseña"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={confirmacion}
                onChange={(e) => setConfirmacion(e.target.value)}
              />
              <Button type="submit" loading={cargando}>
                Cambiar contraseña
              </Button>
              <button
                type="button"
                onClick={() => {
                  setPaso('email');
                  setError(null);
                }}
                className="text-sm font-semibold text-primary hover:underline"
              >
                Pedir otro código
              </button>
            </form>
          )}

          <Link to="/login" className="mt-6 text-sm font-semibold text-primary hover:underline">
            Volver al inicio de sesión
          </Link>
        </div>
      </main>
    </div>
  );
}
