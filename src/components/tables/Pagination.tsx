import type { Paginado } from '@/types/api';
import { formatNumero } from '@/utils/format';
import { IconButton } from '../common/Button';

interface PaginationProps {
  meta: Pick<Paginado<unknown>, 'current_page' | 'last_page' | 'from' | 'to' | 'total'> | undefined;
  onPageChange: (pagina: number) => void;
  disabled?: boolean;
  noun?: string;
}

/** Pie de tabla con el formato de paginación de Laravel. */
export function Pagination({ meta, onPageChange, disabled = false, noun = 'registros' }: PaginationProps) {
  if (!meta || meta.total === 0) return null;
  const { current_page: actual, last_page: ultima } = meta;
  const paginas = paginasVisibles(actual, ultima);

  return (
    <nav
      aria-label="Paginación"
      className="flex flex-col items-center justify-between gap-3 border-t border-outline-variant/50 px-4 py-3 sm:flex-row"
    >
      <p className="text-sm text-on-surface-variant">
        Mostrando {formatNumero(meta.from ?? 0)} a {formatNumero(meta.to ?? 0)} de {formatNumero(meta.total)} {noun}
      </p>
      <div className="flex items-center gap-1">
        <IconButton icon="chevron_left" label="Página anterior" disabled={disabled || actual <= 1} onClick={() => onPageChange(actual - 1)} />
        {paginas.map((p, i) =>
          p === null ? (
            <span key={`s${i}`} className="px-1 text-on-surface-variant" aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              disabled={disabled}
              aria-current={p === actual ? 'page' : undefined}
              aria-label={`Página ${p}`}
              onClick={() => onPageChange(p)}
              className={`h-9 min-w-9 rounded-md px-2 font-mono text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-container/40 ${
                p === actual ? 'bg-primary-fixed font-semibold text-primary' : 'text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              {p}
            </button>
          ),
        )}
        <IconButton icon="chevron_right" label="Página siguiente" disabled={disabled || actual >= ultima} onClick={() => onPageChange(actual + 1)} />
      </div>
    </nav>
  );
}

function paginasVisibles(actual: number, ultima: number): Array<number | null> {
  if (ultima <= 7) return Array.from({ length: ultima }, (_, i) => i + 1);
  const conjunto = new Set([1, ultima, actual, actual - 1, actual + 1].filter((p) => p >= 1 && p <= ultima));
  const ordenadas = [...conjunto].sort((a, b) => a - b);
  const resultado: Array<number | null> = [];
  ordenadas.forEach((p, i) => {
    if (i > 0 && p - ordenadas[i - 1] > 1) resultado.push(null);
    resultado.push(p);
  });
  return resultado;
}
