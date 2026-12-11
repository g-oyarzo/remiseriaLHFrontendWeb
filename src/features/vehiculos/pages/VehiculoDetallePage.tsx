import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { Dato, PageHeader, Skeleton } from '@/components/common/misc';
import { EstadoConductorBadge, EstadoVehiculoBadge } from '@/components/common/StatusBadges';
import { EmptyState, ErrorState } from '@/components/feedback/states';
import { useApiQuery } from '@/hooks/useApiQuery';
import { vehiculosService } from '@/services/flota.service';
import { formatDni, formatFecha, formatPatente, nombreCompleto } from '@/utils/format';
import { VehiculoFormModal } from '../VehiculoFormModal';

export default function VehiculoDetallePage() {
  const { id } = useParams();
  const vehiculoId = Number(id);
  const [editando, setEditando] = useState(false);
  const vehiculo = useApiQuery((signal) => vehiculosService.obtener(vehiculoId, signal), [vehiculoId]);
  const v = vehiculo.data;

  if (vehiculo.error && !v) {
    return (
      <>
        <PageHeader title="Vehículo" back={{ to: '/vehiculos', label: 'Volver a Vehículos' }} />
        <Card>
          <ErrorState error={vehiculo.error} onRetry={vehiculo.reload} />
        </Card>
      </>
    );
  }
  if (!v) return <Skeleton className="h-72 w-full" />;

  return (
    <>
      <PageHeader
        back={{ to: '/vehiculos', label: 'Volver a Vehículos' }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {v.marca?.nombre} {v.modelo}
            <span className="rounded border border-outline-variant bg-surface-container-lowest px-2 py-0.5 font-mono text-lg tracking-wider">{formatPatente(v.patente)}</span>
          </span>
        }
        actions={
          <Button variant="outline" icon="edit" onClick={() => setEditando(true)}>
            Editar
          </Button>
        }
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader icon="directions_car" title="Datos del vehículo" />
          <CardBody>
            <dl className="grid gap-3">
              <Dato label="Marca">{v.marca?.nombre ?? '—'}</Dato>
              <Dato label="Modelo">{v.modelo}</Dato>
              <Dato label="Color">{v.color}</Dato>
              <Dato label="Año" mono>
                {v.anio}
              </Dato>
              <Dato label="Estado">
                <EstadoVehiculoBadge estado={v.estado} />
              </Dato>
              <Dato label="Registrado">{formatFecha(v.created_at)}</Dato>
            </dl>
          </CardBody>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader icon="group" title="Conductor asignado" />
          {v.conductores.length === 0 ? (
            <EmptyState icon="person_off" title="Sin conductor asignado" description="Asignalo desde la edición de un conductor." />
          ) : (
            <ul className="divide-y divide-outline-variant/30">
              {v.conductores.map((c) => (
                <li key={c.persona_id}>
                  <Link to={`/conductores/${c.persona_id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-surface-container-low">
                    <div>
                      <p className="font-semibold">{nombreCompleto(c.persona)}</p>
                      <p className="font-mono text-xs text-on-surface-variant">DNI {formatDni(c.persona.dni)}</p>
                    </div>
                    <EstadoConductorBadge estado={c.estado} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      {editando ? (
        <VehiculoFormModal
          vehiculo={v}
          onClose={() => setEditando(false)}
          onGuardado={() => {
            setEditando(false);
            vehiculo.reload();
          }}
        />
      ) : null}
    </>
  );
}
