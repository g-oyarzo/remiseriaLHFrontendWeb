import type { ViajeBase } from '@/types/api';
import { formatCoordenada, formatDireccion } from '@/utils/format';

export function direccionOrigen(v: ViajeBase): string {
  return formatDireccion(v.origen_calle, v.origen_numero, v.origen_localidad) || formatCoordenada(v.origen);
}

export function direccionDestino(v: ViajeBase): string {
  return formatDireccion(v.destino_calle, v.destino_numero, v.destino_localidad) || formatCoordenada(v.destino);
}

/** Importe a mostrar: el final si existe; si no, el cotizado (precio cerrado). */
export function montoViaje(v: ViajeBase): string | null {
  return v.costo_final ?? v.costo;
}

export function estaActivo(v: Pick<ViajeBase, 'estado'>): boolean {
  return v.estado === 'solicitado' || v.estado === 'aceptado' || v.estado === 'en_curso' || v.estado === 'reservado';
}
