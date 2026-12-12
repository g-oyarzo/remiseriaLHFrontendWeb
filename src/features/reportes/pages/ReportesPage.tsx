import { useState, type SubmitEvent } from 'react';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { PageHeader, StatCard } from '@/components/common/misc';
import { Alert, ErrorState } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/ToastProvider';
import { SelectField, TextField } from '@/components/forms/Field';
import * as val from '@/components/forms/validacion';
import { useApiQuery } from '@/hooks/useApiQuery';
import { ApiError } from '@/services/errors';
import { reportesService } from '@/services/reportes.service';
import { ESTADOS_VIAJE, type EstadoViaje, type FiltrosReporte } from '@/types/api';
import { guardarArchivo } from '@/utils/download';
import { formatFecha, formatKm, formatMonto, formatNumero, hoy, sumarDias } from '@/utils/format';
import { ESTADO_VIAJE } from '@/utils/labels';

const BARRAS: Record<EstadoViaje, string> = {
  reservado: 'bg-violet-500',
  solicitado: 'bg-amber-500',
  aceptado: 'bg-blue-400',
  en_curso: 'bg-blue-700',
  finalizado: 'bg-emerald-600',
  cancelado: 'bg-red-600',
};

function filtrosIniciales(): Required<FiltrosReporte> {
  const hasta = hoy();
  return { fecha_desde: sumarDias(hasta, -29), fecha_hasta: hasta, conductor_dni: '', estado: '' };
}

export default function ReportesPage() {
  const toast = useToast();
  const [borrador, setBorrador] = useState(filtrosIniciales);
  const [aplicados, setAplicados] = useState(filtrosIniciales);
  const [errorDni, setErrorDni] = useState<string>();
  const [exportando, setExportando] = useState<'pdf' | 'excel' | null>(null);

  const reporte = useApiQuery((signal) => reportesService.estadisticas(aplicados, signal), [aplicados]);
  const est = reporte.data;

  const generar = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const dni = borrador.conductor_dni.trim();
    const error = dni ? val.dni(dni) : undefined;
    setErrorDni(error);
    if (error) return;
    if (JSON.stringify(borrador) === JSON.stringify(aplicados)) reporte.reload();
    else setAplicados({ ...borrador, conductor_dni: dni });
  };

  const exportar = async (formato: 'pdf' | 'excel') => {
    setExportando(formato);
    try {
      const archivo = await reportesService.exportar(aplicados, formato);
      guardarArchivo(archivo, `reporte-viajes-${aplicados.fecha_desde}-${aplicados.fecha_hasta}.${formato === 'pdf' ? 'pdf' : 'xlsx'}`);
      toast.success('El archivo se descargó correctamente.', 'Reporte exportado');
    } catch (e) {
      const error = e instanceof ApiError ? e : null;
      toast.error(error?.campo('fecha_desde') && error.status === 422 ? error.message : (error?.message ?? 'No se pudo exportar el reporte.'));
    } finally {
      setExportando(null);
    }
  };

  const errorCampo = (campo: string) => reporte.error?.campo(campo);
  const totalPorEstado = est ? Math.max(1, ...Object.values(est.por_estado)) : 1;

  return (
    <>
      <PageHeader
        title="Reportes estadísticos"
        subtitle="Consultá y exportá el rendimiento de la flota."
        actions={
          <>
            <Button variant="outline" icon="picture_as_pdf" onClick={() => exportar('pdf')} loading={exportando === 'pdf'} disabled={exportando !== null || !est}>
              Descargar PDF
            </Button>
            <Button variant="outline" icon="table_view" onClick={() => exportar('excel')} loading={exportando === 'excel'} disabled={exportando !== null || !est}>
              Descargar Excel
            </Button>
          </>
        }
      />

      <Card className="mb-6">
        <form onSubmit={generar} noValidate className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
          <TextField
            label="Fecha inicial"
            type="date"
            value={borrador.fecha_desde}
            max={borrador.fecha_hasta || undefined}
            onChange={(e) => setBorrador((b) => ({ ...b, fecha_desde: e.target.value }))}
            error={errorCampo('fecha_desde')}
          />
          <TextField
            label="Fecha final"
            type="date"
            value={borrador.fecha_hasta}
            min={borrador.fecha_desde || undefined}
            onChange={(e) => setBorrador((b) => ({ ...b, fecha_hasta: e.target.value }))}
            error={errorCampo('fecha_hasta')}
          />
          <TextField
            label="DNI del conductor"
            mono
            inputMode="numeric"
            placeholder="Ej: 30123456"
            value={borrador.conductor_dni}
            onChange={(e) => setBorrador((b) => ({ ...b, conductor_dni: e.target.value }))}
            error={errorDni ?? errorCampo('conductor_dni')}
          />
          <SelectField label="Estado del viaje" value={borrador.estado} onChange={(e) => setBorrador((b) => ({ ...b, estado: e.target.value as EstadoViaje | '' }))}>
            <option value="">Todos</option>
            {ESTADOS_VIAJE.map((e) => (
              <option key={e} value={e}>
                {ESTADO_VIAJE[e].etiqueta}
              </option>
            ))}
          </SelectField>
          <Button type="submit" icon="query_stats" loading={reporte.loading}>
            Generar reporte
          </Button>
        </form>
        <p className="px-4 pb-4 text-xs text-on-surface-variant">
          Rango máximo: 366 días. Las exportaciones usan los filtros del último reporte generado ({formatFecha(`${aplicados.fecha_desde}T12:00:00`)} al{' '}
          {formatFecha(`${aplicados.fecha_hasta}T12:00:00`)}) y admiten hasta 5.000 viajes.
        </p>
      </Card>

      {reporte.error && !est ? (
        <Card>
          <ErrorState error={reporte.error} onRetry={reporte.reload} />
        </Card>
      ) : (
        <div className="flex flex-col gap-6" aria-busy={reporte.loading}>
          {reporte.error ? <Alert tipo="error">{reporte.error.message}</Alert> : null}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total recaudado" icon="payments" loading={reporte.initialLoading} value={formatMonto(est?.facturacion)} hint={est ? `${formatNumero(est.pagos_confirmados)} pagos confirmados` : undefined} />
            <StatCard label="Total de viajes" icon="local_taxi" tone="azul" loading={reporte.initialLoading} value={formatNumero(est?.total_viajes)} hint={est ? `${formatNumero(est.viajes_finalizados)} finalizados · ${formatNumero(est.viajes_cancelados)} cancelados` : undefined} />
            <StatCard label="Ticket promedio" icon="receipt" tone="verde" loading={reporte.initialLoading} value={est?.ticket_promedio ? formatMonto(est.ticket_promedio) : '—'} hint={est ? `Distancia total ${formatKm(est.distancia_total_km)}` : undefined} />
            <StatCard
              label="Cobros pendientes"
              icon="pending_actions"
              tone="naranja"
              loading={reporte.initialLoading}
              value={formatMonto(est?.cobros_pendientes)}
              hint={est ? `Reintegros: ${formatMonto(est.reintegros)}` : undefined}
            />
          </div>

          <Card>
            <CardHeader icon="bar_chart" title="Viajes por estado" subtitle={est ? `Del ${formatFecha(`${est.filtros.fecha_desde}T12:00:00`)} al ${formatFecha(`${est.filtros.fecha_hasta}T12:00:00`)}` : undefined} />
            <CardBody>
              {est ? (
                est.total_viajes === 0 ? (
                  <p className="py-6 text-center text-sm text-on-surface-variant">No hay viajes en el período y con los filtros elegidos.</p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {ESTADOS_VIAJE.map((e) => {
                      const cantidad = est.por_estado[e] ?? 0;
                      return (
                        <li key={e} className="grid grid-cols-[140px_1fr_64px] items-center gap-3 text-sm sm:grid-cols-[180px_1fr_80px]">
                          <span>{ESTADO_VIAJE[e].etiqueta}</span>
                          <div className="h-3 overflow-hidden rounded-full bg-surface-container" role="img" aria-label={`${ESTADO_VIAJE[e].etiqueta}: ${cantidad}`}>
                            <div className={`h-full rounded-full ${BARRAS[e]}`} style={{ width: `${(cantidad / totalPorEstado) * 100}%` }} />
                          </div>
                          <span className="text-right font-mono">{formatNumero(cantidad)}</span>
                        </li>
                      );
                    })}
                  </ul>
                )
              ) : (
                <div className="h-40 animate-pulse rounded bg-surface-container" />
              )}
            </CardBody>
          </Card>
          <Alert tipo="info">
            El detalle viaje por viaje (cliente, conductor, origen, destino, importe y estado) se incluye en las exportaciones PDF y Excel que genera el
            backend; la API no ofrece ese detalle paginado para mostrarlo en pantalla.
          </Alert>
        </div>
      )}
    </>
  );
}
