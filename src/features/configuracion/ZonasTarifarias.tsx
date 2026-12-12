import { useState } from 'react';
import { Button, IconButton } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Card, CardHeader } from '@/components/common/Card';
import { useConfirm } from '@/components/feedback/ConfirmProvider';
import { Modal } from '@/components/feedback/Modal';
import { FormErrorSummary } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/ToastProvider';
import { TextField, Toggle } from '@/components/forms/Field';
import * as val from '@/components/forms/validacion';
import { DataTable } from '@/components/tables/DataTable';
import { useApiQuery } from '@/hooks/useApiQuery';
import { useSubmit } from '@/hooks/useSubmit';
import { ApiError } from '@/services/errors';
import { zonasService, type DatosZona } from '@/services/tarifas.service';
import type { ZonaTarifaria } from '@/types/api';
import { formatFechaHora, formatKm, formatMonto } from '@/utils/format';

/**
 * Zonas de contingencia del cotizador: bandas de distancia en línea recta
 * con un monto fijo, usadas cuando el servicio de mapas no responde.
 */
export function ZonasTarifarias() {
  const zonas = useApiQuery((signal) => zonasService.listar(signal), []);
  const [editando, setEditando] = useState<ZonaTarifaria | 'nueva' | null>(null);
  const [procesando, setProcesando] = useState<number | null>(null);
  const confirm = useConfirm();
  const toast = useToast();

  const desactivar = async (z: ZonaTarifaria) => {
    const ok = await confirm({
      title: `Desactivar la zona "${z.nombre}"`,
      message: 'La zona dejará de usarse para cotizar en contingencia. Podés reactivarla después editándola.',
      confirmLabel: 'Desactivar',
      tone: 'danger',
    });
    if (!ok) return;
    setProcesando(z.id);
    try {
      await zonasService.desactivar(z.id);
      toast.success(`La zona "${z.nombre}" quedó inactiva.`);
      zonas.reload();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'No se pudo desactivar la zona.');
    } finally {
      setProcesando(null);
    }
  };

  return (
    <Card>
      <CardHeader
        icon="map"
        title="Zonas tarifarias de contingencia"
        subtitle="Si el servicio de mapas no responde, se cobra el monto de la primera zona activa que cubra la distancia en línea recta."
        actions={
          <Button icon="add" onClick={() => setEditando('nueva')}>
            Nueva zona
          </Button>
        }
      />
      <DataTable<ZonaTarifaria>
        rows={zonas.data}
        loading={zonas.loading}
        error={zonas.error}
        onRetry={zonas.reload}
        rowKey={(z) => z.id}
        caption="Zonas tarifarias"
        empty={{
          icon: 'map',
          title: 'No hay zonas de contingencia',
          description: 'Sin zonas, cuando el servicio de mapas falla el cotizador usa una estimación lineal con la tarifa vigente.',
        }}
        columns={[
          { key: 'nombre', header: 'Nombre', render: (z) => <span className="font-semibold">{z.nombre}</span> },
          { key: 'dist', header: 'Hasta', render: (z) => <span className="font-mono">{formatKm(z.distancia_max_km)}</span> },
          { key: 'monto', header: 'Monto fijo', align: 'right', render: (z) => <span className="font-mono">{formatMonto(z.monto)}</span> },
          { key: 'act', header: 'Actualizada', hideBelow: 'md', render: (z) => <span className="font-mono text-[13px]">{formatFechaHora(z.updated_at)}</span> },
          { key: 'estado', header: 'Estado', render: (z) => (z.activa ? <Badge tono="verde">Activa</Badge> : <Badge>Inactiva</Badge>) },
          {
            key: 'acciones',
            header: <span className="sr-only">Acciones</span>,
            align: 'right',
            render: (z) => (
              <div className="flex justify-end gap-1">
                <IconButton icon="edit" label={`Editar ${z.nombre}`} onClick={() => setEditando(z)} />
                {z.activa ? <IconButton icon="block" tone="danger" label={`Desactivar ${z.nombre}`} disabled={procesando === z.id} onClick={() => desactivar(z)} /> : null}
              </div>
            ),
          },
        ]}
      />
      {editando ? (
        <ZonaModal
          zona={editando === 'nueva' ? null : editando}
          onClose={() => setEditando(null)}
          onGuardado={() => {
            setEditando(null);
            zonas.reload();
          }}
        />
      ) : null}
    </Card>
  );
}

function ZonaModal({ zona, onClose, onGuardado }: { zona: ZonaTarifaria | null; onClose: () => void; onGuardado: () => void }) {
  const toast = useToast();
  const [nombre, setNombre] = useState(zona?.nombre ?? '');
  const [distancia, setDistancia] = useState(zona ? String(Number(zona.distancia_max_km)) : '');
  const [monto, setMonto] = useState(zona?.monto ?? '');
  const [activa, setActiva] = useState(zona?.activa ?? true);
  const [errores, setErrores] = useState<Record<string, string | undefined>>({});
  const guardar = useSubmit((datos: DatosZona) => (zona ? zonasService.actualizar(zona.id, datos) : zonasService.crear(datos)));

  const enviar = async () => {
    const e = {
      nombre: val.requerido(nombre) ?? val.maximo(nombre, 60),
      distancia_max_km: val.decimalEnRango(distancia.replace(',', '.'), 0, 9999.99, { mayorEstricto: true }),
      monto: val.montoPositivo(monto),
    };
    setErrores(e);
    if (!val.sinErrores(e)) return;
    const res = await guardar.run({
      nombre: nombre.trim(),
      distancia_max_km: distancia.replace(',', '.'),
      monto: val.normalizarMonto(monto),
      activa,
    });
    if (res) {
      toast.success(zona ? 'Zona actualizada.' : 'Zona creada.');
      onGuardado();
    }
  };

  const err = (campo: string) => errores[campo] ?? guardar.error?.campo(campo);

  return (
    <Modal
      open
      onClose={onClose}
      locked={guardar.pending}
      title={zona ? `Editar zona "${zona.nombre}"` : 'Nueva zona de contingencia'}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={guardar.pending}>
            Cancelar
          </Button>
          <Button icon="save" onClick={enviar} loading={guardar.pending}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {guardar.error ? <FormErrorSummary error={guardar.error} campos={['nombre', 'distancia_max_km', 'monto', 'activa']} /> : null}
        <TextField label="Nombre" required value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} error={err('nombre')} placeholder="Ej: Casco urbano" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label="Distancia máxima" required mono inputMode="decimal" suffix="km" value={distancia} onChange={(e) => setDistancia(e.target.value)} error={err('distancia_max_km')} />
          <TextField label="Monto fijo" required mono inputMode="decimal" suffix="ARS" value={monto} onChange={(e) => setMonto(e.target.value)} error={err('monto')} />
        </div>
        <Toggle checked={activa} onChange={setActiva} label="Zona activa" description="Solo las zonas activas se usan para cotizar." />
      </div>
    </Modal>
  );
}
