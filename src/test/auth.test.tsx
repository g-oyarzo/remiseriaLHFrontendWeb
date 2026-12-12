import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ConfirmProvider } from '@/components/feedback/ConfirmProvider';
import { ToastProvider } from '@/components/feedback/ToastProvider';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import LoginPage from '@/features/auth/pages/LoginPage';
import { ProtectedRoute } from '@/router/ProtectedRoute';
import api from '@/services/api';
import { tokenStorage } from '@/services/tokenStorage';
import { CUENTA_ADMIN, CUENTA_CLIENTE, mockApi, type Respuesta } from './apiMock';

function Panel() {
  const { cuenta, logout } = useAuth();
  return (
    <div>
      <p>Panel de {cuenta?.email}</p>
      <button onClick={() => void logout()}>Salir</button>
      <button onClick={() => void api.get('/viajes').catch(() => undefined)}>Pedir viajes</button>
    </div>
  );
}

function renderApp(ruta: string) {
  const router = createMemoryRouter(
    [
      { path: '/login', element: <LoginPage /> },
      {
        element: <ProtectedRoute />,
        children: [
          { path: '/dashboard', element: <Panel /> },
          { path: '/viajes/:id', element: <Panel /> },
        ],
      },
    ],
    { initialEntries: [ruta] },
  );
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

async function completarLogin(email: string, password: string) {
  const usuario = userEvent.setup();
  await usuario.type(screen.getByLabelText('Correo electrónico'), email);
  await usuario.type(screen.getByLabelText('Contraseña'), password);
  await usuario.click(screen.getByRole('button', { name: /iniciar sesión/i }));
  return usuario;
}

let restaurar: () => void = () => undefined;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => restaurar());

describe('Autenticación', () => {
  it('inicia sesión como administrador, guarda el token y entra al panel (POST /auth/login)', async () => {
    const mock = mockApi((p): Respuesta => {
      if (p.url === '/auth/login') return { status: 200, data: { message: 'ok', data: { token: '1|abc', token_type: 'Bearer', cuenta: CUENTA_ADMIN } } };
      return { status: 404 };
    });
    restaurar = mock.restaurar;
    const router = renderApp('/login');

    await completarLogin('admin@remiserialh.com', 'secreto123');

    expect(await screen.findByText(`Panel de ${CUENTA_ADMIN.email}`)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/dashboard');
    expect(mock.pedidos[0].body).toEqual({ email: 'admin@remiserialh.com', password: 'secreto123' });
    // Sin "mantener sesión": sessionStorage, no localStorage.
    expect(sessionStorage.getItem('remiserialh.token')).toBe('1|abc');
    expect(localStorage.getItem('remiserialh.token')).toBeNull();
  });

  it('con "mantener la sesión" guarda el token en localStorage', async () => {
    restaurar = mockApi(() => ({ status: 200, data: { message: 'ok', data: { token: '1|xyz', token_type: 'Bearer', cuenta: CUENTA_ADMIN } } })).restaurar;
    renderApp('/login');
    const usuario = userEvent.setup();
    await usuario.click(screen.getByLabelText(/mantener la sesión/i));
    await completarLogin('admin@remiserialh.com', 'secreto123');
    await screen.findByText(/Panel de/);
    expect(localStorage.getItem('remiserialh.token')).toBe('1|xyz');
  });

  it('muestra un error claro con credenciales inválidas (401) y no guarda nada', async () => {
    restaurar = mockApi(() => ({ status: 401, data: { message: 'Credenciales inválidas.' } })).restaurar;
    const router = renderApp('/login');
    await completarLogin('admin@remiserialh.com', 'mala');
    expect(await screen.findByText('Correo electrónico o contraseña incorrectos.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(tokenStorage.get()).toBeNull();
  });

  it('informa el bloqueo por demasiados intentos (429 con Retry-After)', async () => {
    restaurar = mockApi(() => ({ status: 429, data: { message: 'Demasiados intentos fallidos.' }, headers: { 'retry-after': '120' } })).restaurar;
    renderApp('/login');
    await completarLogin('admin@remiserialh.com', 'mala');
    expect(await screen.findByText(/Intentá de nuevo en 2 minutos/)).toBeInTheDocument();
  });

  it('rechaza cuentas que no son de administrador y revoca el token emitido', async () => {
    const mock = mockApi((p) => {
      if (p.url === '/auth/login') return { status: 200, data: { message: 'ok', data: { token: '9|cli', token_type: 'Bearer', cuenta: CUENTA_CLIENTE } } };
      if (p.url === '/auth/logout') return { status: 200, data: { message: 'Sesión cerrada' } };
      return { status: 404 };
    });
    restaurar = mock.restaurar;
    const router = renderApp('/login');
    await completarLogin('cliente@example.com', 'secreto123');

    expect(await screen.findByText(/Acceso exclusivo para administradores/)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(tokenStorage.get()).toBeNull();
    const logout = mock.pedidos.find((p) => p.url === '/auth/logout');
    expect(logout?.headers.Authorization).toBe('Bearer 9|cli');
  });

  it('restaura la sesión guardada con GET /auth/me', async () => {
    localStorage.setItem('remiserialh.token', '1|guardado');
    const mock = mockApi((p) => (p.url === '/auth/me' ? { status: 200, data: { data: CUENTA_ADMIN } } : { status: 404 }));
    restaurar = mock.restaurar;
    renderApp('/viajes/7');
    expect(await screen.findByText(`Panel de ${CUENTA_ADMIN.email}`)).toBeInTheDocument();
    expect(mock.pedidos[0].headers.Authorization).toBe('Bearer 1|guardado');
  });

  it('redirige al login si no hay sesión y vuelve a la ruta pedida después de ingresar', async () => {
    restaurar = mockApi(() => ({ status: 200, data: { message: 'ok', data: { token: '1|abc', token_type: 'Bearer', cuenta: CUENTA_ADMIN } } })).restaurar;
    const router = renderApp('/viajes/7');
    expect(await screen.findByRole('button', { name: /iniciar sesión/i })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    await completarLogin('admin@remiserialh.com', 'secreto123');
    await screen.findByText(/Panel de/);
    expect(router.state.location.pathname).toBe('/viajes/7');
  });

  it('descarta un token guardado de una cuenta sin rol administrador', async () => {
    localStorage.setItem('remiserialh.token', '9|cli');
    restaurar = mockApi(() => ({ status: 200, data: { data: CUENTA_CLIENTE } })).restaurar;
    renderApp('/dashboard');
    expect(await screen.findByText(/no tiene permisos de administrador/)).toBeInTheDocument();
    expect(tokenStorage.get()).toBeNull();
  });

  it('cierra la sesión: revoca el token en el backend y vuelve al login', async () => {
    localStorage.setItem('remiserialh.token', '1|guardado');
    const mock = mockApi((p) => {
      if (p.url === '/auth/me') return { status: 200, data: { data: CUENTA_ADMIN } };
      if (p.url === '/auth/logout') return { status: 200, data: { message: 'Sesión cerrada correctamente.' } };
      return { status: 404 };
    });
    restaurar = mock.restaurar;
    const router = renderApp('/dashboard');
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Salir' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(mock.pedidos.some((p) => p.method === 'POST' && p.url === '/auth/logout')).toBe(true);
    expect(tokenStorage.get()).toBeNull();
  });

  it('ante un 401 en cualquier pedido (sesión vencida o iniciada en otro equipo) vuelve al login con aviso', async () => {
    localStorage.setItem('remiserialh.token', '1|guardado');
    restaurar = mockApi((p) => (p.url === '/auth/me' ? { status: 200, data: { data: CUENTA_ADMIN } } : { status: 401, data: { message: 'Unauthenticated.' } })).restaurar;
    const router = renderApp('/dashboard');
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Pedir viajes' }));
    expect(await screen.findByText(/Tu sesión venció o se inició en otro dispositivo/)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(tokenStorage.get()).toBeNull();
  });
});
