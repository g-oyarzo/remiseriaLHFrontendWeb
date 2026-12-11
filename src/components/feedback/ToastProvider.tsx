import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../common/Icon';

type TipoToast = 'exito' | 'error' | 'info' | 'advertencia';

interface Toast {
  id: number;
  tipo: TipoToast;
  mensaje: string;
  titulo?: string;
}

interface ToastApi {
  success: (mensaje: string, titulo?: string) => void;
  error: (mensaje: string, titulo?: string) => void;
  info: (mensaje: string, titulo?: string) => void;
  warning: (mensaje: string, titulo?: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const ESTILOS: Record<TipoToast, { clases: string; icono: string }> = {
  exito: { clases: 'border-emerald-300 text-emerald-900', icono: 'check_circle' },
  error: { clases: 'border-red-300 text-red-900', icono: 'error' },
  info: { clases: 'border-blue-300 text-blue-900', icono: 'info' },
  advertencia: { clases: 'border-amber-300 text-amber-900', icono: 'warning' },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const siguiente = useRef(1);

  const quitar = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const agregar = useCallback(
    (tipo: TipoToast, mensaje: string, titulo?: string) => {
      const id = siguiente.current++;
      setToasts((t) => [...t.slice(-3), { id, tipo, mensaje, titulo }]);
      setTimeout(() => quitar(id), tipo === 'error' ? 8_000 : 5_000);
    },
    [quitar],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (m, t) => agregar('exito', m, t),
      error: (m, t) => agregar('error', m, t),
      info: (m, t) => agregar('info', m, t),
      warning: (m, t) => agregar('advertencia', m, t),
    }),
    [agregar],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-[1100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.tipo === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex items-start gap-3 rounded-lg border-l-4 bg-surface-container-lowest px-4 py-3 text-sm shadow-lg ${ESTILOS[t.tipo].clases}`}
          >
            <Icon name={ESTILOS[t.tipo].icono} className="mt-0.5 text-[20px]" />
            <div className="min-w-0 flex-1">
              {t.titulo ? <p className="font-semibold">{t.titulo}</p> : null}
              <p className="text-on-surface">{t.mensaje}</p>
            </div>
            <button
              type="button"
              onClick={() => quitar(t.id)}
              className="text-on-surface-variant hover:text-on-surface"
              aria-label="Cerrar notificación"
            >
              <Icon name="close" className="text-[18px]" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast debe usarse dentro de ToastProvider');
  return ctx;
}
