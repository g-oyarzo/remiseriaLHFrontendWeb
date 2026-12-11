/**
 * Cliente mínimo del protocolo Pusher (v7) para Laravel Reverb, adaptado del
 * cliente de la app móvil (src/services/realtime/reverbClient.ts) para el
 * WebSocket del navegador. Evita sumar laravel-echo + pusher-js.
 *
 * - Canales privados autorizados con POST /api/v1/broadcasting/auth y el
 *   mismo token Bearer de la API.
 * - Solo recibe eventos: los eventos de cliente (`client-*`) están
 *   deshabilitados en el backend.
 * - Reconexión con espera exponencial; tras reconectar avisa para que las
 *   pantallas resincronicen por REST (el backend no reenvía eventos perdidos).
 */

export type EstadoConexion = 'desconectado' | 'conectando' | 'conectado' | 'esperando_reintento';

export type ManejadorEvento = (datos: unknown) => void;

export interface OpcionesReverb {
  key: string;
  host: string;
  port: number;
  scheme: 'http' | 'https';
  /** Firma de un canal privado (POST /broadcasting/auth → { auth }). */
  autorizar: (socketId: string, canal: string) => Promise<string>;
  /** Fábrica inyectable para las pruebas. */
  crearSocket?: (url: string) => WebSocket;
  reintentoBaseMs?: number;
  reintentoMaximoMs?: number;
}

interface Canal {
  nombre: string;
  manejadores: Map<string, Set<ManejadorEvento>>;
  suscripto: boolean;
  generacion: number;
}

interface MensajePusher {
  event?: string;
  channel?: string;
  data?: unknown;
}

// 4000-4099: errores que no se resuelven reintentando (app inexistente, etc.).
const CODIGOS_SIN_REINTENTO = new Set([4000, 4001, 4003, 4009]);

export class ReverbClient {
  private socket: WebSocket | null = null;
  private socketId: string | null = null;
  private estado: EstadoConexion = 'desconectado';
  private readonly canales = new Map<string, Canal>();
  private readonly oyentesEstado = new Set<(estado: EstadoConexion) => void>();
  private readonly oyentesReconexion = new Set<() => void>();
  private intentos = 0;
  private temporizadorReintento: ReturnType<typeof setTimeout> | null = null;
  private temporizadorActividad: ReturnType<typeof setTimeout> | null = null;
  private temporizadorPong: ReturnType<typeof setTimeout> | null = null;
  private tiempoActividadMs = 30_000;
  private deseaConexion = false;
  private yaConectoAntes = false;

  private readonly opciones: OpcionesReverb;

  constructor(opciones: OpcionesReverb) {
    this.opciones = opciones;
  }

  get estadoActual(): EstadoConexion {
    return this.estado;
  }

  get configurado(): boolean {
    return Boolean(this.opciones.key && this.opciones.host);
  }

  conectar(): void {
    this.deseaConexion = true;
    if (!this.configurado) return;
    if (this.socket || this.estado === 'conectando') return;
    this.limpiarReintento();
    this.cambiarEstado('conectando');

    const protocolo = this.opciones.scheme === 'https' ? 'wss' : 'ws';
    const url = `${protocolo}://${this.opciones.host}:${this.opciones.port}/app/${encodeURIComponent(
      this.opciones.key,
    )}?protocol=7&client=remiserialh-web&version=1.0.0&flash=false`;

    let socket: WebSocket;
    try {
      socket = this.opciones.crearSocket ? this.opciones.crearSocket(url) : new WebSocket(url);
    } catch {
      this.programarReintento();
      return;
    }
    this.socket = socket;
    socket.onmessage = (evento: MessageEvent) => this.alRecibir(String(evento.data));
    socket.onclose = (evento: CloseEvent) => this.alCerrar(socket, evento.code ?? 1006);
    socket.onerror = () => {
      // El navegador emite `error` y luego `close`: la reconexión se decide en onclose.
    };
  }

  desconectar(): void {
    this.deseaConexion = false;
    this.limpiarReintento();
    this.limpiarActividad();
    const socket = this.socket;
    this.socket = null;
    this.socketId = null;
    for (const canal of this.canales.values()) canal.suscripto = false;
    if (socket) {
      socket.onclose = null;
      socket.onmessage = null;
      try {
        socket.close();
      } catch {
        /* ya cerrado */
      }
    }
    this.cambiarEstado('desconectado');
  }

  /** Cierra la conexión y olvida todos los canales (cierre de sesión). */
  reiniciar(): void {
    this.desconectar();
    this.canales.clear();
    this.yaConectoAntes = false;
    this.intentos = 0;
  }

  /**
   * Escucha un evento de un canal privado. El nombre va sin prefijo:
   * `admin.despacho` se suscribe como `private-admin.despacho`.
   * Devuelve la función para dejar de escuchar.
   */
  escuchar(canalPrivado: string, evento: string, manejador: ManejadorEvento): () => void {
    const nombre = `private-${canalPrivado}`;
    let canal = this.canales.get(nombre);
    if (!canal) {
      canal = { nombre, manejadores: new Map(), suscripto: false, generacion: 0 };
      this.canales.set(nombre, canal);
      if (this.socketId) void this.suscribir(canal);
    }
    let manejadores = canal.manejadores.get(evento);
    if (!manejadores) {
      manejadores = new Set();
      canal.manejadores.set(evento, manejadores);
    }
    manejadores.add(manejador);

    return () => {
      const actual = this.canales.get(nombre);
      if (!actual) return;
      actual.manejadores.get(evento)?.delete(manejador);
      if (actual.manejadores.get(evento)?.size === 0) actual.manejadores.delete(evento);
      if (actual.manejadores.size === 0) {
        this.canales.delete(nombre);
        if (actual.suscripto) this.enviar({ event: 'pusher:unsubscribe', data: { channel: nombre } });
      }
    };
  }

  alCambiarEstado(oyente: (estado: EstadoConexion) => void): () => void {
    this.oyentesEstado.add(oyente);
    return () => {
      this.oyentesEstado.delete(oyente);
    };
  }

  /** Se llama después de cada reconexión (no en la primera conexión). */
  alReconectar(oyente: () => void): () => void {
    this.oyentesReconexion.add(oyente);
    return () => {
      this.oyentesReconexion.delete(oyente);
    };
  }

  reintentarAhora(): void {
    if (!this.deseaConexion) return;
    if (this.estado === 'esperando_reintento' || this.estado === 'desconectado') {
      this.intentos = 0;
      this.limpiarReintento();
      this.conectar();
    }
  }

  /* ----------------------------- interno ----------------------------- */

  private cambiarEstado(estado: EstadoConexion): void {
    if (this.estado === estado) return;
    this.estado = estado;
    for (const oyente of [...this.oyentesEstado]) oyente(estado);
  }

  private enviar(mensaje: Record<string, unknown>): void {
    if (this.socket && this.socket.readyState === 1) {
      this.socket.send(JSON.stringify(mensaje));
    }
  }

  private alRecibir(texto: string): void {
    let mensaje: MensajePusher;
    try {
      mensaje = JSON.parse(texto) as MensajePusher;
    } catch {
      return;
    }
    this.programarActividad();

    let datos: unknown = mensaje.data;
    if (typeof datos === 'string') {
      try {
        datos = JSON.parse(datos);
      } catch {
        /* datos no JSON: se entregan tal cual */
      }
    }

    switch (mensaje.event) {
      case 'pusher:connection_established': {
        const info = (datos ?? {}) as { socket_id?: string; activity_timeout?: number };
        this.socketId = info.socket_id ?? null;
        if (info.activity_timeout) this.tiempoActividadMs = Math.max(10, info.activity_timeout) * 1000;
        this.intentos = 0;
        this.cambiarEstado('conectado');
        for (const canal of this.canales.values()) void this.suscribir(canal);
        if (this.yaConectoAntes) for (const oyente of [...this.oyentesReconexion]) oyente();
        this.yaConectoAntes = true;
        return;
      }
      case 'pusher:ping':
        this.enviar({ event: 'pusher:pong', data: {} });
        return;
      case 'pusher:pong':
        if (this.temporizadorPong) clearTimeout(this.temporizadorPong);
        this.temporizadorPong = null;
        return;
      case 'pusher_internal:subscription_succeeded': {
        const canal = mensaje.channel ? this.canales.get(mensaje.channel) : undefined;
        if (canal) canal.suscripto = true;
        return;
      }
      case 'pusher:error':
      case 'pusher:subscription_error':
        return;
      default:
        break;
    }

    if (!mensaje.channel || !mensaje.event) return;
    const manejadores = this.canales.get(mensaje.channel)?.manejadores.get(mensaje.event);
    if (!manejadores) return;
    for (const manejador of [...manejadores]) {
      try {
        manejador(datos);
      } catch {
        /* un manejador con error no corta a los demás */
      }
    }
  }

  private async suscribir(canal: Canal): Promise<void> {
    const socketId = this.socketId;
    if (!socketId) return;
    canal.generacion += 1;
    const generacion = canal.generacion;
    try {
      const firma = await this.opciones.autorizar(socketId, canal.nombre);
      if (this.socketId !== socketId || this.canales.get(canal.nombre) !== canal || canal.generacion !== generacion) {
        return;
      }
      this.enviar({ event: 'pusher:subscribe', data: { channel: canal.nombre, auth: firma } });
    } catch {
      // 403: sin permiso para el canal. La pantalla sigue funcionando con datos REST.
    }
  }

  private alCerrar(socket: WebSocket, codigo: number): void {
    if (socket !== this.socket) return;
    this.socket = null;
    this.socketId = null;
    this.limpiarActividad();
    for (const canal of this.canales.values()) canal.suscripto = false;

    if (!this.deseaConexion || CODIGOS_SIN_REINTENTO.has(codigo)) {
      this.cambiarEstado('desconectado');
      return;
    }
    this.programarReintento();
  }

  private programarReintento(): void {
    this.limpiarReintento();
    const base = this.opciones.reintentoBaseMs ?? 1_000;
    const maximo = this.opciones.reintentoMaximoMs ?? 30_000;
    const espera = Math.min(maximo, base * 2 ** this.intentos) * (0.8 + Math.random() * 0.4);
    this.intentos += 1;
    this.cambiarEstado('esperando_reintento');
    this.temporizadorReintento = setTimeout(() => {
      this.temporizadorReintento = null;
      this.conectar();
    }, espera);
  }

  private limpiarReintento(): void {
    if (this.temporizadorReintento) clearTimeout(this.temporizadorReintento);
    this.temporizadorReintento = null;
  }

  private programarActividad(): void {
    this.limpiarActividad();
    this.temporizadorActividad = setTimeout(() => {
      this.enviar({ event: 'pusher:ping', data: {} });
      this.temporizadorPong = setTimeout(() => {
        const socket = this.socket;
        if (!socket) return;
        socket.onclose = null;
        try {
          socket.close();
        } catch {
          /* ya cerrado */
        }
        this.alCerrar(socket, 1006);
      }, 15_000);
    }, this.tiempoActividadMs);
  }

  private limpiarActividad(): void {
    if (this.temporizadorActividad) clearTimeout(this.temporizadorActividad);
    if (this.temporizadorPong) clearTimeout(this.temporizadorPong);
    this.temporizadorActividad = null;
    this.temporizadorPong = null;
  }
}
