import axios, { type AxiosError } from 'axios';

/**
 * Error normalizado de la API. Las pantallas muestran `message` (en español,
 * sin detalles internos) y, en formularios, `fieldErrors` (422 de Laravel:
 * {"message": "...", "errors": {"campo": ["..."]}}).
 */
export class ApiError extends Error {
  readonly status: number | null;
  readonly fieldErrors: Record<string, string[]>;
  readonly data: Record<string, unknown> | null;
  readonly retryAfterSeconds: number | null;

  constructor(opciones: {
    message: string;
    status: number | null;
    fieldErrors?: Record<string, string[]>;
    data?: Record<string, unknown> | null;
    retryAfterSeconds?: number | null;
  }) {
    super(opciones.message);
    this.name = 'ApiError';
    this.status = opciones.status;
    this.fieldErrors = opciones.fieldErrors ?? {};
    this.data = opciones.data ?? null;
    this.retryAfterSeconds = opciones.retryAfterSeconds ?? null;
  }

  /** Primer mensaje de un campo (las claves usan notación con puntos: "vehiculo.patente"). */
  campo(nombre: string): string | undefined {
    return this.fieldErrors[nombre]?.[0];
  }

  get esDeConexion(): boolean {
    return this.status === null;
  }
}

const MENSAJES_POR_ESTADO: Record<number, string> = {
  400: 'La solicitud no es válida.',
  401: 'Tu sesión venció o no es válida. Volvé a iniciar sesión.',
  403: 'No tenés permisos para realizar esta acción.',
  404: 'El recurso solicitado no existe o fue eliminado.',
  405: 'La operación no está disponible.',
  409: 'La operación no se pudo completar por el estado actual del recurso.',
  413: 'La solicitud es demasiado grande.',
  419: 'Tu sesión venció. Volvé a iniciar sesión.',
  422: 'Revisá los datos ingresados.',
  429: 'Se realizaron demasiadas solicitudes. Esperá unos instantes y volvé a intentar.',
  500: 'Ocurrió un error inesperado en el servidor. Intentá nuevamente más tarde.',
  502: 'El servidor no está disponible en este momento. Intentá nuevamente más tarde.',
  503: 'El servicio no está disponible en este momento. Intentá nuevamente en unos minutos.',
  504: 'El servidor tardó demasiado en responder. Intentá nuevamente.',
};

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function erroresDeCampo(valor: unknown): Record<string, string[]> {
  if (!esObjeto(valor)) return {};
  const resultado: Record<string, string[]> = {};
  for (const [campo, mensajes] of Object.entries(valor)) {
    if (Array.isArray(mensajes)) resultado[campo] = mensajes.filter((m): m is string => typeof m === 'string');
    else if (typeof mensajes === 'string') resultado[campo] = [mensajes];
  }
  return resultado;
}

/**
 * Mensaje que se muestra al administrador. Los mensajes del backend están en
 * español y pensados para el usuario, salvo en los 5xx (por ejemplo,
 * "Server Error"), que se reemplazan por uno genérico.
 */
function mensajeVisible(status: number | null, mensajeServidor: string | null): string {
  if (status === null) {
    return 'No se pudo conectar con el servidor. Verificá tu conexión e intentá nuevamente.';
  }
  if (status >= 500 && status !== 503) {
    return MENSAJES_POR_ESTADO[status] ?? MENSAJES_POR_ESTADO[500];
  }
  if (mensajeServidor && mensajeServidor.trim() && !/^(server error|unauthenticated\.?)$/i.test(mensajeServidor.trim())) {
    return mensajeServidor;
  }
  return MENSAJES_POR_ESTADO[status] ?? 'No se pudo completar la operación.';
}

function desdeCuerpo(status: number | null, cuerpo: unknown, retryAfter: unknown): ApiError {
  const datos = esObjeto(cuerpo) ? cuerpo : null;
  const mensajeServidor = datos && typeof datos.message === 'string' ? datos.message : null;
  const segundos = Number(retryAfter);
  return new ApiError({
    message: mensajeVisible(status, mensajeServidor),
    status,
    fieldErrors: erroresDeCampo(datos?.errors),
    data: datos,
    retryAfterSeconds: Number.isFinite(segundos) && segundos > 0 ? segundos : null,
  });
}

/** Normaliza cualquier error (Axios, red, código) a ApiError. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError;
    if (axiosError.code === 'ECONNABORTED' || axiosError.code === 'ETIMEDOUT') {
      return new ApiError({ message: 'El servidor tardó demasiado en responder. Intentá nuevamente.', status: null });
    }
    const respuesta = axiosError.response;
    if (!respuesta) return desdeCuerpo(null, null, null);
    return desdeCuerpo(respuesta.status, respuesta.data, respuesta.headers?.['retry-after']);
  }
  return new ApiError({ message: 'Ocurrió un error inesperado.', status: null });
}

/**
 * Igual que toApiError, pero para pedidos con responseType "blob" (descargas):
 * si el servidor respondió JSON con un error, lo lee del Blob.
 */
export async function toApiErrorFromBlob(error: unknown): Promise<ApiError> {
  if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
    const blob = error.response.data;
    try {
      const cuerpo: unknown = JSON.parse(await blob.text());
      return desdeCuerpo(error.response.status, cuerpo, error.response.headers?.['retry-after']);
    } catch {
      return desdeCuerpo(error.response.status, null, null);
    }
  }
  return toApiError(error);
}

export function esCancelacion(error: unknown): boolean {
  return axios.isCancel(error) || (error instanceof DOMException && error.name === 'AbortError');
}
