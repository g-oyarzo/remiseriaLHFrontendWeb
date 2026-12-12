import { afterEach, describe, expect, it } from 'vitest';
import { ApiError, toApiErrorFromBlob } from '@/services/errors';
import { descargar, get } from '@/services/http';
import { reportesService } from '@/services/reportes.service';
import { mockApi } from './apiMock';

let restaurar: () => void = () => undefined;
afterEach(() => restaurar());

async function fallo(status: number, data?: unknown, headers?: Record<string, string>): Promise<ApiError> {
  restaurar = mockApi(() => ({ status, data, headers })).restaurar;
  try {
    await get('/algo');
  } catch (e) {
    return e as ApiError;
  }
  throw new Error('Se esperaba un error');
}

describe('Manejo centralizado de errores HTTP', () => {
  it('422: conserva el mensaje y los errores por campo de Laravel', async () => {
    const e = await fallo(422, { message: 'El dni ya está en uso.', errors: { dni: ['El dni ya está en uso.'], 'vehiculo.patente': ['Patente repetida.'] } });
    expect(e).toBeInstanceOf(ApiError);
    expect(e.status).toBe(422);
    expect(e.campo('dni')).toBe('El dni ya está en uso.');
    expect(e.campo('vehiculo.patente')).toBe('Patente repetida.');
  });

  it('409: muestra el mensaje de negocio del backend', async () => {
    const e = await fallo(409, { message: 'La cotización venció. Volvé a cotizar.' });
    expect(e.message).toBe('La cotización venció. Volvé a cotizar.');
  });

  it('403 y 404: mensajes comprensibles cuando el backend no envía uno', async () => {
    expect((await fallo(403, {})).message).toMatch(/permisos/);
    expect((await fallo(404, {})).message).toMatch(/no existe/);
  });

  it('500: nunca muestra detalles internos del servidor', async () => {
    const e = await fallo(500, { message: 'SQLSTATE[42S02]: Base table not found', trace: [] });
    expect(e.message).toBe('Ocurrió un error inesperado en el servidor. Intentá nuevamente más tarde.');
    expect(e.message).not.toMatch(/SQLSTATE/);
  });

  it('429: expone Retry-After', async () => {
    const e = await fallo(429, { message: 'Too Many Attempts.' }, { 'retry-after': '30' });
    expect(e.retryAfterSeconds).toBe(30);
  });

  it('sin respuesta: error de conexión', async () => {
    restaurar = mockApi(() => {
      throw new Error('Network Error');
    }).restaurar;
    await expect(get('/algo')).rejects.toMatchObject({ status: null });
  });

  it('descargas: lee el error JSON que llega como Blob (422 de exportación)', async () => {
    restaurar = mockApi(() => ({
      status: 422,
      data: new Blob([JSON.stringify({ message: 'El reporte tiene 9000 viajes y el máximo exportable es 5000.', errors: { fecha_desde: ['Demasiados registros para exportar.'] } })], {
        type: 'application/json',
      }),
    })).restaurar;
    let error = new ApiError({ message: 'sin error', status: 0 });
    try {
      await reportesService.exportar({ fecha_desde: '2026-01-01', fecha_hasta: '2026-11-01' }, 'excel');
    } catch (e) {
      error = e as ApiError;
    }
    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).toMatch(/máximo exportable/);
    expect(error.campo('fecha_desde')).toBe('Demasiados registros para exportar.');
  });

  it('descargas: devuelve el binario y el tipo de contenido', async () => {
    const mock = mockApi(() => ({
      status: 200,
      data: new Blob(['%PDF-1.4'], { type: 'application/pdf' }),
      headers: { 'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="reporte.pdf"' },
    }));
    restaurar = mock.restaurar;
    const archivo = await descargar('/admin/reportes/exportar', { formato: 'pdf', estado: '' });
    expect(archivo.tipo).toBe('application/pdf');
    expect(archivo.nombre).toBe('reporte.pdf');
    // Los filtros vacíos no se envían.
    expect(mock.pedidos[0].params).toEqual({ formato: 'pdf' });
  });

  it('toApiErrorFromBlob tolera cuerpos que no son JSON', async () => {
    const e = await toApiErrorFromBlob(new Error('x'));
    expect(e).toBeInstanceOf(ApiError);
  });
});
