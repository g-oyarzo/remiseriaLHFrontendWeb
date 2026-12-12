import type {
  Comprobante,
  ConData,
  ConMensaje,
  ConfiguracionMercadoPago,
  EstadoPago,
  MetodoPago,
  Pago,
  PagoConComprobante,
  Paginado,
} from '@/types/api';
import { descargar, get, patch, post } from './http';

export interface FiltrosComprobantes {
  fecha_desde?: string;
  fecha_hasta?: string;
  numero?: string;
  viaje_id?: string;
  metodo_pago?: MetodoPago | '';
  page?: number;
  per_page?: number;
}

export const pagosService = {
  listar(filtros: { estado?: EstadoPago | ''; page?: number; per_page?: number }, signal?: AbortSignal) {
    return get<Paginado<Pago>>('/admin/pagos', { ...filtros }, { signal });
  },

  /** PATCH /admin/pagos/{id}/conciliar. No aplica a cobros de Mercado Pago (409). */
  conciliar(id: number, estado: 'confirmado' | 'rechazado', observacion?: string) {
    return patch<ConMensaje<PagoConComprobante>>(`/admin/pagos/${id}/conciliar`, {
      estado,
      observacion: observacion?.trim() || undefined,
    });
  },

  /** POST /admin/pagos/{id}/reintegrar (202). Solo operaciones de MP no aplicadas. */
  reintegrar(id: number, mpOperacionId: string) {
    return post<{ message: string }>(`/admin/pagos/${id}/reintegrar`, { mp_operacion_id: mpOperacionId });
  },

  async configuracionMercadoPago(signal?: AbortSignal): Promise<ConfiguracionMercadoPago> {
    const res = await get<ConData<ConfiguracionMercadoPago>>('/pagos/mercadopago/configuracion', undefined, { signal });
    return res.data;
  },
};

export const comprobantesService = {
  listar(filtros: FiltrosComprobantes, signal?: AbortSignal) {
    return get<Paginado<Comprobante>>('/admin/comprobantes', { ...filtros }, { signal });
  },
  descargar(id: number) {
    return descargar(`/admin/comprobantes/${id}/descargar`);
  },
};
