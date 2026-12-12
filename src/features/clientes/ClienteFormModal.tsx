import { useState, type SubmitEvent } from 'react';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/feedback/Modal';
import { Alert } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/ToastProvider';
import { TextField } from '@/components/forms/Field';
import { ApiError } from '@/services/errors';
import { clientesService, type DatosCliente } from '@/services/flota.service';
import type { Cliente } from '@/types/api';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Cliente a editar; sin él, es un alta. */
  cliente?: Cliente | null;
  onGuardado: (cliente: Cliente) => void;
}

/**
 * WEB-002 (2026-12-01): alta y edición de clientes desde el panel
 * (POST/PUT /admin/clientes, BACK-007). No crea credenciales: el cliente
 * puede registrarse en la app con su email.
 */
export function ClienteFormModal({ open, onClose, cliente, onGuardado }: Props) {
  const toast = useToast();
  const [datos, setDatos] = useState<DatosCliente>(() => ({
    dni: cliente?.persona.dni ?? '',
    nombre: cliente?.persona.nombre ?? '',
    apellido: cliente?.persona.apellido ?? '',
    telefono: cliente?.persona.telefono ?? '',
  }));
  const [error, setError] = useState<ApiError | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cambiar = (campo: keyof DatosCliente) => (e: { target: { value: string } }) =>
    setDatos((d) => ({ ...d, [campo]: campo === 'dni' ? e.target.value.replace(/\D/g, '') : e.target.value }));

  const enviar = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (guardando) return;
    setError(null);
    setGuardando(true);
    const cuerpo: DatosCliente = {
      dni: datos.dni.trim(),
      nombre: datos.nombre.trim(),
      apellido: datos.apellido.trim(),
      telefono: datos.telefono?.trim() || null,
    };
    try {
      const res = cliente ? await clientesService.actualizar(cliente.persona_id, cuerpo) : await clientesService.crear(cuerpo);
      toast.success(cliente ? 'Cliente actualizado.' : 'Cliente creado.');
      onGuardado(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError({ message: 'No se pudo guardar el cliente.', status: null }));
    } finally {
      setGuardando(false);
    }
  };

  const tieneErroresDeCampo = Boolean(error && (error.campo('dni') || error.campo('nombre') || error.campo('apellido') || error.campo('telefono')));

  return (
    <Modal
      open={open}
      onClose={onClose}
      locked={guardando}
      size="md"
      title={cliente ? 'Editar cliente' : 'Nuevo cliente'}
      description={cliente ? 'Corrige los datos personales. El email y la contraseña los administra el cliente.' : 'Alta sin cuenta: útil para clientes que piden viajes por teléfono.'}
    >
      <form onSubmit={enviar} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {error && !tieneErroresDeCampo ? (
          <Alert tipo="error" className="sm:col-span-2">
            {error.message}
          </Alert>
        ) : null}
        <TextField id="cliente-nombre" label="Nombre" required maxLength={100} value={datos.nombre} error={error?.campo('nombre')} onChange={cambiar('nombre')} />
        <TextField id="cliente-apellido" label="Apellido" required maxLength={100} value={datos.apellido} error={error?.campo('apellido')} onChange={cambiar('apellido')} />
        <TextField
          id="cliente-dni"
          label="DNI"
          required
          inputMode="numeric"
          pattern="\d{7,8}"
          maxLength={8}
          mono
          hint="7 u 8 dígitos, sin puntos."
          value={datos.dni}
          error={error?.campo('dni')}
          onChange={cambiar('dni')}
        />
        <TextField
          id="cliente-telefono"
          label="Teléfono"
          type="tel"
          maxLength={30}
          mono
          value={datos.telefono ?? ''}
          error={error?.campo('telefono')}
          onChange={cambiar('telefono')}
        />
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={guardando}>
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
