import { useState } from 'react';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { Icon } from '@/components/common/Icon';
import { PageHeader, Skeleton } from '@/components/common/misc';
import { Alert, ErrorState } from '@/components/feedback/states';
import { useApiQuery } from '@/hooks/useApiQuery';
import { pagosService } from '@/services/pagos.service';
import { tarifasService } from '@/services/tarifas.service';
import { RecargoDinamicoForm } from '../RecargoDinamicoForm';
import { ZonasTarifarias } from '../ZonasTarifarias';

type Seccion = 'recargo' | 'zonas' | 'pagos' | 'otros';

const SECCIONES: Array<{ id: Seccion; label: string; icon: string }> = [
  { id: 'recargo', label: 'Recargo dinámico', icon: 'trending_up' },
  { id: 'zonas', label: 'Zonas de contingencia', icon: 'map' },
  { id: 'pagos', label: 'Medios de pago', icon: 'credit_card' },
  { id: 'otros', label: 'Otros parámetros', icon: 'tune' },
];

export default function ConfiguracionPage() {
  const [seccion, setSeccion] = useState<Seccion>('recargo');

  return (
    <>
      <PageHeader title="Configuración del sistema" subtitle="Parámetros operativos que el backend permite administrar desde el panel." />
      <div role="tablist" aria-label="Secciones de configuración" className="mb-6 flex gap-2 overflow-x-auto pb-1">
        {SECCIONES.map((s) => (
          <button
            key={s.id}
            role="tab"
            type="button"
            aria-selected={seccion === s.id}
            onClick={() => setSeccion(s.id)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-container/30 ${
              seccion === s.id ? 'bg-primary-container text-on-primary' : 'border border-outline-variant/60 bg-surface-container-lowest text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Icon name={s.icon} className="text-[18px]" />
            {s.label}
          </button>
        ))}
      </div>

      <div role="tabpanel">
        {seccion === 'recargo' ? <SeccionRecargo /> : null}
        {seccion === 'zonas' ? <ZonasTarifarias /> : null}
        {seccion === 'pagos' ? <SeccionPagos /> : null}
        {seccion === 'otros' ? <SeccionOtros /> : null}
      </div>
    </>
  );
}

function SeccionRecargo() {
  const tarifa = useApiQuery((signal) => tarifasService.vigente(signal), []);
  if (tarifa.error) {
    return (
      <Card>
        <ErrorState error={tarifa.error} onRetry={tarifa.reload} />
      </Card>
    );
  }
  if (tarifa.initialLoading) return <Skeleton className="h-96 w-full" />;
  if (!tarifa.data) {
    return <Alert tipo="advertencia">No hay una tarifa vigente. Cargala en Tarifas antes de configurar el recargo dinámico.</Alert>;
  }
  return <RecargoDinamicoForm key={tarifa.data.id} tarifa={tarifa.data} onGuardado={tarifa.reload} />;
}

function Estado({ activo, si = 'Habilitado', no = 'Deshabilitado' }: { activo: boolean; si?: string; no?: string }) {
  return <Badge tono={activo ? 'verde' : 'gris'}>{activo ? si : no}</Badge>;
}

function SeccionPagos() {
  const mp = useApiQuery((signal) => pagosService.configuracionMercadoPago(signal), []);
  return (
    <Card>
      <CardHeader icon="credit_card" title="Medios de pago" subtitle="Estado informado por el backend. Se configura con variables de entorno del servidor, no desde el panel." />
      <CardBody>
        {mp.error ? (
          <ErrorState error={mp.error} onRetry={mp.reload} compact />
        ) : !mp.data ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <ul className="divide-y divide-outline-variant/30">
            <li className="flex items-center justify-between gap-4 py-3">
              <div>
                <p className="font-semibold">Efectivo</p>
                <p className="text-sm text-on-surface-variant">Lo registra el conductor al finalizar; queda confirmado.</p>
              </div>
              <Estado activo />
            </li>
            <li className="flex items-center justify-between gap-4 py-3">
              <div>
                <p className="font-semibold">QR y tarjeta fuera de Mercado Pago</p>
                <p className="text-sm text-on-surface-variant">Requieren el número de operación y la conciliación del administrador.</p>
              </div>
              <Estado activo />
            </li>
            <li className="flex items-center justify-between gap-4 py-3">
              <div>
                <p className="font-semibold">Mercado Pago (enlace de pago)</p>
                <p className="text-sm text-on-surface-variant">Confirmación automática por webhook.</p>
              </div>
              <Estado activo={mp.data.habilitado} />
            </li>
            <li className="flex items-center justify-between gap-4 py-3">
              <div>
                <p className="font-semibold">Tarjetas guardadas</p>
                <p className="text-sm text-on-surface-variant">El pasajero paga con CVV desde la app.</p>
              </div>
              <Estado activo={mp.data.tarjetas_guardadas} />
            </li>
            <li className="flex items-center justify-between gap-4 py-3">
              <div>
                <p className="font-semibold">Cobro automático al finalizar</p>
                <p className="text-sm text-on-surface-variant">Requiere la habilitación comercial de Mercado Pago.</p>
              </div>
              <Estado activo={mp.data.pagos_automaticos} />
            </li>
          </ul>
        )}
      </CardBody>
    </Card>
  );
}

function SeccionOtros() {
  return (
    <Card>
      <CardHeader icon="tune" title="Parámetros sin administración desde el panel" />
      <CardBody className="flex flex-col gap-3 text-sm">
        <p>La API actual no expone endpoints para consultar ni modificar estos parámetros, por lo que el panel no los muestra ni permite editarlos:</p>
        <ul className="list-disc pl-5 text-on-surface-variant">
          <li>Parámetros de despacho (tiempo de aceptación de ofertas, radio de búsqueda, reintentos): se definen en la configuración del servidor.</li>
          <li>Anticipación de reservas y límites de reportes: configuración del servidor.</li>
          <li>Datos de la empresa (razón social, CUIT, teléfonos).</li>
          <li>Usuarios administradores y roles: no hay alta ni edición de administradores en la API.</li>
        </ul>
        <Alert tipo="info">Para administrarlos desde el panel hace falta que el backend agregue los endpoints correspondientes.</Alert>
      </CardBody>
    </Card>
  );
}
