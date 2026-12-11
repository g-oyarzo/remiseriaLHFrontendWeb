import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { iniciales } from '@/utils/format';
import { Icon } from './Icon';

export function Avatar({
  persona,
  tono = 'primario',
  className = '',
}: {
  persona: { nombre?: string | null; apellido?: string | null } | null | undefined;
  tono?: 'primario' | 'gris';
  className?: string;
}) {
  const colores = tono === 'gris' ? 'bg-surface-container-high text-secondary' : 'bg-primary-fixed text-primary';
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold ${colores} ${className}`}
    >
      {iniciales(persona)}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  back,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  back?: { to: string; label: string };
}) {
  return (
    <div className="mb-6">
      {back ? (
        <Link
          to={back.to}
          className="mb-3 inline-flex items-center gap-1 text-sm text-on-surface-variant transition-colors hover:text-primary"
        >
          <Icon name="arrow_back" className="text-[18px]" />
          {back.label}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-on-surface md:text-[32px] md:leading-10">{title}</h1>
          {subtitle ? <p className="mt-1 text-sm text-on-surface-variant md:text-base">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

export function StatCard({
  label,
  value,
  icon,
  hint,
  tone = 'primario',
  loading = false,
}: {
  label: string;
  value: ReactNode;
  icon: string;
  hint?: ReactNode;
  tone?: 'primario' | 'verde' | 'azul' | 'naranja' | 'gris';
  loading?: boolean;
}) {
  const tonos = {
    primario: 'bg-primary-fixed text-primary',
    verde: 'bg-emerald-50 text-emerald-700',
    azul: 'bg-blue-50 text-blue-700',
    naranja: 'bg-amber-50 text-amber-700',
    gris: 'bg-surface-container text-secondary',
  } as const;
  return (
    <div className="flex min-w-0 flex-col justify-between gap-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <div className="flex items-start justify-between gap-3">
        <p className="font-mono text-[12px] font-medium uppercase tracking-wider text-on-surface-variant">{label}</p>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tonos[tone]}`}>
          <Icon name={icon} className="text-[20px]" />
        </span>
      </div>
      {loading ? (
        <div className="h-9 w-24 animate-pulse rounded bg-surface-container-high" />
      ) : (
        <p className="truncate text-[28px] font-bold leading-9 tracking-tight text-on-surface md:text-[32px] md:leading-10">{value}</p>
      )}
      {hint ? <div className="text-sm text-on-surface-variant">{hint}</div> : null}
    </div>
  );
}

/** Lista de datos "etiqueta: valor" para fichas de detalle. */
export function Dato({ label, children, mono = false }: { label: string; children: ReactNode; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant/80">{label}</dt>
      <dd className={`mt-0.5 break-words text-sm text-on-surface ${mono ? 'font-mono' : ''}`}>{children}</dd>
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-surface-container-high ${className}`} />;
}
