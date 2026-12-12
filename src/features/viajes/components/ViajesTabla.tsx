import { useNavigate } from 'react-router-dom';
import { EstadoViajeBadge } from '@/components/common/StatusBadges';
import { DataTable, type Columna } from '@/components/tables/DataTable';
import type { ApiError } from '@/services/errors';
import type { Viaje } from '@/types/api';
import { formatFechaHora, formatHora, formatMonto, nombreCompleto } from '@/utils/format';
import { TIPO_VIAJE, etiquetaCanal } from '@/utils/labels';
import { direccionDestino, direccionOrigen, montoViaje } from '../utils';

interface Props {
  viajes: Viaje[] | undefined;
  loading: boolean;
  error: ApiError | null;
  onRetry: () => void;
  compacta?: boolean;
  empty?: { title: string; description?: string };
}

/** Tabla de viajes reutilizada en el dashboard y en el listado. */
export function ViajesTabla({ viajes, loading, error, onRetry, compacta = false, empty }: Props) {
  const navigate = useNavigate();

  const columnas: Columna<Viaje>[] = [
    {
      key: 'id',
      header: 'N°',
      render: (v) => <span className="font-mono font-semibold text-primary">#{v.id}</span>,
    },
    {
      key: 'fecha',
      header: compacta ? 'Hora' : 'Fecha',
      render: (v) => (
        <span className="whitespace-nowrap font-mono text-[13px]">{compacta ? formatHora(v.fecha_viaje) : formatFechaHora(v.fecha_viaje)}</span>
      ),
    },
    {
      key: 'cliente',
      header: 'Cliente',
      render: (v) => (
        <div className="min-w-0">
          <p className="truncate font-semibold">{nombreCompleto(v.cliente?.persona)}</p>
          <p className="text-xs text-on-surface-variant">
            {etiquetaCanal(v.canal)} · {TIPO_VIAJE[v.tipo] ?? v.tipo}
          </p>
        </div>
      ),
    },
    {
      key: 'conductor',
      header: 'Conductor',
      hideBelow: 'md',
      render: (v) =>
        v.conductor?.persona ? (
          <span className="whitespace-nowrap">{nombreCompleto(v.conductor.persona)}</span>
        ) : (
          <span className="text-on-surface-variant">Sin asignar</span>
        ),
    },
    {
      key: 'ruta',
      header: 'Origen → Destino',
      hideBelow: compacta ? 'lg' : 'md',
      render: (v) => (
        <div className="max-w-[280px] text-[13px]">
          <p className="truncate" title={direccionOrigen(v)}>
            {direccionOrigen(v)}
          </p>
          <p className="truncate text-on-surface-variant" title={direccionDestino(v)}>
            → {direccionDestino(v)}
          </p>
        </div>
      ),
    },
    ...(!compacta
      ? [
          {
            key: 'monto',
            header: 'Importe',
            align: 'right' as const,
            hideBelow: 'sm' as const,
            render: (v: Viaje) => <span className="whitespace-nowrap font-mono">{formatMonto(montoViaje(v))}</span>,
          },
        ]
      : []),
    { key: 'estado', header: 'Estado', render: (v) => <EstadoViajeBadge estado={v.estado} /> },
  ];

  return (
    <DataTable
      columns={columnas}
      rows={viajes}
      rowKey={(v) => v.id}
      loading={loading}
      error={error}
      onRetry={onRetry}
      onRowClick={(v) => navigate(`/viajes/${v.id}`)}
      skeletonRows={compacta ? 5 : 8}
      caption="Viajes"
      empty={{ icon: 'local_taxi', title: empty?.title ?? 'No hay viajes para mostrar', description: empty?.description }}
    />
  );
}
