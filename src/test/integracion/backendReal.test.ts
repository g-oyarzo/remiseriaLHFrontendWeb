// @vitest-environment node
/**
 * Verificación contra el backend real (no corre por defecto).
 *
 *   RLH_E2E_API_URL=http://localhost/api/v1 \
 *   RLH_E2E_TOKEN=<token Bearer de un administrador> \
 *   RLH_E2E_REVERB_KEY=<REVERB_APP_KEY> RLH_E2E_REVERB_HOST=localhost RLH_E2E_REVERB_PORT=8080 \
 *   RLH_E2E_ESCRITURA=1 \
 *   npx vitest run src/test/integracion
 *
 * Con RLH_E2E_ESCRITURA=1 registra un viaje telefónico de prueba y lo
 * cancela (queda en estado "cancelado" en la base). Usar solo contra una
 * base de desarrollo.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import api from '@/services/api';
import { authService } from '@/services/auth.service';
import { conductoresService } from '@/services/conductores.service';
import { ApiError } from '@/services/errors';
import { clientesService, marcasService, vehiculosService } from '@/services/flota.service';
import { comprobantesService, pagosService } from '@/services/pagos.service';
import { ReverbClient } from '@/services/realtime/reverbClient';
import { reportesService } from '@/services/reportes.service';
import { tarifasService, zonasService } from '@/services/tarifas.service';
import { viajesService } from '@/services/viajes.service';
import { hoy, sumarDias } from '@/utils/format';

// Variables de entorno de Node (el tsconfig de la app no incluye los tipos de Node).
declare const process: { env: Record<string, string | undefined> };

/** Espera que la promesa falle y devuelve el ApiError. */
async function capturar(promesa: Promise<unknown>): Promise<ApiError> {
  try {
    await promesa;
  } catch (e) {
    return e as ApiError;
  }
  throw new Error('Se esperaba un error de la API');
}

const TOKEN = process.env.RLH_E2E_TOKEN;
const ESCRITURA = process.env.RLH_E2E_ESCRITURA === '1';
const habilitado = Boolean(TOKEN && process.env.RLH_E2E_API_URL);

describe.skipIf(!habilitado)('Integración con el backend real', () => {
  beforeAll(() => {
    api.defaults.baseURL = process.env.RLH_E2E_API_URL;
    api.defaults.headers.common.Authorization = `Bearer ${TOKEN}`;
  });
  afterAll(() => {
    delete api.defaults.headers.common.Authorization;
  });

  it('GET /auth/me devuelve una cuenta administradora', async () => {
    const me = await authService.me();
    expect(me.rol).toBe('administrador');
    expect(me.persona.nombre).toBeTruthy();
  });

  it('POST /auth/login rechaza credenciales inválidas con 401', async () => {
    const error = await capturar(authService.login('no-existe@example.com', 'incorrecta'));
    expect(error).toBeInstanceOf(ApiError);
    expect([401, 429]).toContain(error.status);
  });

  it('listados paginados de administración', async () => {
    const [conductores, clientes, vehiculos, viajes, pagos, comprobantes, historial] = await Promise.all([
      conductoresService.listar({ per_page: 5 }),
      clientesService.listar({ per_page: 5 }),
      vehiculosService.listar({ per_page: 5 }),
      viajesService.listar({ per_page: 5 }),
      pagosService.listar({ per_page: 5 }),
      comprobantesService.listar({ per_page: 5 }),
      tarifasService.historial({ per_page: 5 }),
    ]);
    for (const p of [conductores, clientes, vehiculos, viajes, pagos, comprobantes, historial]) {
      expect(typeof p.total).toBe('number');
      expect(Array.isArray(p.data)).toBe(true);
      expect(p.current_page).toBe(1);
    }
    if (conductores.data[0]) {
      expect(conductores.data[0].persona).toHaveProperty('dni');
      expect(conductores.data[0]).toHaveProperty('en_servicio');
    }
    if (viajes.data[0]) expect(viajes.data[0].estado).toMatch(/reservado|solicitado|aceptado|en_curso|finalizado|cancelado/);
  });

  it('filtros de conductores (nombre, dni, estado)', async () => {
    const activos = await conductoresService.listar({ estado: 'activo', per_page: 100 });
    expect(activos.data.every((c) => c.estado === 'activo')).toBe(true);
    const primero = activos.data[0];
    if (primero) {
      const porDni = await conductoresService.listar({ dni: primero.persona.dni });
      expect(porDni.data.some((c) => c.persona_id === primero.persona_id)).toBe(true);
    }
  });

  it('detalles de conductor, cliente, vehículo y viaje', async () => {
    const [c] = (await conductoresService.listar({ per_page: 1 })).data;
    const [cl] = (await clientesService.listar({ per_page: 1 })).data;
    const [v] = (await vehiculosService.listar({ per_page: 1 })).data;
    const [vi] = (await viajesService.listar({ per_page: 1 })).data;
    if (c) expect((await conductoresService.obtener(c.persona_id)).viajes).toBeInstanceOf(Array);
    if (cl) expect((await clientesService.obtener(cl.persona_id)).persona.id).toBe(cl.persona_id);
    if (v) expect((await vehiculosService.obtener(v.id)).conductores).toBeInstanceOf(Array);
    if (vi) expect((await viajesService.obtener(vi.id)).id).toBe(vi.id);
    await expect(viajesService.obtener(999_999_999)).rejects.toMatchObject({ status: 404 });
  });

  it('tarifa vigente, zonas, marcas y configuración de Mercado Pago', async () => {
    const tarifa = await tarifasService.vigente();
    if (tarifa) expect(Number(tarifa.precio_base)).toBeGreaterThan(0);
    expect(Array.isArray(await zonasService.listar())).toBe(true);
    expect((await marcasService.listar()).length).toBeGreaterThan(0);
    expect(typeof (await pagosService.configuracionMercadoPago()).habilitado).toBe('boolean');
  });

  it('reportes: estadísticas y exportación PDF / XLSX', async () => {
    const filtros = { fecha_desde: sumarDias(hoy(), -29), fecha_hasta: hoy() };
    const est = await reportesService.estadisticas(filtros);
    expect(est.filtros.fecha_desde).toBe(filtros.fecha_desde);
    expect(typeof est.total_viajes).toBe('number');
    const pdf = await reportesService.exportar(filtros, 'pdf');
    expect(pdf.tipo).toContain('application/pdf');
    // En Node, Axios entrega un Buffer en lugar de un Blob (en el navegador es Blob).
    const binario = pdf.blob as unknown as { size?: number; length?: number };
    expect(binario.size ?? binario.length ?? 0).toBeGreaterThan(100);
    const xlsx = await reportesService.exportar(filtros, 'excel');
    expect(xlsx.tipo).toContain('spreadsheetml');
    // Rango inválido: 422 con mensaje en español.
    const error = await capturar(reportesService.estadisticas({ fecha_desde: '2026-11-10', fecha_hasta: '2026-11-01' }));
    expect(error.status).toBe(422);
    expect(error.campo('fecha_hasta')).toMatch(/fecha/i);
  });

  it('descarga de un comprobante emitido', async () => {
    const [c] = (await comprobantesService.listar({ per_page: 1 })).data;
    if (!c) return;
    const archivo = await comprobantesService.descargar(c.id);
    expect(archivo.tipo).toContain('application/pdf');
  });

  it.skipIf(!process.env.RLH_E2E_REVERB_KEY)('Reverb: autoriza y suscribe el canal privado admin.despacho', async () => {
    const cliente = new ReverbClient({
      key: process.env.RLH_E2E_REVERB_KEY ?? '',
      host: process.env.RLH_E2E_REVERB_HOST ?? 'localhost',
      port: Number(process.env.RLH_E2E_REVERB_PORT ?? 8080),
      scheme: 'http',
      autorizar: async (socketId, canal) => (await api.post<{ auth: string }>('/broadcasting/auth', { socket_id: socketId, channel_name: canal })).data.auth,
    });
    const conectado = new Promise<void>((resolve) => cliente.alCambiarEstado((e) => e === 'conectado' && resolve()));
    cliente.escuchar('admin.despacho', 'busqueda.agotada', () => undefined);
    cliente.conectar();
    await conectado;
    // La autorización se pide al backend; si la firma no fuera válida, Reverb respondería subscription_error.
    const firma = await api.post<{ auth: string }>('/broadcasting/auth', { socket_id: '1234.5678', channel_name: 'private-admin.despacho' });
    expect(firma.data.auth).toMatch(/^[^:]+:[0-9a-f]{64}$/);
    cliente.reiniciar();
  });

  it.skipIf(!ESCRITURA)('flujo telefónico completo: cotiza, registra, recibe el evento en tiempo real y cancela', async () => {
    const origen = { lat: -34.9214, lng: -57.9545 };
    const destino = { lat: -34.9057, lng: -57.9542 };
    const cotizacion = await viajesService.cotizar(origen, destino, false);
    expect(Number(cotizacion.monto)).toBeGreaterThan(0);

    const registrado = await viajesService.registrarTelefonico({
      cliente: { dni: '30111222', nombre: 'Prueba', apellido: 'Panel Web', telefono: '2215550101' },
      origen,
      destino,
      direccionOrigen: { calle: 'Plaza Moreno', localidad: 'La Plata' },
      direccionDestino: { calle: 'Calle 42', numero: '401', localidad: 'La Plata' },
      metodo_pago: 'efectivo',
      cotizacion_id: cotizacion.cotizacion_id,
    });
    const id = registrado.data.id;
    expect(registrado.data.canal).toBe('telefono');
    // Precio cerrado: el viaje cuesta exactamente lo cotizado.
    expect(registrado.data.costo).toBe(cotizacion.monto);

    // Una cotización ya usada no se puede reutilizar.
    const reuso = await capturar(
      viajesService.registrarTelefonico({
        cliente: { dni: '30111222', nombre: 'Prueba', apellido: 'Panel Web', telefono: '2215550101' },
        origen,
        destino,
        direccionOrigen: {},
        direccionDestino: {},
        metodo_pago: 'efectivo',
        cotizacion_id: cotizacion.cotizacion_id,
      }),
    );
    expect([409, 422]).toContain(reuso.status);

    let eventoEstado: unknown = null;
    let cliente: ReverbClient | null = null;
    if (process.env.RLH_E2E_REVERB_KEY) {
      cliente = new ReverbClient({
        key: process.env.RLH_E2E_REVERB_KEY,
        host: process.env.RLH_E2E_REVERB_HOST ?? 'localhost',
        port: Number(process.env.RLH_E2E_REVERB_PORT ?? 8080),
        scheme: 'http',
        autorizar: async (socketId, canal) => (await api.post<{ auth: string }>('/broadcasting/auth', { socket_id: socketId, channel_name: canal })).data.auth,
      });
      cliente.escuchar(`viaje.${id}`, 'viaje.estado', (d) => {
        eventoEstado = d;
      });
      const conectado = new Promise<void>((resolve) => cliente!.alCambiarEstado((e) => e === 'conectado' && resolve()));
      cliente.conectar();
      await conectado;
      await new Promise((r) => setTimeout(r, 1_500)); // suscripción confirmada
    }

    const cancelado = await viajesService.cancelar(id);
    expect(cancelado.data.estado).toBe('cancelado');
    await expect(viajesService.cancelar(id)).rejects.toMatchObject({ status: 409 });

    if (cliente) {
      const limite = Date.now() + 15_000;
      while (!eventoEstado && Date.now() < limite) await new Promise((r) => setTimeout(r, 250));
      cliente.reiniciar();
      expect(eventoEstado).toMatchObject({ viaje_id: id, estado: 'cancelado' });
    }
  }, 40_000);
});
