import { useState } from 'react';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/feedback/Modal';
import { Alert } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/ToastProvider';
import { Segmented, SelectField, TextAreaField } from '@/components/forms/Field';
import { useSubmit } from '@/hooks/useSubmit';
import { pagosService } from '@/services/pagos.service';
import type { Pago } from '@/types/api';
import { formatFechaHora, formatMonto } from '@/utils/format';
import { METODO_PAGO } from '@/utils/labels';

const ACCIONES_REINTEGRABLES = ['mercadopago_aprobado_sin_aplicar', 'mercadopago_importe_no_coincide'];

/** Operaciones de Mercado Pago que el historial marca como reintegrables (cobros dobles o tardíos). */
// eslint-disable-next-line react-refresh/only-export-components
export function operacionesReintegrables(p: Pago): Array<{ id: string; en: string; monto: string | null }> {
  return (p.historial ?? [])
    .filter((h) => ACCIONES_REINTEGRABLES.includes(h.accion) && h.mp_payment_id !== undefined && h.mp_payment_id !== null)
    .map((h) => ({ id: String(h.mp_payment_id), en: h.en, monto: h.monto }));
}

export function ConciliarModal({ pago, onClose, onListo }: { pago: Pago; onClose: () => void; onListo: () => void }) {
  const toast = useToast();
  const [estado, setEstado] = useState<'confirmado' | 'rechazado'>('confirmado');
  const [observacion, setObservacion] = useState('');
  const conciliar = useSubmit(pagosService.conciliar);

  const enviar = async () => {
    const res = await conciliar.run(pago.id, estado, observacion);
    if (res) {
      toast.success(estado === 'confirmado' ? 'El pago quedó confirmado y se emitió el comprobante.' : 'El pago quedó rechazado.', res.message);
      onListo();
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      locked={conciliar.pending}
      title={`Conciliar pago #${pago.id}`}
      description="Verificá la operación en el extracto del QR o de la terminal antes de confirmar."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={conciliar.pending}>
            Cancelar
          </Button>
          <Button variant={estado === 'rechazado' ? 'danger' : 'primary'} onClick={enviar} loading={conciliar.pending}>
            {estado === 'confirmado' ? 'Confirmar pago' : 'Rechazar pago'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <dl className="grid grid-cols-2 gap-3 rounded-lg bg-surface-container-low p-4 text-sm">
          <dt className="text-on-surface-variant">Viaje</dt>
          <dd className="font-mono">#{pago.viaje_id}</dd>
          <dt className="text-on-surface-variant">Medio</dt>
          <dd>{METODO_PAGO[pago.metodo_pago]}</dd>
          <dt className="text-on-surface-variant">Importe</dt>
          <dd className="font-mono">{formatMonto(pago.monto)}</dd>
          <dt className="text-on-surface-variant">N° de operación</dt>
          <dd className="break-all font-mono">{pago.referencia_externa ?? '—'}</dd>
        </dl>
        {conciliar.error ? <Alert tipo="error">{conciliar.error.message}</Alert> : null}
        <Segmented<'confirmado' | 'rechazado'>
          label="Resultado de la conciliación"
          value={estado}
          onChange={setEstado}
          options={[
            { value: 'confirmado', label: 'Acreditado', icon: 'check_circle' },
            { value: 'rechazado', label: 'No acreditado', icon: 'cancel' },
          ]}
        />
        <TextAreaField
          label="Observación"
          value={observacion}
          onChange={(e) => setObservacion(e.target.value)}
          maxLength={255}
          error={conciliar.error?.campo('observacion')}
          hint="Opcional. Queda en el historial del pago."
        />
      </div>
    </Modal>
  );
}

export function ReintegroModal({ pago, onClose, onListo }: { pago: Pago; onClose: () => void; onListo: () => void }) {
  const toast = useToast();
  const operaciones = operacionesReintegrables(pago);
  const [operacion, setOperacion] = useState(operaciones[0]?.id ?? '');
  const reintegrar = useSubmit(pagosService.reintegrar);

  const enviar = async () => {
    const res = await reintegrar.run(pago.id, operacion);
    if (res) {
      toast.success('El resultado definitivo llega desde Mercado Pago en unos minutos.', res.message);
      onListo();
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      locked={reintegrar.pending}
      title={`Reintegrar cobro del viaje #${pago.viaje_id}`}
      description="Devuelve en Mercado Pago un cobro aprobado que no se aplicó (pago doble o tardío). Nunca reintegra el cobro que confirmó el viaje."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={reintegrar.pending}>
            Cancelar
          </Button>
          <Button variant="danger" icon="currency_exchange" onClick={enviar} loading={reintegrar.pending} disabled={!operacion}>
            Solicitar reintegro
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {reintegrar.error ? <Alert tipo="error">{reintegrar.error.message}</Alert> : null}
        <SelectField label="Operación de Mercado Pago" value={operacion} onChange={(e) => setOperacion(e.target.value)} required>
          {operaciones.map((o) => (
            <option key={o.id} value={o.id}>
              {o.id} · {formatMonto(o.monto)} · {formatFechaHora(o.en)}
            </option>
          ))}
        </SelectField>
      </div>
    </Modal>
  );
}
