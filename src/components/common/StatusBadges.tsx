import type { EstadoConductor, EstadoPago, EstadoVehiculo, EstadoViaje } from '@/types/api';
import { ESTADO_CONDUCTOR, ESTADO_PAGO, ESTADO_VEHICULO, ESTADO_VIAJE } from '@/utils/labels';
import { Badge } from './Badge';

export function EstadoViajeBadge({ estado }: { estado: EstadoViaje }) {
  const info = ESTADO_VIAJE[estado] ?? { etiqueta: estado, tono: 'gris' as const };
  return (
    <Badge tono={info.tono} punto>
      {info.etiqueta}
    </Badge>
  );
}

export function EstadoPagoBadge({ estado }: { estado: EstadoPago }) {
  const info = ESTADO_PAGO[estado] ?? { etiqueta: estado, tono: 'gris' as const };
  return <Badge tono={info.tono}>{info.etiqueta}</Badge>;
}

export function EstadoConductorBadge({ estado }: { estado: EstadoConductor }) {
  const info = ESTADO_CONDUCTOR[estado] ?? { etiqueta: estado, tono: 'gris' as const };
  return <Badge tono={info.tono}>{info.etiqueta}</Badge>;
}

export function EstadoVehiculoBadge({ estado }: { estado: EstadoVehiculo }) {
  const info = ESTADO_VEHICULO[estado] ?? { etiqueta: estado, tono: 'gris' as const };
  return <Badge tono={info.tono}>{info.etiqueta}</Badge>;
}

export function ServicioBadge({ enServicio }: { enServicio: boolean }) {
  return (
    <Badge tono={enServicio ? 'azul' : 'gris'} punto>
      {enServicio ? 'En servicio' : 'Fuera de servicio'}
    </Badge>
  );
}
