import type { Coordenada, EstadoPago, EstadoViaje } from '@/types/api';

/**
 * Canales y eventos de Reverb usados por el panel (routes/channels.php y
 * app/Events del backend). Los nombres y payloads son los del contrato; no
 * se inventan eventos.
 */

export const CANAL_DESPACHO = 'admin.despacho';
export const canalViaje = (id: number) => `viaje.${id}`;

export const EVENTOS = {
  ubicacion: 'ubicacion.actualizada',
  busquedaAgotada: 'busqueda.agotada',
  estadoViaje: 'viaje.estado',
  /** BACK-008 (2026-12-01): viaje nuevo, solo en admin.despacho. */
  viajeCreado: 'viaje.creado',
  pagoActualizado: 'pago.actualizado',
  mensajeNuevo: 'mensaje.nuevo',
} as const;

export interface EventoUbicacion {
  conductor_id: number;
  ubicacion: Coordenada;
  viaje_id: number | null;
  registrado_en: string;
}

export interface EventoBusquedaAgotada {
  viaje_id: number;
  motivo: string;
}

export interface EventoEstadoViaje {
  viaje_id: number;
  estado: EstadoViaje;
  conductor_id: number | null;
}

export interface EventoPago {
  viaje_id: number;
  pago_id: number;
  estado: EstadoPago;
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null;
}

/** Validación defensiva de payloads: los eventos solo disparan una resincronización o un dibujo. */
export function esEventoUbicacion(valor: unknown): valor is EventoUbicacion {
  if (!esObjeto(valor) || typeof valor.conductor_id !== 'number' || !esObjeto(valor.ubicacion)) return false;
  return Number.isFinite(valor.ubicacion.lat) && Number.isFinite(valor.ubicacion.lng);
}

export function esEventoBusquedaAgotada(valor: unknown): valor is EventoBusquedaAgotada {
  return esObjeto(valor) && typeof valor.viaje_id === 'number';
}
