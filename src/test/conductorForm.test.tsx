import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { ToastProvider } from '@/components/feedback/ToastProvider';
import ConductorFormPage from '@/features/conductores/pages/ConductorFormPage';
import { mockApi, type PedidoRegistrado, type Respuesta } from './apiMock';

const MARCAS = { data: [{ id: 1, nombre: 'Chevrolet' }] };

const CONDUCTOR = {
  persona_id: 26,
  cuil: '20309998885',
  fecha_nacimiento: '1990-05-10T03:00:00.000000Z',
  domicilio_localidad: 'La Plata',
  domicilio_calle: 'Calle 7',
  domicilio_numero: '1000',
  foto: null,
  calificacion: '5.00',
  estado: 'activo',
  en_servicio: true,
  ubicacion_actual: null,
  ubicacion_actualizada_en: null,
  vehiculo_id: 11,
  created_at: '2026-11-16T04:06:00.000000Z',
  updated_at: '2026-11-16T04:06:00.000000Z',
  persona: { id: 26, dni: '30999888', nombre: 'Carlos', apellido: 'Ruiz', telefono: '2215550000', cuenta: { id: 26, persona_id: 26, email: 'carlos@lh.com', rol: 'conductor' } },
  vehiculo: { id: 11, marca_id: 1, modelo: 'Onix', patente: 'AB123CD', color: 'Gris', anio: 2020, estado: 'operando', marca: { id: 1, nombre: 'Chevrolet' } },
  viajes: [],
};

function renderForm(ruta: string, manejador: (p: PedidoRegistrado) => Respuesta) {
  const mock = mockApi(manejador);
  const router = createMemoryRouter(
    [
      { path: '/conductores/nuevo', element: <ConductorFormPage /> },
      { path: '/conductores/:id/editar', element: <ConductorFormPage /> },
      { path: '/conductores/:id', element: <p>Ficha del conductor</p> },
    ],
    { initialEntries: [ruta] },
  );
  render(
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>,
  );
  return { mock, router };
}

let restaurar: () => void = () => undefined;
afterEach(() => restaurar());

async function completarAlta() {
  const u = userEvent.setup();
  await u.type(screen.getByLabelText(/^Nombre/), 'Laura');
  await u.type(screen.getByLabelText(/^Apellido/), 'Gómez');
  await u.type(screen.getByLabelText(/^DNI/), '28901234');
  await u.type(screen.getByLabelText(/^CUIL/), '27-28901234-5');
  await u.type(screen.getByLabelText(/^Fecha de nacimiento/), '1985-03-02');
  await u.type(screen.getByLabelText(/^Calle/), 'Calle 50');
  await u.type(screen.getByLabelText(/^Número/), '123');
  await u.type(screen.getByLabelText(/^Localidad/), 'La Plata');
  await u.type(screen.getByLabelText(/^Correo electrónico/), 'laura@lh.com');
  await u.type(screen.getByLabelText(/^Contraseña/), 'clave-segura');
  return u;
}

describe('Formulario de conductores', () => {
  it('valida los campos obligatorios sin llamar a la API', async () => {
    const { mock } = renderForm('/conductores/nuevo', (p) => (p.url === '/marcas' ? { status: 200, data: MARCAS } : { status: 404 }));
    restaurar = mock.restaurar;
    await userEvent.setup().click(screen.getByRole('button', { name: 'Registrar conductor' }));
    expect(await screen.findByText('La contraseña debe tener al menos 8 caracteres.')).toBeInTheDocument();
    expect(screen.getAllByText('Este campo es obligatorio.').length).toBeGreaterThan(3);
    expect(mock.pedidos.some((p) => p.method === 'POST')).toBe(false);
  });

  it('registra un conductor con un vehículo nuevo (POST /admin/conductores)', async () => {
    const { mock, router } = renderForm('/conductores/nuevo', (p) => {
      if (p.url === '/marcas') return { status: 200, data: MARCAS };
      if (p.url === '/admin/conductores' && p.method === 'POST') return { status: 201, data: { message: 'Conductor creado exitosamente.', data: { persona_id: 40 } } };
      return { status: 404 };
    });
    restaurar = mock.restaurar;
    const u = await completarAlta();
    await u.click(screen.getByRole('radio', { name: 'Registrar nuevo' }));
    await screen.findByRole('option', { name: 'Chevrolet' });
    await u.selectOptions(screen.getByLabelText(/^Marca/), '1');
    await u.type(screen.getByLabelText(/^Modelo/), 'Cronos');
    await u.type(screen.getByLabelText(/^Patente/), 'ad 456 cd');
    await u.type(screen.getByLabelText(/^Color/), 'Blanco');
    await u.type(screen.getByLabelText(/^Año/), '2022');
    await u.click(screen.getByRole('button', { name: 'Registrar conductor' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/conductores/40'));
    const alta = mock.pedidos.find((p) => p.method === 'POST');
    expect(alta?.body).toMatchObject({
      nombre: 'Laura',
      dni: '28901234',
      email: 'laura@lh.com',
      password: 'clave-segura',
      fecha_nacimiento: '1985-03-02',
      vehiculo: { marca_id: 1, modelo: 'Cronos', patente: 'AD456CD', color: 'Blanco', anio: 2022 },
    });
    expect(alta?.body).not.toHaveProperty('vehiculo_id');
  });

  it('muestra en el campo el error 422 del backend', async () => {
    const { mock } = renderForm('/conductores/nuevo', (p) => {
      if (p.url === '/marcas') return { status: 200, data: MARCAS };
      if (p.method === 'POST') return { status: 422, data: { message: 'The email has already been taken.', errors: { email: ['El email ya está en uso.'] } } };
      return { status: 404 };
    });
    restaurar = mock.restaurar;
    const u = await completarAlta();
    await u.click(screen.getByRole('button', { name: 'Registrar conductor' }));
    expect(await screen.findByText('El email ya está en uso.')).toBeInTheDocument();
  });

  it('edita: carga los datos, conserva el vehículo asignado y no envía contraseña vacía (PUT)', async () => {
    const { mock, router } = renderForm('/conductores/26/editar', (p) => {
      if (p.url === '/marcas') return { status: 200, data: MARCAS };
      if (p.url === '/admin/conductores/26' && p.method === 'GET') return { status: 200, data: { data: CONDUCTOR } };
      if (p.url === '/admin/vehiculos') return { status: 200, data: { data: [CONDUCTOR.vehiculo], last_page: 1, total: 1, current_page: 1 } };
      if (p.url === '/admin/conductores/26' && p.method === 'PUT') return { status: 200, data: { message: 'Conductor actualizado exitosamente.', data: { persona_id: 26 } } };
      return { status: 404 };
    });
    restaurar = mock.restaurar;
    expect(await screen.findByDisplayValue('Carlos')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Fecha de nacimiento/)).toHaveValue('1990-05-10');
    const u = userEvent.setup();
    const telefono = screen.getByLabelText(/^Teléfono/);
    await u.clear(telefono);
    await u.type(telefono, '2214440000');
    await u.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/conductores/26'));
    const put = mock.pedidos.find((p) => p.method === 'PUT');
    expect(put?.body).toMatchObject({ telefono: '2214440000', vehiculo_id: 11, email: 'carlos@lh.com' });
    expect(put?.body).not.toHaveProperty('password');
  });
});
