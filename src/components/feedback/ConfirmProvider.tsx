import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Button } from '../common/Button';
import { Modal } from './Modal';

interface OpcionesConfirmacion {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
}

type Confirmar = (opciones: OpcionesConfirmacion) => Promise<boolean>;

const ConfirmContext = createContext<Confirmar | null>(null);

/** Diálogo de confirmación por promesa: `if (await confirm({...})) { ... }`. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opciones, setOpciones] = useState<OpcionesConfirmacion | null>(null);
  const resolver = useRef<((valor: boolean) => void) | null>(null);

  const confirmar = useCallback<Confirmar>(
    (o) =>
      new Promise<boolean>((resolve) => {
        resolver.current?.(false);
        resolver.current = resolve;
        setOpciones(o);
      }),
    [],
  );

  const responder = (valor: boolean) => {
    resolver.current?.(valor);
    resolver.current = null;
    setOpciones(null);
  };

  return (
    <ConfirmContext.Provider value={confirmar}>
      {children}
      <Modal
        open={opciones !== null}
        onClose={() => responder(false)}
        title={opciones?.title ?? ''}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => responder(false)}>
              {opciones?.cancelLabel ?? 'Cancelar'}
            </Button>
            <Button variant={opciones?.tone === 'danger' ? 'danger' : 'primary'} onClick={() => responder(true)}>
              {opciones?.confirmLabel ?? 'Confirmar'}
            </Button>
          </>
        }
      >
        <div className="text-sm text-on-surface">{opciones?.message}</div>
      </Modal>
    </ConfirmContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useConfirm(): Confirmar {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm debe usarse dentro de ConfirmProvider');
  return ctx;
}
