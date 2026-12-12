import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/feedback/ToastProvider';
import NuevoViajePage from '@/features/viajes/pages/NuevoViajePage';
import { mockApi, type PedidoRegistrado, type Respuesta } from './apiMock';

// Leaflet no funciona en jsdom: se reemplaza el mapa por un botón que simula un clic.
vi.mock('@/components/map/MapView', () => {
  let n = 0;
  return {
    MapView: ({ onMapClick }: { onMapClick?: (p: { lat: number; lng: number }) => void }) => (
      <button type="button" onClick={() => onMapClick?.({ lat: -34.92 + n++ * 0.01, lng: -57.95 })}>
        Simular clic en el mapa
      </button>
    ),
  };
});

const COTIZACION = {
  cotizacion_id: 'c0ffee00-0000-4000-8000-000000000000',
  monto: '2355.40',
  monto_base: '2355.40',
  recargo: { porcentaje: '0.00', motivos: [] },
  distancia_km: 2.444,
  duracion_minutos: null,
  metodo: 'estimacion_lineal',
  tarifa: { id: 1, precio_base: '1500.00', precio_por_km: '350.00' },
  zona_tarifaria_id: null,
  proveedor_mapas: null,
};

function renderPagina(manejador: (p: PedidoRegistrado) => Respuesta) {
  const mock = mockApi(manejador);
  const router = createMemoryRouter(
    [
      { path: '/viajes/nuevo', element: <NuevoViajePage /> },
      { path: '/viajes/:id', element: <p>Detalle del viaje</p> },
    ],
    { initialEntries: ['/viajes/nuevo'] },
  );
  render(
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>,
  );
  return { mock, router };
}

function respuestaBase(p: PedidoRegistrado): Respuesta | null {
  if (p.url === '/conductores/cercanos') return { status: 200, data: { data: [] } };
  if (p.url === '/viajes/cotizar') {
    return { status: 200, data: { data: { ...COTIZACION, vigente_hasta: new Date(Date.now() + 5 * 60_000).toISOString() } } };
  }
  return null;
}

async function completarYCotizar() {
  const u = userEvent.setup();
  await u.type(screen.getByLabelText(/^DNI/), '30123456');
  await u.type(screen.getByLabelText(/^Teléfono/), '221 555 0000');
  await u.type(screen.getByLabelText(/^Nombre/), 'Ana');
  await u.type(screen.getByLabelText(/^Apellido/), 'Paz');
  const [calleOrigen] = screen.getAllByLabelText('Calle');
  await u.type(calleOrigen, 'Calle 7');
  const mapa = screen.getByRole('button', { name: 'Simular clic en el mapa' });
  await u.click(mapa); // origen
  await u.click(mapa); // destino
  await u.click(screen.getByRole('button', { name: /calcular tarifa/i }));
  await screen.findByText('Tarifa estimada');
  return u;
}

let restaurar: () => void = () => undefined;
afterEach(() => restaurar());

describe('Registro manual de viajes', () => {
  it('no permite confirmar sin una cotización vigente del backend', async () => {
    const { mock } = renderPagina((p) => respuestaBase(p) ?? { status: 404 });
    restaurar = mock.restaurar;
    expect(screen.getByRole('button', { name: /confirmar y despachar/i })).toBeDisabled();
    expect(mock.pedidos.some((p) => p.url === '/admin/viajes/registrar')).toBe(false);
  });

  it('cotiza con el backend, registra el viaje con la cotización y abre su detalle', async () => {
    const { mock, router } = renderPagina((p) => {
      if (p.url === '/admin/viajes/registrar') return { status: 201, data: { message: 'Viaje registrado exitosamente.', data: { id: 99 } } };
      return respuestaBase(p) ?? { status: 404 };
    });
    restaurar = mock.restaurar;
    const u = await completarYCotizar();

    // Importe devuelto por el backend, con formato ARS.
    expect(screen.getAllByText(/2\.355,40/).length).toBeGreaterThan(0);
    const cotizar = mock.pedidos.find((p) => p.url === '/viajes/cotizar');
    const cuerpo = cotizar?.body as Record<string, number | boolean>;
    expect(cuerpo).toMatchObject({ origen_lng: -57.95, destino_lng: -57.95, reserva: false });
    // Primer clic = origen, segundo clic = destino.
    expect(Number(cuerpo.destino_lat) - Number(cuerpo.origen_lat)).toBeCloseTo(0.01);

    await u.click(screen.getByRole('button', { name: /confirmar y despachar/i }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/viajes/99'));

    const registro = mock.pedidos.find((p) => p.url === '/admin/viajes/registrar');
    expect(registro?.body).toMatchObject({
      cliente: { dni: '30123456', nombre: 'Ana', apellido: 'Paz', telefono: '221 555 0000' },
      cotizacion_id: COTIZACION.cotizacion_id,
      metodo_pago: 'efectivo',
      origen_calle: 'Calle 7',
    });
    // El navegador nunca envía el precio: lo fija la cotización del backend.
    expect(registro?.body).not.toHaveProperty('monto_confirmado');
    expect(registro?.body).not.toHaveProperty('costo');
  });

  it('si la cotización venció o ya se usó (409), pide volver a cotizar', async () => {
    const { mock } = renderPagina((p) => {
      if (p.url === '/admin/viajes/registrar') return { status: 409, data: { message: 'La cotización venció.', errors: { cotizacion_id: ['La cotización venció.'] } } };
      return respuestaBase(p) ?? { status: 404 };
    });
    restaurar = mock.restaurar;
    const u = await completarYCotizar();
    await u.click(screen.getByRole('button', { name: /confirmar y despachar/i }));
    expect(await screen.findByText('La cotización ya no es válida')).toBeInTheDocument();
  });

  it('muestra los errores de validación del backend junto al campo (422)', async () => {
    const { mock } = renderPagina((p) => {
      if (p.url === '/admin/viajes/registrar') {
        return { status: 422, data: { message: 'Datos inválidos.', errors: { 'cliente.dni': ['El DNI ya está registrado a nombre de otra persona. Verifique los datos.'] } } };
      }
      return respuestaBase(p) ?? { status: 404 };
    });
    restaurar = mock.restaurar;
    const u = await completarYCotizar();
    await u.click(screen.getByRole('button', { name: /confirmar y despachar/i }));
    expect(await screen.findByText(/registrado a nombre de otra persona/)).toBeInTheDocument();
  });

  it('valida los datos del cliente antes de enviar', async () => {
    const { mock } = renderPagina((p) => respuestaBase(p) ?? { status: 404 });
    restaurar = mock.restaurar;
    const u = userEvent.setup();
    const mapa = screen.getByRole('button', { name: 'Simular clic en el mapa' });
    await u.click(mapa);
    await u.click(mapa);
    await u.click(screen.getByRole('button', { name: /calcular tarifa/i }));
    await screen.findByText('Tarifa estimada');
    await u.type(screen.getByLabelText(/^DNI/), '12');
    await u.click(screen.getByRole('button', { name: /confirmar y despachar/i }));
    expect(await screen.findByText(/Ingresá un DNI válido/)).toBeInTheDocument();
    expect(mock.pedidos.some((p) => p.url === '/admin/viajes/registrar')).toBe(false);
  });
});
