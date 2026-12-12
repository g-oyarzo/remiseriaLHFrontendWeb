import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { FullScreenLoader } from '@/components/common/Spinner';
import { useAuth } from '@/context/AuthContext';
import { esAdministrador } from '@/features/auth/types';

/**
 * Solo administradores. El backend vuelve a verificar el rol en cada pedido
 * (middleware role:administrador); esto evita mostrar el panel a otros roles.
 */
export function ProtectedRoute() {
  const { cuenta, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <FullScreenLoader label="Verificando sesión…" />;

  if (!cuenta || !esAdministrador(cuenta)) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  return <Outlet />;
}
