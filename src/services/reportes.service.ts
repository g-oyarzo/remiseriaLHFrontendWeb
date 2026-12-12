import type { ConData, Estadisticas, FiltrosReporte } from '@/types/api';
import { descargar, get } from './http';

function params(filtros: FiltrosReporte) {
  return {
    fecha_desde: filtros.fecha_desde,
    fecha_hasta: filtros.fecha_hasta,
    conductor_dni: filtros.conductor_dni?.trim(),
    estado: filtros.estado,
  };
}

export const reportesService = {
  /** GET /admin/reportes/estadisticas (CU 15). Sin fechas: últimos 30 días. Rango máximo: 366 días. */
  async estadisticas(filtros: FiltrosReporte, signal?: AbortSignal): Promise<Estadisticas> {
    const res = await get<ConData<Estadisticas>>('/admin/reportes/estadisticas', params(filtros), { signal });
    return res.data;
  },

  /** GET /admin/reportes/exportar (CU 16): PDF o XLSX generado por el backend. */
  exportar(filtros: FiltrosReporte, formato: 'pdf' | 'excel') {
    return descargar('/admin/reportes/exportar', { ...params(filtros), formato });
  },
};
