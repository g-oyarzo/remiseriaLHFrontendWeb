import { isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/feedback/states';

/**
 * Error inesperado al renderizar o al cargar una pantalla (por ejemplo, un
 * chunk que no se pudo descargar tras un despliegue). No muestra detalles
 * técnicos al usuario.
 */
export function RouteError() {
  const error = useRouteError();
  const chunk = error instanceof Error && /dynamically imported module|Failed to fetch|Importing a module script failed/i.test(error.message);
  const noEncontrado = isRouteErrorResponse(error) && error.status === 404;
  if (import.meta.env.DEV) console.error(error);
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <EmptyState
        icon={noEncontrado ? 'explore_off' : 'error'}
        title={noEncontrado ? 'Página no encontrada' : chunk ? 'No se pudo cargar la sección' : 'Ocurrió un error inesperado'}
        description={chunk ? 'Puede haber una versión nueva del panel o un problema de conexión.' : 'Recargá la página. Si el problema persiste, avisá al equipo técnico.'}
        action={
          <Button icon="refresh" onClick={() => window.location.reload()}>
            Recargar
          </Button>
        }
      />
    </div>
  );
}
