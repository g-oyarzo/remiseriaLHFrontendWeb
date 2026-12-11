import { useState } from 'react';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/feedback/Modal';
import { Alert } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/ToastProvider';
import { SelectField, TextField } from '@/components/forms/Field';
import { useSubmit } from '@/hooks/useSubmit';
import { viajesService } from '@/services/viajes.service';
import { METODOS_PAGO, type MetodoPago, type Viaje } from '@/types/api';
import { formatMonto } from '@/utils/format';
import { METODO_PAGO } from '@/utils/labels';

interface Props {
  viaje: Viaje;
  open: boolean;
  onClose: () => void;
  onRegistrado: () => void;
}

/**
 * Cobro manual (POST /conductor/viajes/{id}/pago, permitido al admin).
 * El importe no se edita: el backend exige exactamente el costo final del
 * viaje (precio cerrado) y responde 422 con `importe_esperado` si no coincide.
 */
export function RegistrarPagoModal({ viaje, open, onClose, onRegistrado }: Props) {
  const [metodo, setMetodo] = useState<MetodoPago>(viaje.metodo_pago ?? 'efectivo');
  const [referencia, setReferencia] = useState('');
  const [errorReferencia, setErrorReferencia] = useState<string>();
  const toast = useToast();
  const importe = viaje.costo_final ?? viaje.costo;
  const envio = useSubmit(viajesService.registrarPago);

  const confirmar = async () => {
    if (!importe) return;
    if (metodo !== 'efectivo' && !/^[A-Za-z0-9._-]{4,100}$/.test(referencia.trim())) {
      setErrorReferencia('Ingresá el número de operación (4 a 100 caracteres: letras, números, punto, guion o guion bajo).');
      return;
    }
    setErrorReferencia(undefined);
    const res = await envio.run(viaje.id, {
      metodo_pago: metodo,
      monto: importe,
      referencia_externa: metodo === 'efectivo' ? undefined : referencia.trim(),
    });
    if (res) {
      toast.success(
        res.data.estado === 'pendiente' ? 'El cobro quedó pendiente de conciliación.' : res.message,
        'Cobro registrado',
      );
      onRegistrado();
      onClose();
    }
  };

  const esperado = envio.error?.data?.importe_esperado;

  return (
    <Modal
      open={open}
      onClose={onClose}
      locked={envio.pending}
      title={`Registrar cobro del viaje #${viaje.id}`}
      description="Para efectivo el pago queda confirmado. QR y tarjetas quedan pendientes hasta la conciliación."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={envio.pending}>
            Cancelar
          </Button>
          <Button icon="payments" onClick={confirmar} loading={envio.pending} disabled={!importe}>
            Registrar cobro
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="rounded-lg bg-surface-container-low p-4">
          <p className="text-sm text-on-surface-variant">Importe a cobrar (precio cerrado del viaje)</p>
          <p className="font-mono text-2xl font-bold text-on-surface">{formatMonto(importe)}</p>
        </div>
        {envio.error ? (
          <Alert tipo="error">
            {envio.error.message}
            {typeof esperado === 'string' ? ` Importe esperado: ${formatMonto(esperado)}.` : null}
          </Alert>
        ) : null}
        <SelectField label="Medio de pago" value={metodo} onChange={(e) => setMetodo(e.target.value as MetodoPago)} required>
          {METODOS_PAGO.map((m) => (
            <option key={m} value={m}>
              {METODO_PAGO[m]}
            </option>
          ))}
        </SelectField>
        {metodo !== 'efectivo' ? (
          <TextField
            label="N° de operación"
            required
            mono
            value={referencia}
            onChange={(e) => setReferencia(e.target.value)}
            error={errorReferencia ?? envio.error?.campo('referencia_externa')}
            hint="Número del comprobante del QR o de la terminal de cobro."
            maxLength={100}
          />
        ) : null}
      </div>
    </Modal>
  );
}
