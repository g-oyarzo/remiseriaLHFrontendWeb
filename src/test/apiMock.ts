import { AxiosError, AxiosHeaders, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import api from '@/services/api';

export interface PedidoRegistrado {
  method: string;
  url: string;
  params: Record<string, unknown> | undefined;
  body: unknown;
  headers: Record<string, unknown>;
}

export interface Respuesta {
  status: number;
  data?: unknown;
  headers?: Record<string, string>;
}

type Manejador = (pedido: PedidoRegistrado) => Respuesta | Promise<Respuesta>;

/**
 * Reemplaza el adaptador HTTP de la instancia de Axios del panel: los
 * interceptores reales (token, 401) se ejecutan igual que en producción.
 */
export function mockApi(manejador: Manejador) {
  const pedidos: PedidoRegistrado[] = [];
  const original = api.defaults.adapter;

  api.defaults.adapter = async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    const pedido: PedidoRegistrado = {
      method: (config.method ?? 'get').toUpperCase(),
      url: config.url ?? '',
      params: config.params as Record<string, unknown> | undefined,
      body: typeof config.data === 'string' ? JSON.parse(config.data) : config.data,
      headers: AxiosHeaders.from(config.headers).toJSON(),
    };
    pedidos.push(pedido);
    const r = await manejador(pedido);
    const response: AxiosResponse = {
      data: r.data ?? {},
      status: r.status,
      statusText: String(r.status),
      headers: r.headers ?? {},
      config,
    };
    if (r.status >= 400) {
      throw new AxiosError(`Request failed with status code ${r.status}`, AxiosError.ERR_BAD_RESPONSE, config, null, response);
    }
    return response;
  };

  return {
    pedidos,
    restaurar: () => {
      api.defaults.adapter = original;
    },
  };
}

export const CUENTA_ADMIN = {
  id: 1,
  email: 'admin@remiserialh.com',
  rol: 'administrador' as const,
  persona: { id: 1, dni: '30123456', nombre: 'Ana', apellido: 'Pérez', telefono: null },
};

export const CUENTA_CLIENTE = {
  id: 5,
  email: 'cliente@example.com',
  rol: 'cliente' as const,
  persona: { id: 5, dni: '40123456', nombre: 'Juan', apellido: 'Gómez', telefono: null },
};
