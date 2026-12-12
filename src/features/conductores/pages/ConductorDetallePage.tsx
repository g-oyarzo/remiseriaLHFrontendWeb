import { Link, useParams } from 'react-router-dom';
import { Button, ButtonLink } from '@/components/common/Button';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { Avatar, Dato, PageHeader, Skeleton } from '@/components/common/misc';
import { EstadoConductorBadge, EstadoVehiculoBadge, EstadoViajeBadge, ServicioBadge } from '@/components/common/StatusBadges';
import { EmptyState, ErrorState } from '@/components/feedback/states';
import { useApiQuery } from '@/hooks/useApiQuery';
import { conductoresService } from '@/services/conductores.service';
import {
  formatCuil,
  formatDecimal,
  formatDireccion,
  formatDni,
  formatFecha,
  formatFechaHora,
  formatHace,
  formatMonto,
  formatPatente,
  formatTelefono,
  nombreCompleto,
} from '@/utils/format';
import { direccionDestino, direccionOrigen, montoViaje } from '../../viajes/utils';
import { useCambiarEstadoConductor } from '../useCambiarEstadoConductor';

export default function ConductorDetallePage() {
  const { id } = useParams();
  const conductorId = Number(id);
  const conductor = useApiQuery((signal) => conductoresService.obtener(conductorId, signal), [conductorId]);
  const { cambiar, procesando } = useCambiarEstadoConductor(conductor.reload);
  const c = conductor.data;

  if (conductor.error && !c) {
    return (
      <>
        <PageHeader title="Conductor" back={{ to: '/conductores', label: 'Volver a Conductores' }} />
        <Card>
          <ErrorState error={conductor.error} onRetry={conductor.reload} />
        </Card>
      </>
    );
  }
  if (!c) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-72 lg:col-span-2" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        back={{ to: '/conductores', label: 'Volver a Conductores' }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <Avatar persona={c.persona} className="h-12 w-12 text-base" />
            {nombreCompleto(c.persona)}
            <EstadoConductorBadge estado={c.estado} />
          </span>
        }
        actions={
          c.estado === 'activo' ? (
            <>
              <ButtonLink to={`/conductores/${c.persona_id}/editar`} variant="outline" icon="edit">
                Editar
              </ButtonLink>
              <Button variant="danger" icon="person_off" onClick={() => cambiar(c)} loading={procesando === c.persona_id}>
                Dar de baja
              </Button>
            </>
          ) : (
            <Button icon="person_check" onClick={() => cambiar(c)} loading={procesando === c.persona_id}>
              Reactivar
            </Button>
          )
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader icon="badge" title="Legajo" />
            <CardBody>
              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Dato label="DNI" mono>
                  {formatDni(c.persona.dni)}
                </Dato>
                <Dato label="CUIL" mono>
                  {formatCuil(c.cuil)}
                </Dato>
                <Dato label="Fecha de nacimiento">{formatFecha(c.fecha_nacimiento)}</Dato>
                <Dato label="Teléfono" mono>
                  {formatTelefono(c.persona.telefono)}
                </Dato>
                <Dato label="Correo electrónico">{c.persona.cuenta?.email ?? 'Sin cuenta'}</Dato>
                <Dato label="Domicilio">{formatDireccion(c.domicilio_calle, c.domicilio_numero, c.domicilio_localidad) || '—'}</Dato>
                <Dato label="Calificación">{c.calificacion ? `${formatDecimal(c.calificacion)} / 5` : 'Sin calificaciones'}</Dato>
                <Dato label="Alta en el sistema">{formatFecha(c.created_at)}</Dato>
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader icon="history" title="Últimos viajes" subtitle="Los 5 más recientes informados por la API." />
            {c.viajes.length === 0 ? (
              <EmptyState icon="local_taxi" title="Sin viajes registrados" />
            ) : (
              <ul className="divide-y divide-outline-variant/30">
                {c.viajes.map((v) => (
                  <li key={v.id}>
                    <Link to={`/viajes/${v.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 hover:bg-surface-container-low">
                      <div className="min-w-0">
                        <p className="text-sm">
                          <span className="font-mono font-semibold text-primary">#{v.id}</span> · {formatFechaHora(v.fecha_viaje)}
                        </p>
                        <p className="truncate text-xs text-on-surface-variant">
                          {direccionOrigen(v)} → {direccionDestino(v)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-sm">{formatMonto(montoViaje(v))}</span>
                        <EstadoViajeBadge estado={v.estado} />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader icon="sensors" title="Servicio" />
            <CardBody>
              <dl className="grid gap-3">
                <Dato label="Estado de servicio">{c.estado === 'activo' ? <ServicioBadge enServicio={c.en_servicio} /> : '—'}</Dato>
                <Dato label="Última ubicación">{c.ubicacion_actualizada_en ? formatHace(c.ubicacion_actualizada_en) : 'Sin datos'}</Dato>
              </dl>
              <p className="mt-3 text-xs text-on-surface-variant">El conductor activa o pausa su servicio desde la app.</p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader icon="directions_car" title="Vehículo asignado" />
            <CardBody>
              {c.vehiculo ? (
                <dl className="grid gap-3">
                  <Dato label="Vehículo">
                    <Link to={`/vehiculos/${c.vehiculo.id}`} className="font-semibold text-primary hover:underline">
                      {c.vehiculo.marca?.nombre} {c.vehiculo.modelo}
                    </Link>
                  </Dato>
                  <Dato label="Patente" mono>
                    {formatPatente(c.vehiculo.patente)}
                  </Dato>
                  <Dato label="Color / Año">
                    {c.vehiculo.color} · {c.vehiculo.anio}
                  </Dato>
                  <Dato label="Estado">
                    <EstadoVehiculoBadge estado={c.vehiculo.estado} />
                  </Dato>
                </dl>
              ) : (
                <p className="text-sm text-on-surface-variant">Sin vehículo asignado: no recibe ofertas de viaje.</p>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
