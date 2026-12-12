import type { ConData, ConMensaje, Paginado, Tarifa, ZonaTarifaria } from '@/types/api';
import { ApiError } from './errors';
import { del, get, put, post } from './http';

/**
 * Cuerpo de PUT /admin/tarifas (ActualizarTarifaRequest). Cada guardado crea
 * una versión nueva de la tarifa y desactiva la anterior. Los parámetros del
 * recargo dinámico que se omiten conservan el valor de la versión vigente.
 */
export interface DatosTarifa {
  precio_base: string;
  precio_por_km: string;
  zona?: string | null;
  demanda_umbral_ratio?: string | null;
  demanda_recargo_pct?: string;
  lluvia_umbral_mm?: string;
  lluvia_recargo_pct?: string;
  recargo_maximo_pct?: string;
}

export interface DatosZona {
  nombre: string;
  distancia_max_km: string;
  monto: string;
  activa?: boolean;
}

export const tarifasService = {
  /** GET /admin/tarifas: tarifa vigente; null si no hay ninguna (404). */
  async vigente(signal?: AbortSignal): Promise<Tarifa | null> {
    try {
      const res = await get<ConData<Tarifa>>('/admin/tarifas', undefined, { signal });
      return res.data;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  },

  historial(filtros: { page?: number; per_page?: number }, signal?: AbortSignal) {
    return get<Paginado<Tarifa>>('/admin/tarifas/historial', { ...filtros }, { signal });
  },

  actualizar(datos: DatosTarifa) {
    return put<ConMensaje<Tarifa>>('/admin/tarifas', datos);
  },
};

export const zonasService = {
  async listar(signal?: AbortSignal): Promise<ZonaTarifaria[]> {
    const res = await get<ConData<ZonaTarifaria[]>>('/admin/zonas-tarifarias', undefined, { signal });
    return res.data;
  },
  crear(datos: DatosZona) {
    return post<ConData<ZonaTarifaria>>('/admin/zonas-tarifarias', datos);
  },
  actualizar(id: number, datos: DatosZona) {
    return put<ConData<ZonaTarifaria>>(`/admin/zonas-tarifarias/${id}`, datos);
  },
  /** DELETE = desactivar (no borra). */
  desactivar(id: number) {
    return del<ConData<ZonaTarifaria>>(`/admin/zonas-tarifarias/${id}`);
  },
};
