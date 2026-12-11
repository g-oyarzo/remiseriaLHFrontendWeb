import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, IconButton } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { PageHeader } from '@/components/common/misc';
import { EstadoVehiculoBadge } from '@/components/common/StatusBadges';
import { SelectField } from '@/components/forms/Field';
import { DataTable } from '@/components/tables/DataTable';
import { Pagination } from '@/components/tables/Pagination';
import { useApiQuery } from '@/hooks/useApiQuery';
import { useFiltrosUrl } from '@/hooks/useFiltrosUrl';
import { vehiculosService } from '@/services/flota.service';
import { ESTADOS_VEHICULO, type EstadoVehiculo, type Vehiculo } from '@/types/api';
import { formatPatente } from '@/utils/format';
import { ESTADO_VEHICULO } from '@/utils/labels';
import { VehiculoFormModal } from '../VehiculoFormModal';

const CLAVES = ['estado'] as const;

export default function VehiculosPage() {
  const navigate = useNavigate();
  const { filtros, pagina, setFiltro, setPagina } = useFiltrosUrl(CLAVES);
  const estado = (ESTADOS_VEHICULO as readonly string[]).includes(filtros.estado) ? (filtros.estado as EstadoVehiculo) : '';
  const [editando, setEditando] = useState<Vehiculo | 'nuevo' | null>(null);
  const vehiculos = useApiQuery((signal) => vehiculosService.listar({ estado, page: pagina, per_page: 15 }, signal), [estado, pagina]);

  return (
    <>
      <PageHeader
        title="Vehículos"
        subtitle="Flota registrada. Para asignar un vehículo a un conductor, editá el conductor."
        actions={
          <Button icon="add" onClick={() => setEditando('nuevo')}>
            Registrar vehículo
          </Button>
        }
      />
      <Card>
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-outline-variant/50 p-4">
          <SelectField label="Estado" value={estado} onChange={(e) => setFiltro('estado', e.target.value)} className="w-full sm:w-64">
            <option value="">Todos</option>
            {ESTADOS_VEHICULO.map((e) => (
              <option key={e} value={e}>
                {ESTADO_VEHICULO[e].etiqueta}
              </option>
            ))}
          </SelectField>
          <Button variant="outline" icon="refresh" onClick={vehiculos.reload} loading={vehiculos.loading && !vehiculos.initialLoading}>
            Actualizar
          </Button>
        </div>
        <DataTable<Vehiculo>
          rows={vehiculos.data?.data}
          loading={vehiculos.loading}
          error={vehiculos.error}
          onRetry={vehiculos.reload}
          rowKey={(v) => v.id}
          onRowClick={(v) => navigate(`/vehiculos/${v.id}`)}
          caption="Listado de vehículos"
          empty={{ icon: 'directions_car', title: estado ? 'No hay vehículos en ese estado' : 'Todavía no hay vehículos registrados' }}
          columns={[
            { key: 'patente', header: 'Patente', render: (v) => <span className="font-mono font-semibold tracking-wider">{formatPatente(v.patente)}</span> },
            { key: 'marca', header: 'Marca y modelo', render: (v) => `${v.marca?.nombre ?? ''} ${v.modelo}`.trim() },
            { key: 'color', header: 'Color', hideBelow: 'sm', render: (v) => v.color },
            { key: 'anio', header: 'Año', hideBelow: 'sm', render: (v) => <span className="font-mono">{v.anio}</span> },
            { key: 'estado', header: 'Estado', render: (v) => <EstadoVehiculoBadge estado={v.estado} /> },
            {
              key: 'acciones',
              header: <span className="sr-only">Acciones</span>,
              align: 'right',
              render: (v) => (
                <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
                  <IconButton icon="edit" label={`Editar ${formatPatente(v.patente)}`} onClick={() => setEditando(v)} />
                </div>
              ),
            },
          ]}
        />
        <Pagination meta={vehiculos.data} onPageChange={setPagina} disabled={vehiculos.loading} noun="vehículos" />
      </Card>
      <p className="mt-3 text-xs text-on-surface-variant">La API no permite dar de baja vehículos (se conserva el historial de viajes): usá el estado "Fuera de servicio".</p>

      {editando ? (
        <VehiculoFormModal
          vehiculo={editando === 'nuevo' ? null : editando}
          onClose={() => setEditando(null)}
          onGuardado={() => {
            setEditando(null);
            vehiculos.reload();
          }}
        />
      ) : null}
    </>
  );
}
