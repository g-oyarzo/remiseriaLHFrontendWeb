import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useToast } from '@/components/feedback/ToastProvider';
import { CANAL_DESPACHO, EVENTOS, esEventoBusquedaAgotada } from '@/services/realtime/eventos';
import { useRealtimeEvent } from './RealtimeContext';

export interface Notificacion {
  id: string;
  viajeId: number;
  titulo: string;
  detalle: string;
  recibida: number;
  leida: boolean;
}

interface NotificacionesValue {
  notificaciones: Notificacion[];
  noLeidas: number;
  marcarLeidas: () => void;
  limpiar: () => void;
}

const NotificacionesContext = createContext<NotificacionesValue | null>(null);

/**
 * Avisos operativos recibidos por WebSocket en esta sesión. El único evento
 * de alerta que el backend envía al administrador es `busqueda.agotada`
 * (ningún conductor aceptó el viaje) en el canal `admin.despacho`.
 */
export function NotificacionesProvider({ children }: { children: ReactNode }) {
  const [notificaciones, setNotificaciones] = useState<Notificacion[]>([]);
  const toast = useToast();

  useRealtimeEvent(CANAL_DESPACHO, EVENTOS.busquedaAgotada, (datos) => {
    if (!esEventoBusquedaAgotada(datos)) return;
    const nueva: Notificacion = {
      id: `${datos.viaje_id}-${Date.now()}`,
      viajeId: datos.viaje_id,
      titulo: `Viaje #${datos.viaje_id} sin conductor`,
      detalle: 'Ningún conductor aceptó el viaje. Podés reiniciar la búsqueda desde el detalle.',
      recibida: Date.now(),
      leida: false,
    };
    setNotificaciones((actuales) => [nueva, ...actuales].slice(0, 30));
    toast.warning(nueva.detalle, nueva.titulo);
  });

  const marcarLeidas = useCallback(() => setNotificaciones((n) => n.map((x) => ({ ...x, leida: true }))), []);
  const limpiar = useCallback(() => setNotificaciones([]), []);

  const valor = useMemo(
    () => ({ notificaciones, noLeidas: notificaciones.filter((n) => !n.leida).length, marcarLeidas, limpiar }),
    [notificaciones, marcarLeidas, limpiar],
  );
  return <NotificacionesContext.Provider value={valor}>{children}</NotificacionesContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useNotificaciones(): NotificacionesValue {
  const ctx = useContext(NotificacionesContext);
  if (!ctx) throw new Error('useNotificaciones debe usarse dentro de NotificacionesProvider');
  return ctx;
}
