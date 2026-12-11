import type {
  ConData,
  ConMensaje,
  Cotizacion,
  EnlaceMercadoPago,
  EstadoViaje,
  MetodoPago,
  PagoConComprobante,
  Paginado,
  TipoViaje,
  Viaje,
} from '@/types/api';
import { descargar, get, patch, post } from './http';

export interface FiltrosViajes {
  estado?: EstadoViaje | '';
  tipo?: TipoViaje | '';
  page?: number;
  per_page?: number;
  /** WEB-002 (2026-12-01): filtros de administrador del backend (BACK-004). */
  fecha_desde?: string;
  fecha_hasta?: string;
  cliente_id?: number | '';
  conductor_id?: number | '';
  canal?: 'app' | 'telefono' | '';
}

export interface Punto {
  lat: number;
  lng: number;
}

export interface Direccion {
  calle?: string | null;
  numero?: string | null;
  localidad?: string | null;
}

export interface ClienteTelefonico {
  dni: string;
  nombre: string;
  apellido: string;
  telefono: string;
}

/** Cuerpo de POST /admin/viajes/registrar (RegistrarViajeTelefonicoRequest). */
export interface DatosViajeTelefonico {
  cliente_id?: number;
  cliente?: ClienteTelefonico;
  origen: Punto;
  destino: Punto;
  direccionOrigen: Direccion;
  direccionDestino: Direccion;
  metodo_pago: MetodoPago;
  cotizacion_id: string;
  /** "YYYY-MM-DD HH:mm:ss" en la hora de Argentina; ausente = viaje inmediato. */
  fecha_viaje?: string;
}

function texto(valor: string | null | undefined): string | undefined {
  const limpio = (valor ?? '').trim();
  return limpio ? limpio : undefined;
}

export const viajesService = {
  listar(filtros: FiltrosViajes, signal?: AbortSignal) {
    return get<Paginado<Viaje>>('/viajes', { ...filtros }, { signal });
  },

  /** Total de viajes en un estado (per_page=1, lee `total`). */
  async contar(estado: EstadoViaje, signal?: AbortSignal): Promise<number> {
    const res = await get<Paginado<Viaje>>('/viajes', { estado, per_page: 1 }, { signal });
    return res.total;
  },

  async obtener(id: number, signal?: AbortSignal): Promise<Viaje> {
    const res = await get<ConData<Viaje>>(`/viajes/${id}`, undefined, { signal });
    return res.data;
  },

  /** POST /viajes/cotizar. Con reserva=true se cotiza sin recargo dinámico. */
  async cotizar(origen: Punto, destino: Punto, reserva: boolean): Promise<Cotizacion> {
    const res = await post<ConData<Cotizacion>>('/viajes/cotizar', {
      origen_lat: origen.lat,
      origen_lng: origen.lng,
      destino_lat: destino.lat,
      destino_lng: destino.lng,
      reserva,
    });
    return res.data;
  },

  /** POST /admin/viajes/registrar (CU 10). El despacho al conductor lo hace el backend. */
  registrarTelefonico(datos: DatosViajeTelefonico) {
    return post<ConMensaje<Viaje>>('/admin/viajes/registrar', {
      ...(datos.cliente_id ? { cliente_id: datos.cliente_id } : { cliente: datos.cliente }),
      origen_lat: datos.origen.lat,
      origen_lng: datos.origen.lng,
      destino_lat: datos.destino.lat,
      destino_lng: datos.destino.lng,
      origen_calle: texto(datos.direccionOrigen.calle),
      origen_numero: texto(datos.direccionOrigen.numero),
      origen_localidad: texto(datos.direccionOrigen.localidad),
      destino_calle: texto(datos.direccionDestino.calle),
      destino_numero: texto(datos.direccionDestino.numero),
      destino_localidad: texto(datos.direccionDestino.localidad),
      metodo_pago: datos.metodo_pago,
      cotizacion_id: datos.cotizacion_id,
      fecha_viaje: datos.fecha_viaje,
    });
  },

  cancelar(id: number) {
    return patch<ConMensaje<Viaje>>(`/viajes/${id}/cancelar`);
  },

  /** POST /admin/viajes/{id}/reasignar: reinicia una búsqueda de conductor (solo "solicitado"). */
  reasignar(id: number) {
    return post<{ message: string }>(`/admin/viajes/${id}/reasignar`);
  },

  /** POST /conductor/viajes/{id}/pago: cobro manual (admin o conductor asignado). El monto debe ser el costo final exacto. */
  registrarPago(id: number, datos: { metodo_pago: MetodoPago; monto: string; referencia_externa?: string }) {
    return post<ConMensaje<PagoConComprobante>>(`/conductor/viajes/${id}/pago`, datos);
  },

  /** POST /viajes/{id}/pago/mercadopago: genera o reutiliza el enlace de Checkout Pro. */
  enlaceMercadoPago(id: number) {
    return post<ConMensaje<EnlaceMercadoPago>>(`/viajes/${id}/pago/mercadopago`);
  },

  /** GET /viajes/{id}/comprobante (PDF, solo con el pago confirmado). */
  comprobante(id: number) {
    return descargar(`/viajes/${id}/comprobante`);
  },
};
