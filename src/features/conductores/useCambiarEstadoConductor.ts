import { useState } from 'react';
import { createElement } from 'react';
import { useConfirm } from '@/components/feedback/ConfirmProvider';
import { useToast } from '@/components/feedback/ToastProvider';
import { conductoresService } from '@/services/conductores.service';
import { ApiError } from '@/services/errors';
import type { Conductor } from '@/types/api';
import { nombreCompleto } from '@/utils/format';

/**
 * Baja lógica / reactivación (PATCH /admin/conductores/{id}/estado), con
 * confirmación. La baja revoca las sesiones del conductor, le quita el
 * vehículo y falla si tiene viajes activos o reservas.
 */
export function useCambiarEstadoConductor(alTerminar: () => void) {
  const confirm = useConfirm();
  const toast = useToast();
  const [procesando, setProcesando] = useState<number | null>(null);

  const cambiar = async (c: Pick<Conductor, 'persona_id' | 'estado' | 'persona'>) => {
    const baja = c.estado === 'activo';
    const nombre = nombreCompleto(c.persona);
    const ok = await confirm({
      title: baja ? `Dar de baja a ${nombre}` : `Reactivar a ${nombre}`,
      message: baja
        ? createElement(
            'div',
            { className: 'flex flex-col gap-2' },
            createElement('p', null, 'El conductor no podrá iniciar sesión ni recibir viajes, y se cerrarán sus sesiones abiertas.'),
            createElement('p', null, 'Se le quitará el vehículo asignado. El legajo y su historial de viajes se conservan.'),
          )
        : 'El conductor podrá volver a iniciar sesión. Recordá asignarle un vehículo para que reciba viajes.',
      confirmLabel: baja ? 'Dar de baja' : 'Reactivar',
      tone: baja ? 'danger' : 'primary',
    });
    if (!ok) return;
    setProcesando(c.persona_id);
    try {
      const res = await conductoresService.cambiarEstado(c.persona_id, baja ? 'eliminado' : 'activo');
      toast.success(res.message);
      alTerminar();
    } catch (e) {
      const error = e instanceof ApiError ? e : null;
      const detalle = error ? Object.values(error.fieldErrors).flat()[0] : undefined;
      toast.error(detalle ?? error?.message ?? 'No se pudo cambiar el estado.');
    } finally {
      setProcesando(null);
    }
  };

  return { cambiar, procesando };
}
