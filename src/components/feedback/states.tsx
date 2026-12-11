import type { ReactNode } from 'react';
import type { ApiError } from '@/services/errors';
import { Button } from '../common/Button';
import { Icon } from '../common/Icon';

type TipoAlerta = 'info' | 'exito' | 'advertencia' | 'error';

const ALERTAS: Record<TipoAlerta, { clases: string; icono: string }> = {
  info: { clases: 'border-blue-200 bg-blue-50 text-blue-900', icono: 'info' },
  exito: { clases: 'border-emerald-200 bg-emerald-50 text-emerald-900', icono: 'check_circle' },
  advertencia: { clases: 'border-amber-200 bg-amber-50 text-amber-900', icono: 'warning' },
  error: { clases: 'border-red-200 bg-red-50 text-red-900', icono: 'error' },
};

export function Alert({
  tipo = 'info',
  title,
  children,
  actions,
  className = '',
}: {
  tipo?: TipoAlerta;
  title?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  const { clases, icono } = ALERTAS[tipo];
  return (
    <div role={tipo === 'error' ? 'alert' : 'status'} className={`flex gap-3 rounded-lg border px-4 py-3 text-sm ${clases} ${className}`}>
      <Icon name={icono} className="mt-0.5 text-[20px]" />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={title ? 'mt-0.5' : ''}>{children}</div> : null}
        {actions ? <div className="mt-2 flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

export function EmptyState({
  icon = 'inbox',
  title,
  description,
  action,
}: {
  icon?: string;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container text-secondary">
        <Icon name={icon} className="text-[26px]" />
      </span>
      <p className="font-semibold text-on-surface">{title}</p>
      {description ? <p className="max-w-md text-sm text-on-surface-variant">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ error, onRetry, compact = false }: { error: ApiError; onRetry?: () => void; compact?: boolean }) {
  const icono = error.esDeConexion ? 'wifi_off' : error.status === 403 ? 'lock' : error.status === 404 ? 'search_off' : 'error';
  const titulo = error.esDeConexion
    ? 'Sin conexión con el servidor'
    : error.status === 404
      ? 'No encontrado'
      : error.status === 403
        ? 'Acceso denegado'
        : 'No se pudieron cargar los datos';
  return (
    <div className={`flex flex-col items-center justify-center gap-2 px-6 text-center ${compact ? 'py-6' : 'py-12'}`} role="alert">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-error-container text-on-error-container">
        <Icon name={icono} className="text-[26px]" />
      </span>
      <p className="font-semibold text-on-surface">{titulo}</p>
      <p className="max-w-md text-sm text-on-surface-variant">{error.message}</p>
      {onRetry ? (
        <Button variant="outline" size="sm" icon="refresh" onClick={onRetry} className="mt-2">
          Reintentar
        </Button>
      ) : null}
    </div>
  );
}

/** Lista de errores de validación de un 422 que no corresponden a ningún campo visible. */
export function FormErrorSummary({ error, campos }: { error: ApiError | null; campos?: string[] }) {
  if (!error) return null;
  const sueltos = Object.entries(error.fieldErrors)
    .filter(([campo]) => !campos?.includes(campo))
    .flatMap(([, mensajes]) => mensajes);
  return (
    <Alert tipo="error" title={error.message}>
      {sueltos.length ? (
        <ul className="list-disc pl-4">
          {sueltos.map((m, i) => (
            <li key={i}>{m}</li>
          ))}
        </ul>
      ) : null}
    </Alert>
  );
}
