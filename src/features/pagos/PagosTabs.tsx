import { NavLink } from 'react-router-dom';
import { Icon } from '@/components/common/Icon';

export function PagosTabs() {
  const clase = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
      isActive ? 'border-primary-container text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface'
    }`;
  return (
    <nav aria-label="Secciones de pagos" className="mb-4 flex gap-1 overflow-x-auto border-b border-outline-variant/60">
      <NavLink to="/pagos" end className={clase}>
        <Icon name="payments" className="text-[18px]" /> Pagos
      </NavLink>
      <NavLink to="/pagos/comprobantes" className={clase}>
        <Icon name="description" className="text-[18px]" /> Comprobantes
      </NavLink>
    </nav>
  );
}
