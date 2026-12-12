import type { ReactNode } from 'react';
import type { ApiError } from '@/services/errors';
import { Skeleton } from '../common/misc';
import { EmptyState, ErrorState } from '../feedback/states';

export interface Columna<T> {
  key: string;
  header: ReactNode;
  render: (fila: T) => ReactNode;
  className?: string;
  /** Oculta la columna en pantallas chicas. */
  hideBelow?: 'sm' | 'md' | 'lg';
  align?: 'left' | 'right' | 'center';
}

const OCULTAR = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', lg: 'hidden lg:table-cell' };

interface DataTableProps<T> {
  columns: Columna<T>[];
  rows: T[] | undefined;
  rowKey: (fila: T) => string | number;
  loading?: boolean;
  error?: ApiError | null;
  onRetry?: () => void;
  empty?: { icon?: string; title: string; description?: ReactNode; action?: ReactNode };
  onRowClick?: (fila: T) => void;
  skeletonRows?: number;
  caption?: string;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  error,
  onRetry,
  empty,
  onRowClick,
  skeletonRows = 5,
  caption,
}: DataTableProps<T>) {
  if (error && !rows?.length) return <ErrorState error={error} onRetry={onRetry} />;
  const sinDatos = !loading && rows !== undefined && rows.length === 0;

  return (
    <div className="relative">
      {loading && rows?.length ? (
        <div className="absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden bg-primary-fixed" aria-hidden="true">
          <div className="h-full w-1/3 animate-[barra_1s_ease-in-out_infinite] bg-primary-container" />
        </div>
      ) : null}
      <div className="overflow-x-auto">
        <table className="w-full min-w-full border-collapse text-left text-sm">
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead>
            <tr className="border-b border-outline-variant/60 bg-surface-container">
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={`whitespace-nowrap px-4 py-3 font-mono text-[12px] font-semibold uppercase tracking-wide text-on-surface-variant ${
                    c.hideBelow ? OCULTAR[c.hideBelow] : ''
                  } ${c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : ''} ${c.className ?? ''}`}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows === undefined && loading
              ? Array.from({ length: skeletonRows }, (_, i) => (
                  <tr key={i} className="border-b border-outline-variant/30">
                    {columns.map((c) => (
                      <td key={c.key} className={`px-4 py-4 ${c.hideBelow ? OCULTAR[c.hideBelow] : ''}`}>
                        <Skeleton className="h-4 w-full max-w-[140px]" />
                      </td>
                    ))}
                  </tr>
                ))
              : rows?.map((fila) => (
                  <tr
                    key={rowKey(fila)}
                    onClick={onRowClick ? () => onRowClick(fila) : undefined}
                    className={`border-b border-outline-variant/30 transition-colors last:border-b-0 ${
                      onRowClick ? 'cursor-pointer hover:bg-surface-container-low' : ''
                    }`}
                  >
                    {columns.map((c) => (
                      <td
                        key={c.key}
                        className={`px-4 py-3 align-middle text-on-surface ${c.hideBelow ? OCULTAR[c.hideBelow] : ''} ${
                          c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : ''
                        } ${c.className ?? ''}`}
                      >
                        {c.render(fila)}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      {sinDatos ? <EmptyState icon={empty?.icon} title={empty?.title ?? 'Sin resultados'} description={empty?.description} action={empty?.action} /> : null}
      {error && rows?.length ? (
        <div className="border-t border-outline-variant/40">
          <ErrorState error={error} onRetry={onRetry} compact />
        </div>
      ) : null}
    </div>
  );
}
