import { ButtonLink } from '@/components/common/Button';
import { EmptyState } from '@/components/feedback/states';

export default function NotFoundPage() {
  return (
    <EmptyState
      icon="explore_off"
      title="Página no encontrada"
      description="La dirección no corresponde a ninguna sección del panel."
      action={
        <ButtonLink to="/dashboard" icon="dashboard">
          Ir al panel
        </ButtonLink>
      }
    />
  );
}
