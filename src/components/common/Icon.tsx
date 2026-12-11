interface IconProps {
  name: string;
  className?: string;
  filled?: boolean;
  /** Texto para lectores de pantalla; sin él, el ícono es decorativo. */
  label?: string;
}

/** Material Symbols Outlined (cargada en index.html). */
export function Icon({ name, className = '', filled = false, label }: IconProps) {
  return (
    <span
      className={`material-symbols-outlined select-none leading-none ${className}`}
      style={filled ? { fontVariationSettings: "'FILL' 1" } : undefined}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
    >
      {name}
    </span>
  );
}
