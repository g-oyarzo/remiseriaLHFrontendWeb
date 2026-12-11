import { useState, type SubmitEvent } from 'react';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/feedback/Modal';
import { Alert } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/ToastProvider';
import { TextField } from '@/components/forms/Field';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/services/errors';

/**
 * WEB-005 (2026-12-01): cambio de la propia contraseña (PUT /auth/password).
 * El backend revoca todas las sesiones y devuelve un token nuevo, que el
 * contexto guarda: la sesión actual sigue abierta.
 */
export function CambiarPasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { cambiarPassword } = useAuth();
  const toast = useToast();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [error, setError] = useState<ApiError | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cerrar = () => {
    if (guardando) return;
    setActual('');
    setNueva('');
    setConfirmacion('');
    setError(null);
    onClose();
  };

  const enviar = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (guardando) return;
    setError(null);
    if (nueva !== confirmacion) {
      setError(new ApiError({ message: 'Revisá los datos.', status: 422, fieldErrors: { password_confirmation: ['Las contraseñas no coinciden.'] } }));
      return;
    }
    setGuardando(true);
    try {
      await cambiarPassword({ password_actual: actual, password: nueva, password_confirmation: confirmacion });
      toast.success('Tu contraseña se actualizó. Las demás sesiones se cerraron.');
      setGuardando(false);
      cerrar();
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError({ message: 'No se pudo cambiar la contraseña.', status: null }));
      setGuardando(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={cerrar}
      locked={guardando}
      size="sm"
      title="Cambiar contraseña"
      description="Al cambiarla se cierran las sesiones abiertas en otros equipos."
    >
      <form onSubmit={enviar} className="flex flex-col gap-4">
        {error && !error.campo('password_actual') && !error.campo('password') && !error.campo('password_confirmation') ? (
          <Alert tipo="error">{error.message}</Alert>
        ) : null}
        <TextField
          id="cambiar-actual"
          label="Contraseña actual"
          type="password"
          autoComplete="current-password"
          required
          value={actual}
          error={error?.campo('password_actual')}
          onChange={(e) => setActual(e.target.value)}
        />
        <TextField
          id="cambiar-nueva"
          label="Nueva contraseña"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          hint="Mínimo 8 caracteres, distinta de la actual."
          value={nueva}
          error={error?.campo('password')}
          onChange={(e) => setNueva(e.target.value)}
        />
        <TextField
          id="cambiar-confirmacion"
          label="Repetir nueva contraseña"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          value={confirmacion}
          error={error?.campo('password_confirmation')}
          onChange={(e) => setConfirmacion(e.target.value)}
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={cerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button type="submit" loading={guardando}>
            Guardar
          </Button>
        </div>
      </form>
    </Modal>
  );
}
