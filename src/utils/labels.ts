import type {
  EstadoConductor,
  EstadoPago,
  EstadoVehiculo,
  EstadoViaje,
  MetodoCotizacion,
  MetodoPago,
  TipoViaje,
} from '@/types/api';

/**
 * Etiquetas en español y tono visual de los enums del backend.
 * Tonos: verde = completado, azul = en curso, naranja = alerta/espera,
 * rojo = error/cancelado, gris = neutro.
 */
export type Tono = 'verde' | 'azul' | 'naranja' | 'rojo' | 'gris' | 'violeta';

export const ESTADO_VIAJE: Record<EstadoViaje, { etiqueta: string; tono: Tono }> = {
  reservado: { etiqueta: 'Reservado', tono: 'violeta' },
  solicitado: { etiqueta: 'Buscando conductor', tono: 'naranja' },
  aceptado: { etiqueta: 'Aceptado', tono: 'azul' },
  en_curso: { etiqueta: 'En curso', tono: 'azul' },
  finalizado: { etiqueta: 'Finalizado', tono: 'verde' },
  cancelado: { etiqueta: 'Cancelado', tono: 'rojo' },
};

export const ESTADO_PAGO: Record<EstadoPago, { etiqueta: string; tono: Tono }> = {
  pendiente: { etiqueta: 'Pendiente', tono: 'naranja' },
  confirmado: { etiqueta: 'Confirmado', tono: 'verde' },
  rechazado: { etiqueta: 'Rechazado', tono: 'rojo' },
  reintegrado: { etiqueta: 'Reintegrado', tono: 'gris' },
};

export const ESTADO_CONDUCTOR: Record<EstadoConductor, { etiqueta: string; tono: Tono }> = {
  activo: { etiqueta: 'Activo', tono: 'verde' },
  eliminado: { etiqueta: 'Dado de baja', tono: 'gris' },
};

export const ESTADO_VEHICULO: Record<EstadoVehiculo, { etiqueta: string; tono: Tono }> = {
  operando: { etiqueta: 'Operando', tono: 'verde' },
  fueraDeServicio: { etiqueta: 'Fuera de servicio', tono: 'gris' },
  enReparacion: { etiqueta: 'En reparación', tono: 'naranja' },
};

export const METODO_PAGO: Record<MetodoPago, string> = {
  efectivo: 'Efectivo',
  tarjetaDebito: 'Tarjeta de débito',
  tarjetaCredito: 'Tarjeta de crédito',
  qr: 'QR',
};

export const TIPO_VIAJE: Record<TipoViaje, string> = {
  actual: 'Inmediato',
  programado: 'Reserva',
};

export const METODO_COTIZACION: Record<MetodoCotizacion, string> = {
  mapa: 'Recorrido por calles',
  zona: 'Zona tarifaria (contingencia)',
  estimacion_lineal: 'Estimación lineal (contingencia)',
};

export function etiquetaCanal(canal: string | null | undefined): string {
  switch (canal) {
    case 'app':
      return 'App';
    case 'telefono':
      return 'Teléfono';
    case null:
    case undefined:
    case '':
      return '—';
    default:
      return canal;
  }
}

export const ESTADOS_VIAJE_ACTIVOS: EstadoViaje[] = ['solicitado', 'aceptado', 'en_curso'];
