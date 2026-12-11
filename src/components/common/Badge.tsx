import type { ReactNode } from 'react';
import type { Tono } from '@/utils/labels';

const TONOS: Record<Tono, string> = {
  verde: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  azul: 'bg-blue-50 text-blue-800 ring-blue-200',
  naranja: 'bg-amber-50 text-amber-800 ring-amber-200',
  rojo: 'bg-red-50 text-red-800 ring-red-200',
  gris: 'bg-surface-container text-secondary ring-surface-container-highest',
  violeta: 'bg-violet-50 text-violet-800 ring-violet-200',
};

const PUNTOS: Record<Tono, string> = {
  verde: 'bg-emerald-600',
  azul: 'bg-blue-600',
  naranja: 'bg-amber-500',
  rojo: 'bg-red-600',
  gris: 'bg-secondary',
  violeta: 'bg-violet-600',
};

export function Badge({ tono = 'gris', children, punto = false }: { tono?: Tono; children: ReactNode; punto?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 font-mono text-[12px] font-medium ring-1 ring-inset ${TONOS[tono]}`}
    >
      {punto ? <span className={`h-1.5 w-1.5 rounded-full ${PUNTOS[tono]}`} aria-hidden="true" /> : null}
      {children}
    </span>
  );
}
