import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmProvider } from '@/components/feedback/ConfirmProvider';
import { ToastProvider } from '@/components/feedback/ToastProvider';
import { AuthProvider, ROTAR_TOKEN_DESPUES_MS } from '@/context/AuthContext';
import { CambiarPasswordModal } from '@/features/auth/CambiarPasswordModal';
import LoginPage from '@/features/auth/pages/LoginPage';
import RecuperarPasswordPage from '@/features/auth/pages/RecuperarPasswordPage';
import ClientesPage from '@/features/clientes/pages/ClientesPage';
import ViajesPage from '@/features/viajes/pages/ViajesPage';
import { tokenStorage } from '@/services/tokenStorage';
import { CUENTA_ADMIN, mockApi, type PedidoRegistrado, type Respuesta } from './apiMock';

/** Sesión 2 (2026-12-01): WEB-002, WEB-004 y WEB-005. */

const PAGINA_VACIA = { data: [], current_page: 1, last_page: 1, per_page: 15, total: 0, from: null, to: null };

function envolver(elemento: React.ReactNode, ruta = '/', extra: { path: string; element: React.ReactNode }[] = []) {
  const router = createMemoryRouter([{ path: ruta.split('?')[0], element: elemento }, ...extra], { initialEntries: [ruta] });
  render(
    <ToastProvider>
      <ConfirmProvider>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </ConfirmProvider>
    </ToastProvider>,
  );
  return router;
}

let restaurar: () => void = () => undefined;
let pedidos: PedidoRegistrado[] = [];

function api(manejador: (p: PedidoRegistrado) => Respuesta) {
  const m = mockApi(manejador);
  restaurar = m.restaurar;
  pedidos = m.pedidos;
}

beforeEach(() => {
  tokenStorage.clear();
});

afterEach(() => {
  restaurar();
  vi.useRealTimers();
  tokenStorage.clear();
});

describe('WEB-005: recuperar contraseña', () => {
  it('pide el código y luego restablece con él, y el login muestra el aviso', async () => {
    api((p) => {
      if (p.url === '/auth/password/olvide') return { status: 202, data: { message: 'Si el email está registrado, te enviamos un código.' } };
      if (p.url === '/auth/password/restablecer') return { status: 200, data: { message: 'ok' } };
      return { status: 404 };
    });
    const router = envolver(<RecuperarPasswordPage />, '/recuperar', [{ path: '/login', element: <LoginPage /> }]);
    const u = userEvent.setup();

    expect(screen.getByRole('link', { name: /volver al inicio de sesión/i })).toBeInTheDocument();
    await u.type(screen.getByLabelText(/correo electrónico/i), 'admin@remiserialh.com');
    await u.click(screen.getByRole('button', { name: /enviar código/i }));

    expect(await screen.findByText(/te enviamos un código/i)).toBeInTheDocument();
    await u.type(screen.getByLabelText(/código/i), '12a3456');
    await u.type(screen.getByLabelText(/nueva contraseña/i), 'nueva-clave-1');
    await u.type(screen.getByLabelText(/repetir contraseña/i), 'nueva-clave-1');
    await u.click(screen.getByRole('button', { name: /cambiar contraseña/i }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(await screen.findByText(/contraseña restablecida/i)).toBeInTheDocument();
    const restablecer = pedidos.find((p) => p.url === '/auth/password/restablecer');
    expect(restablecer?.body).toEqual({
      email: 'admin@remiserialh.com',
      codigo: '123456',
      password: 'nueva-clave-1',
      password_confirmation: 'nueva-clave-1',
    });
  });

  it('muestra el error del código inválido', async () => {
    api((p) => {
      if (p.url === '/auth/password/olvide') return { status: 202, data: { message: 'Enviado.' } };
      return { status: 422, data: { message: 'Error', errors: { codigo: ['El código es inválido o venció. Pedí uno nuevo.'] } } };
    });
    envolver(<RecuperarPasswordPage />, '/recuperar');
    const u = userEvent.setup();
    await u.type(screen.getByLabelText(/correo electrónico/i), 'a@b.com');
    await u.click(screen.getByRole('button', { name: /enviar código/i }));
    await u.type(await screen.findByLabelText(/código/i), '000000');
    await u.type(screen.getByLabelText(/nueva contraseña/i), 'nueva-clave-1');
    await u.type(screen.getByLabelText(/repetir contraseña/i), 'nueva-clave-1');
    await u.click(screen.getByRole('button', { name: /cambiar contraseña/i }));
    expect(await screen.findByText(/inválido o venció/i)).toBeInTheDocument();
  });

  it('el login tiene el enlace a recuperar', () => {
    api(() => ({ status: 404 }));
    envolver(<LoginPage />, '/login');
    expect(screen.getByRole('link', { name: /olvidaste tu contraseña/i })).toHaveAttribute('href', '/recuperar');
  });
});

describe('WEB-005: cambiar contraseña', () => {
  it('guarda el token nuevo y conserva el almacén elegido', async () => {
    tokenStorage.set('token-viejo', true);
    api((p) => {
      if (p.url === '/auth/me') return { status: 200, data: { data: CUENTA_ADMIN } };
      if (p.url === '/auth/password') return { status: 200, data: { message: 'ok', data: { token: 'token-nuevo', token_type: 'Bearer' } } };
      return { status: 404 };
    });
    envolver(<CambiarPasswordModal open onClose={() => undefined} />);
    const u = userEvent.setup();
    await u.type(screen.getByLabelText(/contraseña actual/i), 'vieja-clave-1');
    await u.type(screen.getByLabelText(/^nueva contraseña/i), 'nueva-clave-1');
    await u.type(screen.getByLabelText(/repetir nueva/i), 'nueva-clave-1');
    await u.click(screen.getByRole('button', { name: /guardar/i }));

    await waitFor(() => expect(tokenStorage.get()).toBe('token-nuevo'));
    expect(tokenStorage.recordado()).toBe(true);
    expect(pedidos.find((p) => p.url === '/auth/password')?.method).toBe('PUT');
  });

  it('muestra el error de la contraseña actual en su campo', async () => {
    tokenStorage.set('token', false);
    api((p) => {
      if (p.url === '/auth/me') return { status: 200, data: { data: CUENTA_ADMIN } };
      return { status: 422, data: { message: 'x', errors: { password_actual: ['La contraseña actual es incorrecta.'] } } };
    });
    envolver(<CambiarPasswordModal open onClose={() => undefined} />);
    const u = userEvent.setup();
    await u.type(screen.getByLabelText(/contraseña actual/i), 'mala-clave-1');
    await u.type(screen.getByLabelText(/^nueva contraseña/i), 'nueva-clave-1');
    await u.type(screen.getByLabelText(/repetir nueva/i), 'nueva-clave-1');
    await u.click(screen.getByRole('button', { name: /guardar/i }));
    expect(await screen.findByText('La contraseña actual es incorrecta.')).toBeInTheDocument();
    expect(tokenStorage.get()).toBe('token');
  });
});

describe('WEB-004: rotación del token', () => {
  it('rota el token cuando supera la antigüedad configurada', async () => {
    tokenStorage.set('token-viejo', false, Date.now() - ROTAR_TOKEN_DESPUES_MS - 1000);
    api((p) => {
      if (p.url === '/auth/me') return { status: 200, data: { data: CUENTA_ADMIN } };
      if (p.url === '/auth/refresh-token') return { status: 200, data: { message: 'ok', data: { token: 'token-rotado', token_type: 'Bearer' } } };
      return { status: 404 };
    });
    envolver(<p>Panel</p>);
    await waitFor(() => expect(tokenStorage.get()).toBe('token-rotado'));
    expect(tokenStorage.recordado()).toBe(false);
    expect(Date.now() - tokenStorage.emitidoEn()).toBeLessThan(5_000);
  });

  it('no rota un token reciente', async () => {
    tokenStorage.set('token-reciente', false);
    api((p) => (p.url === '/auth/me' ? { status: 200, data: { data: CUENTA_ADMIN } } : { status: 404 }));
    envolver(<p>Panel</p>);
    await waitFor(() => expect(pedidos.some((p) => p.url === '/auth/me')).toBe(true));
    await new Promise((r) => setTimeout(r, 50));
    expect(pedidos.some((p) => p.url === '/auth/refresh-token')).toBe(false);
    expect(tokenStorage.get()).toBe('token-reciente');
  });
});

describe('WEB-002: filtros de viajes y búsqueda de clientes', () => {
  it('envía los filtros de la URL al backend', async () => {
    tokenStorage.set('t', false);
    api((p) => {
      if (p.url === '/auth/me') return { status: 200, data: { data: CUENTA_ADMIN } };
      return { status: 200, data: PAGINA_VACIA };
    });
    envolver(<ViajesPage />, '/viajes?fecha_desde=2026-11-01&fecha_hasta=2026-11-30&canal=telefono&cliente_id=7');
    await waitFor(() => expect(pedidos.some((p) => p.url === '/viajes')).toBe(true));
    const pedido = pedidos.find((p) => p.url === '/viajes');
    expect(pedido?.params).toMatchObject({ fecha_desde: '2026-11-01', fecha_hasta: '2026-11-30', canal: 'telefono', cliente_id: 7 });
    expect(await screen.findByText(/solo los viajes del cliente N° 7/i)).toBeInTheDocument();
  });

  it('no envía un rango de fechas invertido', async () => {
    tokenStorage.set('t', false);
    api((p) => (p.url === '/auth/me' ? { status: 200, data: { data: CUENTA_ADMIN } } : { status: 200, data: PAGINA_VACIA }));
    envolver(<ViajesPage />, '/viajes?fecha_desde=2026-12-01&fecha_hasta=2026-11-01');
    await waitFor(() => expect(pedidos.some((p) => p.url === '/viajes')).toBe(true));
    const params = pedidos.find((p) => p.url === '/viajes')?.params ?? {};
    expect(params).not.toHaveProperty('fecha_desde');
    expect(await screen.findByText(/posterior a la inicial/i)).toBeInTheDocument();
  });

  it('busca clientes en el servidor con q', async () => {
    tokenStorage.set('t', false);
    api((p) => (p.url === '/auth/me' ? { status: 200, data: { data: CUENTA_ADMIN } } : { status: 200, data: PAGINA_VACIA }));
    envolver(<ClientesPage />, '/clientes');
    const u = userEvent.setup();
    await u.type(await screen.findByLabelText(/buscar/i), 'Pérez');
    await waitFor(() => expect(pedidos.some((p) => p.url === '/admin/clientes' && p.params?.q === 'Pérez')).toBe(true), { timeout: 2000 });
    expect(await screen.findByText(/ningún|no hay clientes que coincidan/i)).toBeInTheDocument();
  });
});
