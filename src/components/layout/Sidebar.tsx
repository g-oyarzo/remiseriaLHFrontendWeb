import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import logoIcon from '@/assets/LogoIcon.svg';
import { useAuth } from '@/context/AuthContext';
import { CambiarPasswordModal } from '@/features/auth/CambiarPasswordModal';
import { nombreCompleto } from '@/utils/format';
import { Icon } from '../common/Icon';
import { Avatar } from '../common/misc';

const NAVEGACION = [
  { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { to: '/viajes', label: 'Viajes', icon: 'local_taxi' },
  { to: '/conductores', label: 'Conductores', icon: 'group' },
  { to: '/clientes', label: 'Clientes', icon: 'person' },
  { to: '/vehiculos', label: 'Vehículos', icon: 'directions_car' },
  { to: '/tarifas', label: 'Tarifas', icon: 'payments' },
  { to: '/pagos', label: 'Pagos', icon: 'receipt_long' },
  { to: '/reportes', label: 'Reportes', icon: 'bar_chart' },
] as const;

interface SidebarProps {
  /** Ancho reducido (tablet): solo íconos. */
  compacto?: boolean;
  onNavigate?: () => void;
  onLogout: () => void;
  saliendo: boolean;
}

export function Sidebar({ compacto = false, onNavigate, onLogout, saliendo }: SidebarProps) {
  const { cuenta } = useAuth();
  const [cambiandoClave, setCambiandoClave] = useState(false);

  const item = (to: string, label: string, icon: string) => (
    <NavLink
      key={to}
      to={to}
      onClick={onNavigate}
      title={compacto ? label : undefined}
      className={({ isActive }) =>
        `group relative flex items-center gap-3 rounded-lg py-2.5 font-mono text-[13px] font-medium tracking-wide transition-colors ${
          compacto ? 'justify-center px-0' : 'px-4'
        } ${
          isActive
            ? 'bg-primary-fixed text-primary before:absolute before:inset-y-1 before:left-0 before:w-1 before:rounded-r before:bg-primary-container'
            : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
        }`
      }
    >
      <Icon name={icon} className="text-[22px]" />
      <span className={compacto ? 'sr-only' : ''}>{label}</span>
    </NavLink>
  );

  return (
    <div className="flex h-full flex-col bg-surface-container-lowest">
      <div className={`flex items-center gap-3 py-6 ${compacto ? 'justify-center px-2' : 'px-6'}`}>
        <img src={logoIcon} alt="" className="h-10 w-10 shrink-0" />
        {!compacto ? (
          <div className="min-w-0">
            <p className="truncate text-lg font-bold leading-tight text-primary">Remisería LH</p>
            <p className="truncate text-xs text-on-surface-variant">Administración Central</p>
          </div>
        ) : (
          <span className="sr-only">Remisería LH</span>
        )}
      </div>

      <nav aria-label="Navegación principal" className={`flex flex-1 flex-col gap-1 overflow-y-auto ${compacto ? 'px-2' : 'px-3'}`}>
        {NAVEGACION.map((n) => item(n.to, n.label, n.icon))}
        <div className="my-2 border-t border-outline-variant/40" />
        {item('/configuracion', 'Configuración', 'settings')}
      </nav>

      <div className={`border-t border-outline-variant/40 py-4 ${compacto ? 'px-2' : 'px-4'}`}>
        <div className={`flex items-center gap-3 ${compacto ? 'flex-col' : ''}`}>
          <Avatar persona={cuenta?.persona} />
          {!compacto ? (
            <div className="min-w-0 flex-1">
              <p className="truncate font-mono text-[13px] font-semibold text-on-surface">{nombreCompleto(cuenta?.persona)}</p>
              <p className="truncate text-xs text-on-surface-variant">{cuenta?.email}</p>
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => setCambiandoClave(true)}
            title="Cambiar contraseña"
            aria-label="Cambiar contraseña"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-container/30"
          >
            <Icon name="key" className="text-[20px]" />
          </button>
          <button
            type="button"
            onClick={onLogout}
            disabled={saliendo}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-on-surface-variant transition-colors hover:bg-error-container hover:text-on-error-container focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-container/30 disabled:opacity-50"
          >
            <Icon name="logout" className="text-[20px]" />
          </button>
        </div>
      </div>
      <CambiarPasswordModal open={cambiandoClave} onClose={() => setCambiandoClave(false)} />
    </div>
  );
}
