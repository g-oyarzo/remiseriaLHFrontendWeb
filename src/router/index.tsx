import type { ComponentType } from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import LoginPage from '@/features/auth/pages/LoginPage';
import AdminLayout from '@/layouts/AdminLayout';
import NotFoundPage from './NotFoundPage';
import { ProtectedRoute } from './ProtectedRoute';
import { RouteError } from './RouteError';

/** Carga diferida de cada pantalla (el mapa y los formularios no van en el bundle inicial). */
function pagina(cargar: () => Promise<{ default: ComponentType }>): Pick<RouteObject, 'lazy'> {
  return { lazy: async () => ({ Component: (await cargar()).default }) };
}

export const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  // WEB-005 (2026-12-01): recuperación de contraseña (pública).
  { path: '/recuperar', ...pagina(() => import('@/features/auth/pages/RecuperarPasswordPage')) },
  {
    element: <ProtectedRoute />,
    errorElement: <RouteError />,
    children: [
      {
        element: <AdminLayout />,
        errorElement: <RouteError />,
        children: [
          { index: true, element: <Navigate to="/dashboard" replace /> },
          { path: '/dashboard', handle: { title: 'Panel de Control' }, ...pagina(() => import('@/features/dashboard/DashboardPage')) },

          { path: '/viajes', handle: { title: 'Viajes' }, ...pagina(() => import('@/features/viajes/pages/ViajesPage')) },
          { path: '/viajes/nuevo', handle: { title: 'Registro manual de viaje' }, ...pagina(() => import('@/features/viajes/pages/NuevoViajePage')) },
          { path: '/viajes/:id', handle: { title: 'Detalle del viaje' }, ...pagina(() => import('@/features/viajes/pages/ViajeDetallePage')) },

          { path: '/conductores', handle: { title: 'Conductores' }, ...pagina(() => import('@/features/conductores/pages/ConductoresPage')) },
          { path: '/conductores/nuevo', handle: { title: 'Registrar conductor' }, ...pagina(() => import('@/features/conductores/pages/ConductorFormPage')) },
          { path: '/conductores/:id', handle: { title: 'Conductor' }, ...pagina(() => import('@/features/conductores/pages/ConductorDetallePage')) },
          { path: '/conductores/:id/editar', handle: { title: 'Editar conductor' }, ...pagina(() => import('@/features/conductores/pages/ConductorFormPage')) },

          { path: '/clientes', handle: { title: 'Clientes' }, ...pagina(() => import('@/features/clientes/pages/ClientesPage')) },
          { path: '/clientes/:id', handle: { title: 'Cliente' }, ...pagina(() => import('@/features/clientes/pages/ClienteDetallePage')) },

          { path: '/vehiculos', handle: { title: 'Vehículos' }, ...pagina(() => import('@/features/vehiculos/pages/VehiculosPage')) },
          { path: '/vehiculos/:id', handle: { title: 'Vehículo' }, ...pagina(() => import('@/features/vehiculos/pages/VehiculoDetallePage')) },

          { path: '/tarifas', handle: { title: 'Tarifas' }, ...pagina(() => import('@/features/tarifas/pages/TarifasPage')) },
          { path: '/pagos', handle: { title: 'Pagos' }, ...pagina(() => import('@/features/pagos/pages/PagosPage')) },
          { path: '/pagos/comprobantes', handle: { title: 'Comprobantes' }, ...pagina(() => import('@/features/pagos/pages/ComprobantesPage')) },
          { path: '/reportes', handle: { title: 'Reportes' }, ...pagina(() => import('@/features/reportes/pages/ReportesPage')) },
          { path: '/configuracion', handle: { title: 'Configuración' }, ...pagina(() => import('@/features/configuracion/pages/ConfiguracionPage')) },

          { path: '*', handle: { title: 'Página no encontrada' }, element: <NotFoundPage /> },
        ],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
