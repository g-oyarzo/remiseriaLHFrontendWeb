import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { Icon } from './Icon';
import { Spinner } from './Spinner';

type Variante = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type Tamano = 'sm' | 'md';

const VARIANTES: Record<Variante, string> = {
  primary:
    'bg-primary-container text-on-primary hover:bg-primary focus-visible:ring-primary-container/40 disabled:bg-primary-container/60',
  secondary:
    'bg-surface-container-high text-on-surface hover:bg-surface-container-highest focus-visible:ring-secondary/30',
  outline:
    'border border-outline-variant bg-surface-container-lowest text-on-surface hover:border-primary-container hover:text-primary focus-visible:ring-primary-container/30',
  ghost: 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface focus-visible:ring-secondary/30',
  danger: 'bg-error text-on-error hover:bg-on-error-container focus-visible:ring-error/40',
};

const TAMANOS: Record<Tamano, string> = {
  sm: 'h-8 px-3 text-sm gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
};

const BASE =
  'inline-flex items-center justify-center rounded-md font-semibold transition-colors focus:outline-none focus-visible:ring-4 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap';

interface ComunesProps {
  variant?: Variante;
  size?: Tamano;
  icon?: string;
  iconRight?: string;
  children?: ReactNode;
}

function buttonClasses(variant: Variante = 'primary', size: Tamano = 'md', extra = ''): string {
  return `${BASE} ${VARIANTES[variant]} ${TAMANOS[size]} ${extra}`;
}

interface ButtonProps extends ComunesProps, ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  loading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses(variant, size, className)}
      {...rest}
    >
      {loading ? <Spinner className="h-4 w-4" /> : icon ? <Icon name={icon} className="text-[18px]" /> : null}
      {children}
      {iconRight && !loading ? <Icon name={iconRight} className="text-[18px]" /> : null}
    </button>
  );
}

interface ButtonLinkProps extends ComunesProps, Omit<LinkProps, 'children'> {
  className?: string;
}

export function ButtonLink({ variant = 'primary', size = 'md', icon, iconRight, className = '', children, ...rest }: ButtonLinkProps) {
  return (
    <Link className={buttonClasses(variant, size, className)} {...rest}>
      {icon ? <Icon name={icon} className="text-[18px]" /> : null}
      {children}
      {iconRight ? <Icon name={iconRight} className="text-[18px]" /> : null}
    </Link>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: string;
  label: string;
  tone?: 'neutral' | 'danger' | 'primary';
}

export function IconButton({ icon, label, tone = 'neutral', className = '', type = 'button', ...rest }: IconButtonProps) {
  const colores =
    tone === 'danger'
      ? 'text-error hover:bg-error-container'
      : tone === 'primary'
        ? 'text-primary hover:bg-primary-fixed'
        : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface';
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-md transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-container/30 disabled:cursor-not-allowed disabled:opacity-50 ${colores} ${className}`}
      {...rest}
    >
      <Icon name={icon} className="text-[20px]" />
    </button>
  );
}
