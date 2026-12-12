import { afterEach, describe, expect, it } from 'vitest';
import { conductoresService } from '@/services/conductores.service';
import { tarifasService } from '@/services/tarifas.service';
import { viajesService } from '@/services/viajes.service';
import { reportesService } from '@/services/reportes.service';
import { mockApi } from './apiMock';

let restaurar: () => void = () => undefined;
afterEach(() => restaurar());

describe('Contratos de los servicios con la API', () => {
  it('cotizar: POST /viajes/cotizar con coordenadas y bandera de reserva', async () => {
    const mock = mockApi(() => ({ status: 200, data: { data: { cotizacion_id: 'uuid', monto: '2355.40' } } }));
    restaurar = mock.restaurar;
    const c = await viajesService.cotizar({ lat: -34.92, lng: -57.95 }, { lat: -34.9, lng: -57.96 }, true);
    expect(c.monto).toBe('2355.40');
    expect(mock.pedidos[0]).toMatchObject({
      method: 'POST',
      url: '/viajes/cotizar',
      body: { origen_lat: -34.92, origen_lng: -57.95, destino_lat: -34.9, destino_lng: -57.96, reserva: true },
    });
  });

  it('registro telefónico con cliente nuevo: envía la cotización y nunca un monto', async () => {
    const mock = mockApi(() => ({ status: 201, data: { message: 'Viaje registrado exitosamente.', data: { id: 99 } } }));
    restaurar = mock.restaurar;
    await viajesService.registrarTelefonico({
      cliente: { dni: '30123456', nombre: 'Ana', apellido: 'Paz', telefono: '221 555 0000' },
      origen: { lat: -34.92, lng: -57.95 },
      destino: { lat: -34.9, lng: -57.96 },
      direccionOrigen: { calle: ' Calle 7 ', numero: '1000', localidad: 'La Plata' },
      direccionDestino: { calle: '', numero: null, localidad: 'La Plata' },
      metodo_pago: 'efectivo',
      cotizacion_id: 'c0ffee00-0000-4000-8000-000000000000',
    });
    const body = mock.pedidos[0].body as Record<string, unknown>;
    expect(mock.pedidos[0].url).toBe('/admin/viajes/registrar');
    expect(body).toMatchObject({
      cliente: { dni: '30123456', nombre: 'Ana', apellido: 'Paz', telefono: '221 555 0000' },
      origen_calle: 'Calle 7',
      destino_localidad: 'La Plata',
      metodo_pago: 'efectivo',
      cotizacion_id: 'c0ffee00-0000-4000-8000-000000000000',
    });
    expect(body).not.toHaveProperty('cliente_id');
    expect(body).not.toHaveProperty('monto_confirmado');
    expect(body.destino_calle).toBeUndefined();
  });

  it('registro telefónico con cliente registrado: usa cliente_id (excluyente con cliente)', async () => {
    const mock = mockApi(() => ({ status: 201, data: { message: 'ok', data: { id: 1 } } }));
    restaurar = mock.restaurar;
    await viajesService.registrarTelefonico({
      cliente_id: 25,
      origen: { lat: 1, lng: 1 },
      destino: { lat: 2, lng: 2 },
      direccionOrigen: {},
      direccionDestino: {},
      metodo_pago: 'qr',
      cotizacion_id: 'x',
      fecha_viaje: '2026-12-01 10:30:00',
    });
    const body = mock.pedidos[0].body as Record<string, unknown>;
    expect(body.cliente_id).toBe(25);
    expect(body).not.toHaveProperty('cliente');
    expect(body.fecha_viaje).toBe('2026-12-01 10:30:00');
  });

  it('listado de conductores: filtros como query string, sin parámetros vacíos', async () => {
    const mock = mockApi(() => ({ status: 200, data: { data: [], total: 0, current_page: 1, last_page: 1, per_page: 15, from: null, to: null } }));
    restaurar = mock.restaurar;
    await conductoresService.listar({ nombre: 'ana', dni: '', estado: 'activo', page: 2 });
    expect(mock.pedidos[0].url).toBe('/admin/conductores');
    expect(mock.pedidos[0].params).toEqual({ nombre: 'ana', estado: 'activo', page: 2 });
  });

  it('baja de conductor: PATCH /admin/conductores/{id}/estado con "eliminado"', async () => {
    const mock = mockApi(() => ({ status: 200, data: { message: 'Estado del conductor actualizado.', data: {} } }));
    restaurar = mock.restaurar;
    await conductoresService.cambiarEstado(26, 'eliminado');
    expect(mock.pedidos[0]).toMatchObject({ method: 'PATCH', url: '/admin/conductores/26/estado', body: { estado: 'eliminado' } });
  });

  it('activos(): recorre todas las páginas del listado', async () => {
    const mock = mockApi((p) => {
      const page = Number(p.params?.page);
      return { status: 200, data: { data: [{ persona_id: page }], last_page: 3, total: 3, current_page: page } };
    });
    restaurar = mock.restaurar;
    const r = await conductoresService.activos();
    expect(r.items.map((c) => c.persona_id)).toEqual([1, 2, 3]);
    expect(r.completo).toBe(true);
    expect(mock.pedidos).toHaveLength(3);
  });

  it('tarifa vigente: un 404 significa "sin tarifa" (null), no un error', async () => {
    restaurar = mockApi(() => ({ status: 404, data: { message: 'No hay tarifa vigente.' } })).restaurar;
    await expect(tarifasService.vigente()).resolves.toBeNull();
  });

  it('actualizar tarifa: PUT /admin/tarifas', async () => {
    const mock = mockApi(() => ({ status: 200, data: { message: 'Tarifa actualizada exitosamente.', data: {} } }));
    restaurar = mock.restaurar;
    await tarifasService.actualizar({ precio_base: '1600.00', precio_por_km: '360.00', zona: null });
    expect(mock.pedidos[0]).toMatchObject({ method: 'PUT', url: '/admin/tarifas', body: { precio_base: '1600.00', precio_por_km: '360.00' } });
  });

  it('reportes: filtros de estadísticas', async () => {
    const mock = mockApi(() => ({ status: 200, data: { data: { total_viajes: 0 } } }));
    restaurar = mock.restaurar;
    await reportesService.estadisticas({ fecha_desde: '2026-11-01', fecha_hasta: '2026-11-27', conductor_dni: ' 30.123.456 ', estado: '' });
    expect(mock.pedidos[0].url).toBe('/admin/reportes/estadisticas');
    expect(mock.pedidos[0].params).toEqual({ fecha_desde: '2026-11-01', fecha_hasta: '2026-11-27', conductor_dni: '30.123.456' });
  });
});
