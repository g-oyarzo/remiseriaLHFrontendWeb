import { useState, type SubmitEvent } from 'react';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { PageHeader, Skeleton } from '@/components/common/misc';
import { Badge } from '@/components/common/Badge';
import { useConfirm } from '@/components/feedback/ConfirmProvider';
import { Alert, ErrorState, FormErrorSummary } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/ToastProvider';
import { TextField } from '@/components/forms/Field';
import * as val from '@/components/forms/validacion';
import { DataTable } from '@/components/tables/DataTable';
import { Pagination } from '@/components/tables/Pagination';
import { useApiQuery } from '@/hooks/useApiQuery';
import { useSubmit } from '@/hooks/useSubmit';
import { tarifasService } from '@/services/tarifas.service';
import type { Tarifa } from '@/types/api';
import { formatFechaHora, formatMonto } from '@/utils/format';

export default function TarifasPage() {
  const vigente = useApiQuery((signal) => tarifasService.vigente(signal), []);
  const [pagina, setPagina] = useState(1);
  const historial = useApiQuery((signal) => tarifasService.historial({ page: pagina, per_page: 10 }, signal), [pagina]);

  const alGuardar = () => {
    vigente.reload();
    setPagina(1);
    historial.reload();
  };

  return (
    <>
      <PageHeader title="Configuración de tarifas" subtitle="Cada cambio crea una versión nueva; los viajes ya cotizados conservan el precio con el que se cotizaron." />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <div className="xl:col-span-2">
          {vigente.error ? (
            <Card>
              <ErrorState error={vigente.error} onRetry={vigente.reload} />
            </Card>
          ) : vigente.initialLoading ? (
            <Skeleton className="h-80 w-full" />
          ) : (
            <FormularioTarifa key={vigente.data?.id ?? 'sin-tarifa'} tarifa={vigente.data ?? null} onGuardado={alGuardar} />
          )}
        </div>

        <Card className="xl:col-span-3">
          <CardHeader icon="history" title="Histórico de cambios" />
          <DataTable<Tarifa>
            rows={historial.data?.data}
            loading={historial.loading}
            error={historial.error}
            onRetry={historial.reload}
            rowKey={(t) => t.id}
            caption="Historial de tarifas"
            empty={{ icon: 'history', title: 'Sin versiones de tarifa registradas' }}
            columns={[
              {
                key: 'desde',
                header: 'Vigencia',
                render: (t) => (
                  <div className="font-mono text-[13px]">
                    <p>{formatFechaHora(t.vigente_desde)}</p>
                    <p className="text-on-surface-variant">{t.vigente_hasta ? `hasta ${formatFechaHora(t.vigente_hasta)}` : 'actual'}</p>
                  </div>
                ),
              },
              {
                key: 'valores',
                header: 'Valores',
                render: (t) => (
                  <div className="text-[13px]">
                    <p>
                      Bandera: <span className="font-mono">{formatMonto(t.precio_base)}</span>
                    </p>
                    <p className="text-on-surface-variant">
                      Km: <span className="font-mono">{formatMonto(t.precio_por_km)}</span>
                    </p>
                  </div>
                ),
              },
              { key: 'zona', header: 'Zona', hideBelow: 'md', render: (t) => t.zona ?? '—' },
              {
                key: 'usuario',
                header: 'Usuario',
                hideBelow: 'lg',
                render: (t) => (t.creada_por_persona_id ? <span className="font-mono text-[13px]">Persona #{t.creada_por_persona_id}</span> : <span className="text-on-surface-variant">Sistema</span>),
              },
              { key: 'estado', header: 'Estado', render: (t) => (t.activa ? <Badge tono="verde">Vigente</Badge> : <Badge>Anterior</Badge>) },
            ]}
          />
          <Pagination meta={historial.data} onPageChange={setPagina} disabled={historial.loading} noun="versiones" />
        </Card>
      </div>
    </>
  );
}

function FormularioTarifa({ tarifa, onGuardado }: { tarifa: Tarifa | null; onGuardado: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [precioBase, setPrecioBase] = useState(tarifa?.precio_base ?? '');
  const [precioKm, setPrecioKm] = useState(tarifa?.precio_por_km ?? '');
  const [zona, setZona] = useState(tarifa?.zona ?? '');
  const [errores, setErrores] = useState<{ base?: string; km?: string; zona?: string }>({});
  const guardar = useSubmit(tarifasService.actualizar);

  const enviar = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const nuevos = { base: val.montoPositivo(precioBase), km: val.montoPositivo(precioKm), zona: val.maximo(zona, 60) };
    setErrores(nuevos);
    if (!val.sinErrores(nuevos)) return;
    const base = val.normalizarMonto(precioBase);
    const km = val.normalizarMonto(precioKm);
    const ok = await confirm({
      title: 'Confirmar nueva tarifa',
      message: (
        <div className="flex flex-col gap-2">
          <p>Se creará una nueva versión de la tarifa, vigente desde este momento:</p>
          <ul className="list-disc pl-5 font-mono text-[13px]">
            <li>
              Bandera: {formatMonto(tarifa?.precio_base)} → {formatMonto(base)}
            </li>
            <li>
              Por km: {formatMonto(tarifa?.precio_por_km)} → {formatMonto(km)}
            </li>
          </ul>
          <p className="text-on-surface-variant">Los parámetros del recargo dinámico se conservan.</p>
        </div>
      ),
      confirmLabel: 'Guardar tarifa',
    });
    if (!ok) return;
    const res = await guardar.run({ precio_base: base, precio_por_km: km, zona: zona.trim() || null });
    if (res) {
      toast.success(res.message);
      onGuardado();
    }
  };

  return (
    <Card>
      <CardHeader icon="payments" title="Valores actuales" subtitle={tarifa ? `Vigente desde ${formatFechaHora(tarifa.vigente_desde)}` : undefined} />
      <CardBody>
        <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
          {!tarifa ? <Alert tipo="advertencia">No hay una tarifa vigente: sin ella no se pueden cotizar viajes. Cargá los valores.</Alert> : null}
          {guardar.error ? <FormErrorSummary error={guardar.error} campos={['precio_base', 'precio_por_km', 'zona']} /> : null}
          <TextField
            label="Valor base (bandera)"
            required
            mono
            inputMode="decimal"
            suffix="ARS"
            icon="attach_money"
            value={precioBase}
            onChange={(e) => setPrecioBase(e.target.value)}
            error={errores.base ?? guardar.error?.campo('precio_base')}
          />
          <TextField
            label="Valor por kilómetro"
            required
            mono
            inputMode="decimal"
            suffix="ARS"
            icon="attach_money"
            value={precioKm}
            onChange={(e) => setPrecioKm(e.target.value)}
            error={errores.km ?? guardar.error?.campo('precio_por_km')}
          />
          <TextField
            label="Zona"
            value={zona}
            onChange={(e) => setZona(e.target.value)}
            maxLength={60}
            error={errores.zona ?? guardar.error?.campo('zona')}
            hint="Nombre descriptivo de la zona de operación (opcional)."
          />
          <Button type="submit" icon="save" loading={guardar.pending} className="w-full">
            Guardar cambios
          </Button>
          <p className="text-xs text-on-surface-variant">
            Importes mayores a cero con hasta dos decimales. El recargo dinámico y las zonas de contingencia se configuran en Configuración.
          </p>
        </form>
      </CardBody>
    </Card>
  );
}
