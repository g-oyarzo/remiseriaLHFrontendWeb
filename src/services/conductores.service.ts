import type {
  ConData,
  ConMensaje,
  Conductor,
  ConductorCercano,
  ConductorDetalle,
  EstadoConductor,
  Paginado,
} from '@/types/api';
import { get, patch, post, put, todasLasPaginas } from './http';

export interface FiltrosConductores {
  nombre?: string;
  dni?: string;
  estado?: EstadoConductor | '';
  page?: number;
  per_page?: number;
}

export interface DatosVehiculoNuevo {
  marca_id: number;
  modelo: string;
  patente: string;
  color: string;
  anio: number;
}

/**
 * Cuerpo de POST/PUT /admin/conductores (ConductorController::reglasConductor).
 * PUT es un reemplazo completo: si no se envía vehiculo_id ni vehiculo, el
 * conductor queda sin vehículo. `password` es opcional en la edición.
 */
export interface DatosConductor {
  dni: string;
  nombre: string;
  apellido: string;
  telefono: string | null;
  email: string;
  password?: string;
  cuil: string;
  fecha_nacimiento: string;
  domicilio_localidad: string;
  domicilio_calle: string;
  domicilio_numero: string;
  vehiculo_id?: number | null;
  vehiculo?: DatosVehiculoNuevo;
}

export const conductoresService = {
  listar(filtros: FiltrosConductores, signal?: AbortSignal) {
    return get<Paginado<Conductor>>('/admin/conductores', { ...filtros }, { signal });
  },

  /** Cantidad total según un filtro (usa per_page=1 y lee `total`). */
  async contar(estado: EstadoConductor, signal?: AbortSignal): Promise<number> {
    const res = await get<Paginado<Conductor>>('/admin/conductores', { estado, per_page: 1 }, { signal });
    return res.total;
  },

  /** Todos los conductores activos (para el mapa y los indicadores de servicio). */
  activos(signal?: AbortSignal) {
    return todasLasPaginas((page) =>
      get<Paginado<Conductor>>('/admin/conductores', { estado: 'activo', per_page: 100, page }, { signal }),
    );
  },

  async obtener(id: number, signal?: AbortSignal): Promise<ConductorDetalle> {
    const res = await get<ConData<ConductorDetalle>>(`/admin/conductores/${id}`, undefined, { signal });
    return res.data;
  },

  crear(datos: DatosConductor) {
    return post<ConMensaje<Conductor>>('/admin/conductores', datos);
  },

  actualizar(id: number, datos: DatosConductor) {
    return put<ConMensaje<Conductor>>(`/admin/conductores/${id}`, datos);
  },

  /** PATCH /admin/conductores/{id}/estado: "eliminado" = baja lógica (revoca sus sesiones); "activo" = reactivar. */
  cambiarEstado(id: number, estado: EstadoConductor) {
    return patch<ConMensaje<Conductor>>(`/admin/conductores/${id}/estado`, { estado });
  },

  /** GET /conductores/cercanos: disponibles (activos, en servicio, con vehículo y sin viaje activo). */
  async cercanos(params: { lat: number; lng: number; radio_metros?: number; limite?: number }, signal?: AbortSignal) {
    const res = await get<ConData<ConductorCercano[]>>('/conductores/cercanos', { ...params }, { signal });
    return res.data;
  },
};
