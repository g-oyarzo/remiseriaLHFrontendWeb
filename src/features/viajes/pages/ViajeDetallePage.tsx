import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { Dato, PageHeader, Skeleton } from '@/components/common/misc';
import { EstadoPagoBadge, EstadoViajeBadge } from '@/components/common/StatusBadges';
import { useConfirm } from '@/components/feedback/ConfirmProvider';
import { Alert, EmptyState, ErrorState } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/ToastProvider';
import { MapView, type MarcadorMapa } from '@/components/map/MapView';
import { useOnRealtimeReconnect, useRealtimeEvent } from '@/context/RealtimeContext';
import { useApiQuery } from '@/hooks/useApiQuery';
import { ApiError } from '@/services/errors';
import { pagosService } from '@/services/pagos.service';
import { EVENTOS, canalViaje, esEventoUbicacion } from '@/services/realtime/eventos';
import { viajesService } from '@/services/viajes.service';
import type { Viaje } from '@/types/api';
import { guardarArchivo } from '@/utils/download';
import {
  formatDni,
  formatFechaHora,
  formatHace,
  formatKm,
  formatMetros,
  formatMinutos,
  formatMonto,
  formatPatente,
  formatPorcentaje,
  formatTelefono,
  nombreCompleto,
} from '@/utils/format';
import { METODO_COTIZACION, METODO_PAGO, TIPO_VIAJE, etiquetaCanal } from '@/utils/labels';
import { RegistrarPagoModal } from '../components/RegistrarPagoModal';
import { direccionDestino, direccionOrigen } from '../utils';

const ESTADOS_CANCELABLES = ['reservado', 'solicitado', 'aceptado', 'en_curso'];

function puedeRegistrarCobro(v: Viaje): boolean {
  if (v.estado !== 'finalizado') return false;
  const p = v.pago;
  return !p || p.estado === 'rechazado' || (p.estado === 'pendiente' && p.proveedor === 'mercadopago');
}

export default function ViajeDetallePage() {
  const { id } = useParams();
  const viajeId = Number(id);
  const valido = Number.isInteger(viajeId) && viajeId > 0;
  const toast = useToast();
  const confirm = useConfirm();
  const [pagoAbierto, setPagoAbierto] = useState(false);
  const [accion, setAccion] = useState<string | null>(null);
  const [posicionConductor, setPosicionConductor] = useState<{ lat: number; lng: number; en: string } | null>(null);

  const viaje = useApiQuery((signal) => viajesService.obtener(viajeId, signal), [viajeId], { enabled: valido });
  const v = viaje.data;

  const mercadoPago = useApiQuery((signal) => pagosService.configuracionMercadoPago(signal), [], {
    enabled: v?.estado === 'finalizado',
  });

  const canal = valido ? canalViaje(viajeId) : null;
  useRealtimeEvent(canal, EVENTOS.estadoViaje, () => viaje.reload());
  useRealtimeEvent(canal, EVENTOS.pagoActualizado, () => viaje.reload());
  useRealtimeEvent(canal, EVENTOS.ubicacion, (datos) => {
    if (esEventoUbicacion(datos)) setPosicionConductor({ ...datos.ubicacion, en: datos.registrado_en });
  });
  useOnRealtimeReconnect(viaje.reload);

  const marcadores = useMemo<MarcadorMapa[]>(() => {
    if (!v) return [];
    const lista: MarcadorMapa[] = [];
    if (v.origen) lista.push({ id: 'origen', ...v.origen, tipo: 'origen', titulo: `Origen: ${direccionOrigen(v)}` });
    if (v.destino) lista.push({ id: 'destino', ...v.destino, tipo: 'destino', titulo: `Destino: ${direccionDestino(v)}` });
    const enViaje = v.estado === 'aceptado' || v.estado === 'en_curso';
    const pos = posicionConductor ?? (enViaje && v.conductor?.ubicacion_actual ? { ...v.conductor.ubicacion_actual, en: v.conductor.ubicacion_actualizada_en ?? '' } : null);
    if (pos && enViaje) {
      lista.push({ id: 'conductor', lat: pos.lat, lng: pos.lng, tipo: 'conductor', titulo: `Conductor${pos.en ? ` · ${formatHace(pos.en)}` : ''}` });
    }
    return lista;
  }, [v, posicionConductor]);

  if (!valido) {
    return <ErrorState error={new ApiError({ message: 'El número de viaje no es válido.', status: 404 })} />;
  }

  const ejecutar = async (clave: string, fn: () => Promise<{ message: string }>) => {
    setAccion(clave);
    try {
      const res = await fn();
      toast.success(res.message);
      viaje.reload();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'No se pudo completar la operación.');
      viaje.reload();
    } finally {
      setAccion(null);
    }
  };

  const cancelar = async () => {
    if (!v) return;
    const ok = await confirm({
      title: `Cancelar el viaje #${v.id}`,
      message:
        v.estado === 'en_curso'
          ? 'El viaje está en curso. Al cancelarlo no se registrará ningún cobro. Esta acción no se puede deshacer.'
          : 'Se retirarán las ofertas a los conductores y el viaje quedará cancelado. Esta acción no se puede deshacer.',
      confirmLabel: 'Cancelar viaje',
      cancelLabel: 'Volver',
      tone: 'danger',
    });
    if (ok) await ejecutar('cancelar', () => viajesService.cancelar(v.id));
  };

  const reasignar = async () => {
    if (!v) return;
    const ok = await confirm({
      title: 'Reiniciar búsqueda de conductor',
      message: 'El sistema volverá a ofrecer el viaje a los conductores disponibles cercanos al origen.',
      confirmLabel: 'Reiniciar búsqueda',
    });
    if (ok) await ejecutar('reasignar', () => viajesService.reasignar(v.id));
  };

  const descargarComprobante = async () => {
    if (!v) return;
    setAccion('comprobante');
    try {
      guardarArchivo(await viajesService.comprobante(v.id), `comprobante-viaje-${v.id}.pdf`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'No se pudo descargar el comprobante.');
    } finally {
      setAccion(null);
    }
  };

  const enlaceMercadoPago = async () => {
    if (!v) return;
    setAccion('mp');
    try {
      const res = await viajesService.enlaceMercadoPago(v.id);
      if (res.data.enlace_pago) {
        await navigator.clipboard?.writeText(res.data.enlace_pago).catch(() => undefined);
        toast.success('Se copió el enlace de pago al portapapeles.', res.message);
      } else {
        toast.info(res.message);
      }
      viaje.reload();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'No se pudo generar el enlace de pago.');
    } finally {
      setAccion(null);
    }
  };

  if (viaje.error && !v) {
    return (
      <>
        <PageHeader title={`Viaje #${viajeId}`} back={{ to: '/viajes', label: 'Volver a Viajes' }} />
        <Card>
          <ErrorState error={viaje.error} onRetry={viaje.reload} />
        </Card>
      </>
    );
  }

  if (!v) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-64 lg:col-span-2" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  const recargo = v.recargo_dinamico_detalle;
  const pago = v.pago;
  const mostrarEnlaceMp = mercadoPago.data?.habilitado && puedeRegistrarCobro(v);

  return (
    <>
      <PageHeader
        back={{ to: '/viajes', label: 'Volver a Viajes' }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            Viaje <span className="font-mono">#{v.id}</span> <EstadoViajeBadge estado={v.estado} />
          </span>
        }
        subtitle={`${TIPO_VIAJE[v.tipo]} · ${etiquetaCanal(v.canal)} · ${formatFechaHora(v.fecha_viaje)}`}
        actions={
          <>
            <Button variant="outline" icon="refresh" onClick={viaje.reload} loading={viaje.loading}>
              Actualizar
            </Button>
            {v.estado === 'solicitado' ? (
              <Button variant="outline" icon="restart_alt" onClick={reasignar} loading={accion === 'reasignar'} disabled={accion !== null}>
                Reiniciar búsqueda
              </Button>
            ) : null}
            {puedeRegistrarCobro(v) ? (
              <Button icon="payments" onClick={() => setPagoAbierto(true)} disabled={accion !== null}>
                Registrar cobro
              </Button>
            ) : null}
            {ESTADOS_CANCELABLES.includes(v.estado) ? (
              <Button variant="danger" icon="cancel" onClick={cancelar} loading={accion === 'cancelar'} disabled={accion !== null}>
                Cancelar viaje
              </Button>
            ) : null}
          </>
        }
      />

      {v.estado === 'solicitado' && v.busqueda_agotada_en ? (
        <Alert tipo="advertencia" className="mb-4" title="Ningún conductor aceptó este viaje">
          La búsqueda se agotó {formatHace(v.busqueda_agotada_en)}. El viaje no se cancela automáticamente: reiniciá la búsqueda o cancelalo.
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader icon="route" title="Recorrido" />
            <CardBody className="flex flex-col gap-4">
              <dl className="grid gap-4 sm:grid-cols-2">
                <Dato label="Origen">{direccionOrigen(v)}</Dato>
                <Dato label="Destino">{direccionDestino(v)}</Dato>
              </dl>
              {marcadores.length ? (
                <MapView marcadores={marcadores} claveEncuadre={v.id} className="h-72" ariaLabel="Mapa del viaje: origen, destino y conductor" />
              ) : null}
              <p className="text-xs text-on-surface-variant">
                El mapa muestra el origen, el destino y, con el viaje en marcha, la última posición informada por el conductor. No representa
                el recorrido por calles.
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader icon="calculate" title="Cotización y precio" subtitle="Precio cerrado calculado por el backend al cotizar." />
            <CardBody>
              <dl className="grid gap-4 sm:grid-cols-3">
                <Dato label="Precio cotizado" mono>
                  {formatMonto(v.costo)}
                </Dato>
                <Dato label="Base sin recargo" mono>
                  {formatMonto(v.monto_base_cotizado)}
                </Dato>
                <Dato label="Recargo dinámico" mono>
                  {formatPorcentaje(v.recargo_dinamico_pct)}
                  {recargo?.motivos?.length ? <span className="block font-body text-xs text-on-surface-variant">{recargo.motivos.join(', ')}</span> : null}
                </Dato>
                <Dato label="Distancia estimada" mono>
                  {formatKm(v.distancia_estimada_km)}
                </Dato>
                <Dato label="Duración estimada" mono>
                  {formatMinutos(v.duracion_estimada_min)}
                </Dato>
                <Dato label="Método de cálculo">{v.metodo_cotizacion ? METODO_COTIZACION[v.metodo_cotizacion] : '—'}</Dato>
                <Dato label="Bandera aplicada" mono>
                  {formatMonto(v.precio_base_aplicado)}
                </Dato>
                <Dato label="Precio por km aplicado" mono>
                  {formatMonto(v.precio_por_km_aplicado)}
                </Dato>
                <Dato label="Precio final" mono>
                  <span className="font-semibold">{formatMonto(v.costo_final)}</span>
                </Dato>
                <Dato label="Distancia recorrida" mono>
                  {v.distancia_final_km !== null ? formatKm(v.distancia_final_km) : formatMetros(v.distancia_recorrida_metros)}
                </Dato>
                <Dato label="Duración real" mono>
                  {formatMinutos(v.duracion_final_min)}
                </Dato>
                <Dato label="Medio de pago elegido">{v.metodo_pago ? METODO_PAGO[v.metodo_pago] : '—'}</Dato>
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              icon="receipt_long"
              title="Cobro"
              actions={
                <>
                  {mostrarEnlaceMp ? (
                    <Button size="sm" variant="outline" icon="link" onClick={enlaceMercadoPago} loading={accion === 'mp'} disabled={accion !== null}>
                      Enlace de Mercado Pago
                    </Button>
                  ) : null}
                  {pago?.estado === 'confirmado' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      icon="download"
                      onClick={descargarComprobante}
                      loading={accion === 'comprobante'}
                      disabled={accion !== null}
                    >
                      Comprobante PDF
                    </Button>
                  ) : null}
                </>
              }
            />
            <CardBody>
              {!pago ? (
                <EmptyState
                  icon="money_off"
                  title="Sin cobro registrado"
                  description={v.estado === 'finalizado' ? 'Registrá el cobro cuando el pasajero pague.' : 'El cobro se registra cuando el viaje finaliza.'}
                />
              ) : (
                <div className="flex flex-col gap-4">
                  <dl className="grid gap-4 sm:grid-cols-3">
                    <Dato label="Estado">
                      <EstadoPagoBadge estado={pago.estado} />
                    </Dato>
                    <Dato label="Medio">{METODO_PAGO[pago.metodo_pago] ?? pago.metodo_pago}</Dato>
                    <Dato label="Importe" mono>
                      {formatMonto(pago.monto)}
                    </Dato>
                    <Dato label="Referencia" mono>
                      {pago.referencia_externa ?? '—'}
                    </Dato>
                    <Dato label="Proveedor">{pago.proveedor === 'mercadopago' ? 'Mercado Pago' : (pago.proveedor ?? 'Manual')}</Dato>
                    <Dato label="Fecha de pago">{formatFechaHora(pago.fecha_pago)}</Dato>
                  </dl>
                  {pago.enlace_pago && pago.estado === 'pendiente' ? (
                    <Alert tipo="info">
                      Enlace de pago vigente hasta {formatFechaHora(pago.preferencia_expira_en)}:{' '}
                      <a href={pago.enlace_pago} target="_blank" rel="noreferrer noopener" className="break-all font-semibold underline">
                        abrir en Mercado Pago
                      </a>
                    </Alert>
                  ) : null}
                  {pago.observacion ? <p className="text-sm text-on-surface-variant">Observación: {pago.observacion}</p> : null}
                  {pago.estado === 'pendiente' && pago.proveedor !== 'mercadopago' ? (
                    <p className="text-sm">
                      Este cobro está pendiente de conciliación.{' '}
                      <Link to="/pagos?estado=pendiente" className="font-semibold text-primary hover:underline">
                        Ir a conciliar
                      </Link>
                    </p>
                  ) : null}
                </div>
              )}
            </CardBody>
          </Card>

          {v.mensajes?.length ? (
            <Card>
              <CardHeader icon="forum" title="Chat del viaje" subtitle="Últimos mensajes entre pasajero y conductor (solo lectura)." />
              <ul className="max-h-80 divide-y divide-outline-variant/30 overflow-y-auto">
                {[...v.mensajes].reverse().map((m) => (
                  <li key={m.id} className="px-5 py-3">
                    <p className="text-xs text-on-surface-variant">
                      {m.emisor_persona_id === v.cliente_id ? 'Pasajero' : m.emisor_persona_id === v.conductor_id ? 'Conductor' : `Persona #${m.emisor_persona_id}`} ·{' '}
                      <span className="font-mono">{formatFechaHora(m.created_at)}</span>
                    </p>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-sm">{m.contenido}</p>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader icon="person" title="Pasajero" />
            <CardBody>
              <dl className="grid gap-3">
                <Dato label="Nombre">
                  {v.cliente ? (
                    <Link to={`/clientes/${v.cliente_id}`} className="font-semibold text-primary hover:underline">
                      {nombreCompleto(v.cliente.persona)}
                    </Link>
                  ) : (
                    '—'
                  )}
                </Dato>
                <Dato label="DNI" mono>
                  {formatDni(v.cliente?.persona?.dni)}
                </Dato>
                <Dato label="Teléfono" mono>
                  {formatTelefono(v.cliente?.persona?.telefono)}
                </Dato>
                {v.calificacion ? <Dato label="Calificación del viaje">{v.calificacion} / 5</Dato> : null}
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader icon="badge" title="Conductor y vehículo" />
            <CardBody>
              {v.conductor ? (
                <dl className="grid gap-3">
                  <Dato label="Conductor">
                    <Link to={`/conductores/${v.conductor_id}`} className="font-semibold text-primary hover:underline">
                      {nombreCompleto(v.conductor.persona)}
                    </Link>
                  </Dato>
                  <Dato label="Teléfono" mono>
                    {formatTelefono(v.conductor.persona?.telefono)}
                  </Dato>
                  <Dato label="Vehículo">
                    {v.vehiculo ? `${v.vehiculo.marca?.nombre ?? ''} ${v.vehiculo.modelo} · ${v.vehiculo.color}`.trim() : '—'}
                  </Dato>
                  <Dato label="Patente" mono>
                    {formatPatente(v.vehiculo?.patente)}
                  </Dato>
                </dl>
              ) : (
                <p className="text-sm text-on-surface-variant">
                  {v.estado === 'solicitado'
                    ? 'Buscando conductor: el sistema ofrece el viaje automáticamente a los conductores cercanos.'
                    : v.estado === 'reservado'
                      ? 'Reserva: el despacho comienza unos minutos antes del horario pactado.'
                      : 'Sin conductor asignado.'}
                </p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader icon="schedule" title="Línea de tiempo" />
            <CardBody>
              <ol className="relative flex flex-col gap-3 border-l border-outline-variant/60 pl-4">
                {[
                  { label: 'Registrado', valor: v.created_at },
                  { label: 'Fecha del viaje', valor: v.fecha_viaje },
                  { label: 'Despachado a conductores', valor: v.despachado_en },
                  { label: 'Búsqueda agotada', valor: v.busqueda_agotada_en },
                  { label: 'Iniciado', valor: v.iniciado_en },
                  { label: 'Finalizado', valor: v.finalizado_en },
                  { label: 'Última actualización', valor: v.updated_at },
                ]
                  .filter((p) => p.valor)
                  .map((p) => (
                    <li key={p.label} className="text-sm">
                      <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-primary-container" aria-hidden="true" />
                      <p className="font-semibold">{p.label}</p>
                      <p className="font-mono text-xs text-on-surface-variant">{formatFechaHora(p.valor)}</p>
                    </li>
                  ))}
              </ol>
            </CardBody>
          </Card>
        </div>
      </div>

      {pagoAbierto ? <RegistrarPagoModal viaje={v} open onClose={() => setPagoAbierto(false)} onRegistrado={viaje.reload} /> : null}
    </>
  );
}
