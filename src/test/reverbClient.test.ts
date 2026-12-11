import { describe, expect, it, vi } from 'vitest';
import { ReverbClient } from '@/services/realtime/reverbClient';

class SocketFalso {
  readyState = 1;
  enviados: Array<Record<string, unknown>> = [];
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  onerror: (() => void) | null = null;
  url: string;
  constructor(url: string) {
    this.url = url;
  }
  send(texto: string) {
    this.enviados.push(JSON.parse(texto) as Record<string, unknown>);
  }
  close() {
    this.readyState = 3;
  }
  recibir(mensaje: Record<string, unknown>) {
    this.onmessage?.({ data: JSON.stringify(mensaje) });
  }
}

function crear(autorizar = vi.fn(async () => 'key:firma')) {
  const sockets: SocketFalso[] = [];
  const cliente = new ReverbClient({
    key: 'reverb-key',
    host: 'localhost',
    port: 8080,
    scheme: 'http',
    autorizar,
    crearSocket: (url) => {
      const s = new SocketFalso(url);
      sockets.push(s);
      return s as unknown as WebSocket;
    },
  });
  return { cliente, sockets, autorizar };
}

const esperar = () => new Promise((r) => setTimeout(r, 0));

describe('Cliente de Reverb (protocolo Pusher)', () => {
  it('se conecta a ws://host:puerto/app/{key} y suscribe canales privados con la firma del backend', async () => {
    const { cliente, sockets, autorizar } = crear();
    const recibido = vi.fn();
    cliente.escuchar('admin.despacho', 'ubicacion.actualizada', recibido);
    cliente.conectar();
    expect(sockets[0].url).toMatch(/^ws:\/\/localhost:8080\/app\/reverb-key\?protocol=7/);

    sockets[0].recibir({ event: 'pusher:connection_established', data: JSON.stringify({ socket_id: '123.456', activity_timeout: 30 }) });
    await esperar();
    expect(autorizar).toHaveBeenCalledWith('123.456', 'private-admin.despacho');
    expect(sockets[0].enviados[0]).toEqual({ event: 'pusher:subscribe', data: { channel: 'private-admin.despacho', auth: 'key:firma' } });
    expect(cliente.estadoActual).toBe('conectado');

    const payload = { conductor_id: 26, ubicacion: { lat: -34.9, lng: -57.9 }, viaje_id: null, registrado_en: '2026-11-27T04:00:00.123-03:00' };
    sockets[0].recibir({ event: 'ubicacion.actualizada', channel: 'private-admin.despacho', data: JSON.stringify(payload) });
    expect(recibido).toHaveBeenCalledWith(payload);
    cliente.reiniciar();
  });

  it('deja de escuchar y se desuscribe al limpiar', async () => {
    const { cliente, sockets } = crear();
    cliente.conectar();
    sockets[0].recibir({ event: 'pusher:connection_established', data: JSON.stringify({ socket_id: '1.1' }) });
    const dejar = cliente.escuchar('viaje.7', 'viaje.estado', () => undefined);
    await esperar();
    sockets[0].recibir({ event: 'pusher_internal:subscription_succeeded', channel: 'private-viaje.7' });
    dejar();
    expect(sockets[0].enviados.at(-1)).toEqual({ event: 'pusher:unsubscribe', data: { channel: 'private-viaje.7' } });
    cliente.reiniciar();
  });

  it('responde pings y reconecta tras un corte, avisando para resincronizar', async () => {
    vi.useFakeTimers();
    try {
      const { cliente, sockets } = crear();
      const alReconectar = vi.fn();
      cliente.alReconectar(alReconectar);
      cliente.conectar();
      sockets[0].recibir({ event: 'pusher:connection_established', data: JSON.stringify({ socket_id: '1.1' }) });
      sockets[0].recibir({ event: 'pusher:ping', data: {} });
      expect(sockets[0].enviados.at(-1)).toEqual({ event: 'pusher:pong', data: {} });

      sockets[0].onclose?.({ code: 1006 });
      expect(cliente.estadoActual).toBe('esperando_reintento');
      await vi.advanceTimersByTimeAsync(2_000);
      expect(sockets).toHaveLength(2);
      sockets[1].recibir({ event: 'pusher:connection_established', data: JSON.stringify({ socket_id: '2.2' }) });
      expect(alReconectar).toHaveBeenCalledTimes(1);
      cliente.reiniciar();
    } finally {
      vi.useRealTimers();
    }
  });

  it('sin configuración (key/host vacíos) no intenta conectarse', () => {
    const crearSocket = vi.fn();
    const cliente = new ReverbClient({ key: '', host: '', port: 8080, scheme: 'http', autorizar: async () => '', crearSocket });
    cliente.conectar();
    expect(crearSocket).not.toHaveBeenCalled();
    expect(cliente.configurado).toBe(false);
  });
});
