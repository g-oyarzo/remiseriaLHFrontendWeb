import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, ButtonLink } from '@/components/common/Button';
import { Card, CardHeader } from '@/components/common/Card';
import { StatCard } from '@/components/common/misc';
import { useConfirm } from '@/components/feedback/ConfirmProvider';
import { ErrorState } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/ToastProvider';
import { useOnRealtimeReconnect, useRealtime, useRealtimeEvent } from '@/context/RealtimeContext';
import { useApiQuery } from '@/hooks/useApiQuery';
import { useAutoReload } from '@/hooks/useAutoReload';
import { useNow } from '@/hooks/useNow';
import { conductoresService } from '@/services/conductores.service';
import { reportesService } from '@/services/reportes.service';
import { CANAL_DESPACHO, EVENTOS, esEventoUbicacion } from '@/services/realtime/eventos';
import { viajesService } from '@/services/viajes.service';
import { formatHace, formatHora, formatMonto, formatNumero, hoy, nombreCompleto } from '@/utils/format';
import { ViajesTabla } from '../viajes/components/ViajesTabla';
import { MapaOperativo, type PosicionConductor } from './MapaOperativo';

export default function DashboardPage() {
  const fecha = hoy();
  const ahora = useNow(30_000);
  const toast = useToast();
  const confirm = useConfirm();
  const { configurado } = useRealtime();

  const indicadores = useApiQuery(
    async (signal) => {
      const [estadisticas, solicitados, aceptados, enCurso] = await Promise.all([
        reportesService.estadisticas({ fecha_desde: fecha, fecha_hasta: fecha }, signal),
        viajesService.contar('solicitado', signal),
        viajesService.contar('aceptado', signal),
        viajesService.contar('en_curso', signal),
      ]);
      return { estadisticas, solicitados, aceptados, enCurso, actualizado: new Date().toISOString() };
    },
    [fecha],
  );

  const flota = useApiQuery(
    async (signal) => {
      const [conductores, aceptados, enCurso, buscando] = await Promise.all([
        conductoresService.activos(signal),
        viajesService.listar({ estado: 'aceptado', per_page: 100 }, signal),
        viajesService.listar({ estado: 'en_curso', per_page: 100 }, signal),
        viajesService.listar({ estado: 'solicitado', per_page: 100 }, signal),
      ]);
      const viajePorConductor = new Map<number, number>();
      for (const v of [...aceptados.data, ...enCurso.data]) if (v.conductor_id) viajePorConductor.set(v.conductor_id, v.id);
      return {
        conductores: conductores.items,
        conductoresCompletos: conductores.completo,
        viajePorConductor,
        agotados: buscando.data.filter((v) => v.busqueda_agotada_en),
      };
    },
    [],
  );

  const recientes = useApiQuery((signal) => viajesService.listar({ per_page: 8 }, signal), []);

  // Posiciones recibidas por WebSocket (admin.despacho → ubicacion.actualizada).
  const [enVivo, setEnVivo] = useState<Record<number, PosicionConductor>>({});
  useRealtimeEvent(CANAL_DESPACHO, EVENTOS.ubicacion, (datos) => {
    if (!esEventoUbicacion(datos)) return;
    setEnVivo((actual) => {
      const previa = actual[datos.conductor_id];
      // Descartar posiciones más viejas que la última mostrada (contrato del backend).
      if (previa && Date.parse(previa.registradoEn) > Date.parse(datos.registrado_en)) return actual;
      return {
        ...actual,
        [datos.conductor_id]: {
          lat: datos.ubicacion.lat,
          lng: datos.ubicacion.lng,
          registradoEn: datos.registrado_en,
          viajeId: datos.viaje_id,
        },
      };
    });
  });
  useRealtimeEvent(CANAL_DESPACHO, EVENTOS.busquedaAgotada, () => flota.reload());

  const recargarTodo = () => {
    indicadores.reload();
    flota.reload();
    recientes.reload();
  };

  // WEB-003 (2026-12-01): viajes nuevos y cambios de estado llegan por
  // admin.despacho (BACK-008). Se agrupan en una sola recarga cada 2 s para
  // no saturar la API con ráfagas de eventos.
  const recargaPendiente = useRef<number | null>(null);
  const recargarTodoRef = useRef(recargarTodo);
  useEffect(() => {
    recargarTodoRef.current = recargarTodo;
  });
  useEffect(
    () => () => {
      if (recargaPendiente.current !== null) window.clearTimeout(recargaPendiente.current);
    },
    [],
  );
  const programarRecarga = () => {
    if (recargaPendiente.current !== null) return;
    recargaPendiente.current = window.setTimeout(() => {
      recargaPendiente.current = null;
      recargarTodoRef.current();
    }, 2_000);
  };
  useRealtimeEvent(CANAL_DESPACHO, EVENTOS.viajeCreado, programarRecarga);
  useRealtimeEvent(CANAL_DESPACHO, EVENTOS.estadoViaje, programarRecarga);

  // Con tiempo real activo, el sondeo queda como respaldo.
  useAutoReload(recargarTodo, configurado ? 120_000 : 60_000);
  useOnRealtimeReconnect(recargarTodo);

  const resumenFlota = useMemo(() => {
    const conductores = flota.data?.conductores ?? [];
    const enServicio = conductores.filter((c) => c.en_servicio);
    const ocupados = enServicio.filter((c) => {
      const vivo = enVivo[c.persona_id];
      return vivo ? vivo.viajeId !== null : flota.data?.viajePorConductor.has(c.persona_id);
    });
    return { activos: conductores.length, enServicio: enServicio.length, ocupados: ocupados.length };
  }, [flota.data, enVivo]);

  const reasignar = async (id: number) => {
    const ok = await confirm({
      title: `Reiniciar búsqueda del viaje #${id}`,
      message: 'El sistema volverá a ofrecer el viaje a los conductores cercanos disponibles.',
      confirmLabel: 'Reiniciar búsqueda',
    });
    if (!ok) return;
    try {
      const res = await viajesService.reasignar(id);
      toast.success(res.message);
      flota.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const est = indicadores.data?.estadisticas;
  const activos = indicadores.data ? indicadores.data.solicitados + indicadores.data.aceptados + indicadores.data.enCurso : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-[32px] md:leading-10">Resumen operativo</h1>
          <p className="text-sm text-on-surface-variant">
            {indicadores.data ? `Actualizado a las ${formatHora(indicadores.data.actualizado)} · se actualiza cada minuto` : 'Cargando indicadores…'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" icon="refresh" onClick={recargarTodo} loading={indicadores.loading && !indicadores.initialLoading}>
            Actualizar
          </Button>
          <ButtonLink to="/viajes/nuevo" icon="add_call">
            Registrar viaje
          </ButtonLink>
        </div>
      </div>

      {indicadores.error ? (
        <Card>
          <ErrorState error={indicadores.error} onRetry={indicadores.reload} compact />
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Viajes de hoy"
          icon="route"
          loading={indicadores.initialLoading}
          value={formatNumero(est?.total_viajes)}
          hint={est ? `${formatNumero(est.viajes_finalizados)} finalizados · ${formatNumero(est.viajes_cancelados)} cancelados` : undefined}
        />
        <StatCard
          label="Viajes activos"
          icon="near_me"
          tone="azul"
          loading={indicadores.initialLoading}
          value={formatNumero(activos)}
          hint={
            indicadores.data
              ? `${formatNumero(indicadores.data.solicitados)} buscando · ${formatNumero(indicadores.data.aceptados)} aceptados · ${formatNumero(indicadores.data.enCurso)} en curso`
              : undefined
          }
        />
        <StatCard
          label="Conductores en servicio"
          icon="local_taxi"
          tone="verde"
          loading={flota.initialLoading}
          value={
            <>
              {formatNumero(resumenFlota.enServicio)}
              <span className="text-lg font-normal text-on-surface-variant"> / {formatNumero(resumenFlota.activos)}</span>
            </>
          }
          hint={
            <div>
              <div className="mb-1 h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                <div
                  className="h-full rounded-full bg-primary-container"
                  style={{ width: resumenFlota.activos ? `${(resumenFlota.enServicio / resumenFlota.activos) * 100}%` : '0%' }}
                />
              </div>
              {formatNumero(resumenFlota.ocupados)} en viaje
            </div>
          }
        />
        <StatCard
          label="Recaudación del día"
          icon="account_balance_wallet"
          tone="naranja"
          loading={indicadores.initialLoading}
          value={formatMonto(est?.facturacion, { sinDecimales: true })}
          hint={est ? `${formatNumero(est.pagos_confirmados)} pagos confirmados · pendiente ${formatMonto(est.cobros_pendientes)}` : undefined}
        />
      </div>

      {flota.data?.agotados.length ? (
        <Card className="border-amber-300">
          <CardHeader
            icon="warning"
            title="Viajes sin conductor"
            subtitle="Ningún conductor aceptó estos viajes. El viaje no se cancela solo: reiniciá la búsqueda o cancelalo."
          />
          <ul className="divide-y divide-outline-variant/30">
            {flota.data.agotados.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <Link to={`/viajes/${v.id}`} className="font-mono font-semibold text-primary hover:underline">
                    #{v.id}
                  </Link>{' '}
                  <span className="text-sm">{nombreCompleto(v.cliente?.persona)}</span>
                  <p className="text-xs text-on-surface-variant">Búsqueda agotada {formatHace(v.busqueda_agotada_en, ahora)}</p>
                </div>
                <Button size="sm" variant="outline" icon="restart_alt" onClick={() => reasignar(v.id)}>
                  Reiniciar búsqueda
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <MapaOperativo
            conductores={flota.data?.conductores}
            viajePorConductor={flota.data?.viajePorConductor}
            enVivo={enVivo}
            cargando={flota.initialLoading}
            error={flota.error}
            onRetry={flota.reload}
            tiempoRealConfigurado={configurado}
            listadoIncompleto={flota.data ? !flota.data.conductoresCompletos : false}
            ahora={ahora}
          />
        </div>
        <Card className="xl:col-span-2">
          <CardHeader
            title="Últimas solicitudes"
            actions={
              <ButtonLink to="/viajes" variant="ghost" size="sm" iconRight="arrow_forward">
                Ver todos
              </ButtonLink>
            }
          />
          <ViajesTabla
            viajes={recientes.data?.data}
            loading={recientes.loading}
            error={recientes.error}
            onRetry={recientes.reload}
            compacta
            empty={{ title: 'Todavía no hay viajes registrados' }}
          />
        </Card>
      </div>
    </div>
  );
}
