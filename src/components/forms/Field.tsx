import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Icon } from '../common/Icon';

const CONTROL =
  'w-full rounded-md border bg-surface-container-lowest px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant/50 transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-surface-container disabled:text-on-surface-variant';

function bordes(error?: string) {
  return error
    ? 'border-error focus:border-error focus:ring-error/20'
    : 'border-outline-variant focus:border-primary-container focus:ring-primary-container/20';
}

interface Comunes {
  label: ReactNode;
  error?: string;
  hint?: ReactNode;
  className?: string;
  required?: boolean;
}

function Marco({
  id,
  label,
  error,
  hint,
  className = '',
  required,
  children,
}: Comunes & { id: string; children: ReactNode }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-sm font-semibold text-on-surface-variant">
        {label}
        {required ? <span className="ml-0.5 text-primary-container" aria-hidden="true">*</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="flex items-start gap-1 text-xs text-error" role="alert">
          <Icon name="error" className="mt-px text-[14px]" />
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-on-surface-variant/80">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface TextFieldProps extends Comunes, Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> {
  icon?: string;
  suffix?: ReactNode;
  mono?: boolean;
}

export function TextField({ label, error, hint, className, icon, suffix, mono, required, id, ...rest }: TextFieldProps) {
  const autoId = useId();
  const campoId = id ?? autoId;
  return (
    <Marco id={campoId} label={label} error={error} hint={hint} className={className} required={required}>
      <div className="relative">
        {icon ? (
          <Icon name={icon} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant/70" />
        ) : null}
        <input
          id={campoId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${campoId}-error` : hint ? `${campoId}-hint` : undefined}
          className={`${CONTROL} ${bordes(error)} ${icon ? 'pl-10' : ''} ${suffix ? 'pr-14' : ''} ${mono ? 'font-mono' : ''}`}
          {...rest}
        />
        {suffix ? (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-on-surface-variant">
            {suffix}
          </span>
        ) : null}
      </div>
    </Marco>
  );
}

interface SelectFieldProps extends Comunes, Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className'> {
  children: ReactNode;
}

export function SelectField({ label, error, hint, className, required, id, children, ...rest }: SelectFieldProps) {
  const autoId = useId();
  const campoId = id ?? autoId;
  return (
    <Marco id={campoId} label={label} error={error} hint={hint} className={className} required={required}>
      <select
        id={campoId}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${campoId}-error` : undefined}
        className={`${CONTROL} ${bordes(error)} pr-8`}
        {...rest}
      >
        {children}
      </select>
    </Marco>
  );
}

interface TextAreaFieldProps extends Comunes, Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'> {}

export function TextAreaField({ label, error, hint, className, required, id, ...rest }: TextAreaFieldProps) {
  const autoId = useId();
  const campoId = id ?? autoId;
  return (
    <Marco id={campoId} label={label} error={error} hint={hint} className={className} required={required}>
      <textarea
        id={campoId}
        required={required}
        aria-invalid={error ? true : undefined}
        className={`${CONTROL} ${bordes(error)} min-h-[80px]`}
        {...rest}
      />
    </Marco>
  );
}

/** Interruptor accesible (checkbox con apariencia de switch). */
export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (valor: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block text-sm font-semibold text-on-surface">{label}</span>
        {description ? <span className="block text-xs text-on-surface-variant">{description}</span> : null}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-container/30 disabled:opacity-50 ${
          checked ? 'bg-primary-container' : 'bg-surface-container-highest'
        }`}
      >
        <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : 'translate-x-0.5'}`} />
      </button>
    </div>
  );
}

/** Opciones segmentadas (radio group) para elegir un modo. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (valor: T) => void;
  options: Array<{ value: T; label: string; icon?: string; disabled?: boolean }>;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-lg bg-surface-container p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-container/40 disabled:opacity-50 ${
            value === o.value ? 'bg-surface-container-lowest text-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          {o.icon ? <Icon name={o.icon} className="text-[18px]" /> : null}
          {o.label}
        </button>
      ))}
    </div>
  );
}
