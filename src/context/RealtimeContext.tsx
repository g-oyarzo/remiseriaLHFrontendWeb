import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { env, tiempoRealConfigurado } from '@/config/env';
import api from '@/services/api';
import { ReverbClient, type EstadoConexion } from '@/services/realtime/reverbClient';

interface RealtimeValue {
  cliente: ReverbClient;
  estado: EstadoConexion;
  configurado: boolean;
}

const RealtimeContext = createContext<RealtimeValue | null>(null);

async function autorizarCanal(socketId: string, canal: string): Promise<string> {
  const res = await api.post<{ auth: string }>('/broadcasting/auth', { socket_id: socketId, channel_name: canal });
  return res.data.auth;
}

/**
 * Una sola conexión WebSocket por sesión del panel. Se monta dentro del
 * layout protegido: existe solo mientras hay un administrador autenticado y
 * se cierra (olvidando los canales) al salir.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const [cliente] = useState(
    () =>
      new ReverbClient({
        key: env.reverb.key,
        host: env.reverb.host,
        port: env.reverb.port,
        scheme: env.reverb.scheme,
        autorizar: autorizarCanal,
      }),
  );
  const [estado, setEstado] = useState<EstadoConexion>(cliente.estadoActual);

  useEffect(() => {
    const dejar = cliente.alCambiarEstado(setEstado);
    cliente.conectar();
    const alVolverOnline = () => cliente.reintentarAhora();
    window.addEventListener('online', alVolverOnline);
    return () => {
      window.removeEventListener('online', alVolverOnline);
      dejar();
      cliente.reiniciar();
    };
  }, [cliente]);

  return (
    <RealtimeContext.Provider value={{ cliente, estado, configurado: tiempoRealConfigurado }}>
      {children}
    </RealtimeContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useRealtime(): RealtimeValue {
  const valor = useContext(RealtimeContext);
  if (!valor) throw new Error('useRealtime debe usarse dentro de RealtimeProvider');
  return valor;
}

/**
 * Escucha un evento de un canal privado mientras el componente esté montado.
 * `canal` null = no escuchar. El manejador puede cambiar sin resuscribir.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useRealtimeEvent(canal: string | null, evento: string, manejador: (datos: unknown) => void): void {
  const { cliente } = useRealtime();
  const ref = useRef(manejador);
  useEffect(() => {
    ref.current = manejador;
  });
  useEffect(() => {
    if (!canal) return;
    return cliente.escuchar(canal, evento, (datos) => ref.current(datos));
  }, [cliente, canal, evento]);
}

/** Ejecuta `alReconectar` tras cada reconexión, para resincronizar por REST. */
// eslint-disable-next-line react-refresh/only-export-components
export function useOnRealtimeReconnect(alReconectar: () => void): void {
  const { cliente } = useRealtime();
  const ref = useRef(alReconectar);
  useEffect(() => {
    ref.current = alReconectar;
  });
  useEffect(() => cliente.alReconectar(() => ref.current()), [cliente]);
}
