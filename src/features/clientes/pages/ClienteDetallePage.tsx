import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button, ButtonLink } from '@/components/common/Button';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { Avatar, Dato, PageHeader, Skeleton } from '@/components/common/misc';
import { EstadoViajeBadge } from '@/components/common/StatusBadges';
import { EmptyState, ErrorState } from '@/components/feedback/states';
import { useApiQuery } from '@/hooks/useApiQuery';
import { clientesService } from '@/services/flota.service';
import { formatDni, formatFecha, formatFechaHora, formatMonto, formatTelefono, nombreCompleto } from '@/utils/format';
import { METODO_PAGO } from '@/utils/labels';
import { direccionDestino, direccionOrigen, montoViaje } from '../../viajes/utils';
import { ClienteFormModal } from '../ClienteFormModal';

export default function ClienteDetallePage() {
  const { id } = useParams();
  const clienteId = Number(id);
  const cliente = useApiQuery((signal) => clientesService.obtener(clienteId, signal), [clienteId]);
  const c = cliente.data;
  const [editando, setEditando] = useState(false);

  if (cliente.error && !c) {
    return (
      <>
        <PageHeader title="Cliente" back={{ to: '/clientes', label: 'Volver a Clientes' }} />
        <Card>
          <ErrorState error={cliente.error} onRetry={cliente.reload} />
        </Card>
      </>
    );
  }
  if (!c) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <>
      <PageHeader
        back={{ to: '/clientes', label: 'Volver a Clientes' }}
        actions={
          <>
            <ButtonLink to={`/viajes?cliente_id=${c.persona_id}`} variant="outline" icon="local_taxi">
              Ver todos sus viajes
            </ButtonLink>
            <Button icon="edit" onClick={() => setEditando(true)}>
              Editar
            </Button>
          </>
        }
        title={
          <span className="flex items-center gap-3">
            <Avatar persona={c.persona} className="h-12 w-12 text-base" />
            {nombreCompleto(c.persona)}
          </span>
        }
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader icon="contact_phone" title="Contacto" />
          <CardBody>
            <dl className="grid gap-3">
              <Dato label="DNI" mono>
                {formatDni(c.persona.dni)}
              </Dato>
              <Dato label="Teléfono" mono>
                {formatTelefono(c.persona.telefono)}
              </Dato>
              <Dato label="Correo electrónico">{c.persona.cuenta?.email ?? 'Sin cuenta en la app (cliente telefónico)'}</Dato>
              <Dato label="Cliente desde">{formatFecha(c.created_at)}</Dato>
            </dl>
          </CardBody>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader icon="history" title="Últimos viajes" subtitle="Los 5 más recientes. El historial completo está en «Ver todos sus viajes»." />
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
                        {v.metodo_pago ? <span className="text-on-surface-variant"> · {METODO_PAGO[v.metodo_pago]}</span> : null}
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
      {editando ? (
        <ClienteFormModal
          open
          cliente={c}
          onClose={() => setEditando(false)}
          onGuardado={() => {
            setEditando(false);
            cliente.reload();
          }}
        />
      ) : null}
    </>
  );
}
