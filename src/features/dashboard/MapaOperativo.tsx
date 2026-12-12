import { useMemo } from 'react';
import { Card, CardHeader } from '@/components/common/Card';
import { Skeleton } from '@/components/common/misc';
import { Alert, ErrorState } from '@/components/feedback/states';
import { MapView, type MarcadorMapa } from '@/components/map/MapView';
import type { ApiError } from '@/services/errors';
import type { Conductor } from '@/types/api';
import { formatHace, formatNumero, formatPatente, nombreCompleto } from '@/utils/format';

export interface PosicionConductor {
  lat: number;
  lng: number;
  registradoEn: string;
  viajeId: number | null;
}

interface Props {
  conductores: Conductor[] | undefined;
  viajePorConductor: Map<number, number> | undefined;
  enVivo: Record<number, PosicionConductor>;
  cargando: boolean;
  error: ApiError | null;
  onRetry: () => void;
  tiempoRealConfigurado: boolean;
  listadoIncompleto: boolean;
  ahora: number;
}

/**
 * Mapa de la flota con posiciones reales:
 * - Inicial: `ubicacion_actual` de los conductores activos en servicio
 *   (el backend la persiste cada ~15 s).
 * - En vivo: evento `ubicacion.actualizada` del canal `admin.despacho`.
 * Sin posición informada, el conductor no se dibuja.
 */
export function MapaOperativo({
  conductores,
  viajePorConductor,
  enVivo,
  cargando,
  error,
  onRetry,
  tiempoRealConfigurado,
  listadoIncompleto,
  ahora,
}: Props) {
  const { marcadores, libres, enViaje, sinPosicion } = useMemo(() => {
    const lista: MarcadorMapa[] = [];
    let libresCount = 0;
    let enViajeCount = 0;
    let sinPos = 0;
    const vistos = new Set<number>();

    for (const c of conductores ?? []) {
      vistos.add(c.persona_id);
      const vivo = enVivo[c.persona_id];
      if (!c.en_servicio && !vivo) continue;
      const posicion = vivo ?? (c.ubicacion_actual ? { ...c.ubicacion_actual, registradoEn: c.ubicacion_actualizada_en ?? '', viajeId: null } : null);
      if (!posicion) {
        sinPos += 1;
        continue;
      }
      const viajeId = vivo ? vivo.viajeId : (viajePorConductor?.get(c.persona_id) ?? null);
      const ocupado = viajeId !== null;
      if (ocupado) enViajeCount += 1;
      else libresCount += 1;
      const vehiculo = c.vehiculo ? ` · ${formatPatente(c.vehiculo.patente)}` : '';
      const cuando = posicion.registradoEn ? ` · ${formatHace(posicion.registradoEn, ahora)}` : '';
      lista.push({
        id: `c${c.persona_id}`,
        lat: posicion.lat,
        lng: posicion.lng,
        tipo: ocupado ? 'viaje' : 'libre',
        titulo: `${nombreCompleto(c.persona)}${vehiculo}${ocupado ? ` · viaje #${viajeId}` : ' · libre'}${cuando}`,
      });
    }
    // Conductores que informan posición pero no estaban en el listado inicial.
    for (const [id, p] of Object.entries(enVivo)) {
      const conductorId = Number(id);
      if (vistos.has(conductorId)) continue;
      const ocupado = p.viajeId !== null;
      if (ocupado) enViajeCount += 1;
      else libresCount += 1;
      lista.push({
        id: `c${conductorId}`,
        lat: p.lat,
        lng: p.lng,
        tipo: ocupado ? 'viaje' : 'libre',
        titulo: `Conductor #${conductorId}${ocupado ? ` · viaje #${p.viajeId}` : ''} · ${formatHace(p.registradoEn, ahora)}`,
      });
    }
    return { marcadores: lista, libres: libresCount, enViaje: enViajeCount, sinPosicion: sinPos };
  }, [conductores, viajePorConductor, enVivo, ahora]);

  return (
    <Card className="h-full">
      <CardHeader
        title="Mapa operativo"
        subtitle={tiempoRealConfigurado ? 'Posiciones informadas por los conductores, en tiempo real.' : 'Últimas posiciones informadas (tiempo real no configurado).'}
        actions={
          <div className="flex flex-wrap gap-2 font-mono text-[12px]">
            <span className="inline-flex items-center gap-1.5 rounded border border-outline-variant/60 px-2 py-1">
              <span className="h-2 w-2 rounded-full bg-primary-container" aria-hidden="true" /> Libres ({formatNumero(libres)})
            </span>
            <span className="inline-flex items-center gap-1.5 rounded border border-outline-variant/60 px-2 py-1">
              <span className="h-2 w-2 rounded-full bg-blue-700" aria-hidden="true" /> En viaje ({formatNumero(enViaje)})
            </span>
          </div>
        }
      />
      <div className="flex flex-col gap-3 p-4">
        {error ? (
          <ErrorState error={error} onRetry={onRetry} compact />
        ) : cargando ? (
          <Skeleton className="h-[420px] w-full" />
        ) : (
          <>
            <MapView
              marcadores={marcadores}
              claveEncuadre={conductores ? 'inicial' : undefined}
              className="h-[420px]"
              ariaLabel="Mapa de conductores en servicio"
            />
            {marcadores.length === 0 ? (
              <Alert tipo="info">No hay conductores en servicio con una ubicación informada en este momento.</Alert>
            ) : null}
            {sinPosicion ? (
              <p className="text-xs text-on-surface-variant">
                {formatNumero(sinPosicion)} conductor(es) en servicio todavía no informaron su ubicación.
              </p>
            ) : null}
            {listadoIncompleto ? (
              <p className="text-xs text-on-surface-variant">Se muestran los primeros 1.000 conductores activos.</p>
            ) : null}
          </>
        )}
      </div>
    </Card>
  );
}
