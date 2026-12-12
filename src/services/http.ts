import type { AxiosRequestConfig } from 'axios';
import api from './api';
import { toApiError, toApiErrorFromBlob } from './errors';

/**
 * Envoltorios finos sobre Axios que siempre rechazan con ApiError. Los
 * servicios de dominio los usan para no repetir el manejo de errores.
 */

type Params = Record<string, string | number | boolean | null | undefined>;

/** Quita parámetros vacíos para no enviar filtros "" que Laravel validaría. */
export function limpiarParams(params: Params | undefined): Record<string, string | number | boolean> | undefined {
  if (!params) return undefined;
  const resultado: Record<string, string | number | boolean> = {};
  for (const [clave, valor] of Object.entries(params)) {
    if (valor === undefined || valor === null || valor === '') continue;
    resultado[clave] = valor;
  }
  return resultado;
}

export async function get<T>(url: string, params?: Params, config?: AxiosRequestConfig): Promise<T> {
  try {
    const res = await api.get<T>(url, { ...config, params: limpiarParams(params) });
    return res.data;
  } catch (error) {
    throw toApiError(error);
  }
}

export async function post<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> {
  try {
    const res = await api.post<T>(url, body, config);
    return res.data;
  } catch (error) {
    throw toApiError(error);
  }
}

export async function put<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> {
  try {
    const res = await api.put<T>(url, body, config);
    return res.data;
  } catch (error) {
    throw toApiError(error);
  }
}

export async function patch<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> {
  try {
    const res = await api.patch<T>(url, body, config);
    return res.data;
  } catch (error) {
    throw toApiError(error);
  }
}

export async function del<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  try {
    const res = await api.delete<T>(url, config);
    return res.data;
  } catch (error) {
    throw toApiError(error);
  }
}

export interface ArchivoDescargado {
  blob: Blob;
  nombre: string | null;
  tipo: string;
}

/** Descarga binaria (PDF, XLSX). Si el servidor responde un error JSON, lo convierte en ApiError. */
export async function descargar(url: string, params?: Params): Promise<ArchivoDescargado> {
  try {
    const res = await api.get<Blob>(url, {
      params: limpiarParams(params),
      responseType: 'blob',
      timeout: 120_000,
      headers: { Accept: 'application/pdf, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json' },
    });
    const disposicion = String(res.headers['content-disposition'] ?? '');
    const coincidencia = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposicion);
    return {
      blob: res.data,
      nombre: coincidencia ? decodeURIComponent(coincidencia[1]) : null,
      tipo: String(res.headers['content-type'] ?? res.data.type ?? 'application/octet-stream'),
    };
  } catch (error) {
    throw await toApiErrorFromBlob(error);
  }
}

/**
 * Recorre un listado paginado completo (con un tope de páginas para no
 * saturar la API, que tiene un límite de 120 pedidos por minuto).
 */
export async function todasLasPaginas<T>(
  pagina: (numero: number) => Promise<{ data: T[]; last_page: number }>,
  maxPaginas = 10,
): Promise<{ items: T[]; completo: boolean }> {
  const items: T[] = [];
  let numero = 1;
  let ultima: number;
  do {
    const res = await pagina(numero);
    items.push(...res.data);
    ultima = res.last_page;
    numero += 1;
  } while (numero <= ultima && numero <= maxPaginas);
  return { items, completo: ultima < numero };
}
