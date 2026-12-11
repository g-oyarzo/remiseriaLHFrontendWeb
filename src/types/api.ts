/**
 * Tipos de las respuestas reales de la API de Remisería LH (Laravel).
 * Fuente: controladores, modelos y Resources de app/ en el backend, y
 * respuestas verificadas contra la API local.
 *
 * Convenciones del backend:
 * - Montos: strings con dos decimales ("3250.50").
 * - Fechas: ISO 8601 (los modelos las serializan en UTC, con "Z").
 * - Coordenadas: { lat, lng }.
 */

export type Monto = string;
export type FechaISO = string;

export interface Coordenada {
  lat: number;
  lng: number;
}

/** Formato de paginación de Laravel (LengthAwarePaginator). */
export interface Paginado<T> {
  current_page: number;
  data: T[];
  from: number | null;
  to: number | null;
  last_page: number;
  per_page: number;
  total: number;
}

export interface ConData<T> {
  data: T;
}

export interface ConMensaje<T> {
  message: string;
  data: T;
}

/* ------------------------------------------------------------------ */
/* Enums (app/Enums)                                                    */
/* ------------------------------------------------------------------ */

export const ESTADOS_VIAJE = ['reservado', 'solicitado', 'aceptado', 'en_curso', 'finalizado', 'cancelado'] as const;
export type EstadoViaje = (typeof ESTADOS_VIAJE)[number];

export const TIPOS_VIAJE = ['actual', 'programado'] as const;
export type TipoViaje = (typeof TIPOS_VIAJE)[number];

export const METODOS_PAGO = ['efectivo', 'tarjetaDebito', 'tarjetaCredito', 'qr'] as const;
export type MetodoPago = (typeof METODOS_PAGO)[number];

export const ESTADOS_PAGO = ['pendiente', 'confirmado', 'rechazado', 'reintegrado'] as const;
export type EstadoPago = (typeof ESTADOS_PAGO)[number];

export const ESTADOS_CONDUCTOR = ['activo', 'eliminado'] as const;
export type EstadoConductor = (typeof ESTADOS_CONDUCTOR)[number];

export const ESTADOS_VEHICULO = ['operando', 'fueraDeServicio', 'enReparacion'] as const;
export type EstadoVehiculo = (typeof ESTADOS_VEHICULO)[number];

export type RolCuenta = 'cliente' | 'conductor' | 'administrador';
export type MetodoCotizacion = 'mapa' | 'zona' | 'estimacion_lineal';

/* ------------------------------------------------------------------ */
/* Personas y cuentas                                                   */
/* ------------------------------------------------------------------ */

export interface Persona {
  id: number;
  dni: string;
  nombre: string;
  apellido: string;
  telefono: string | null;
  created_at?: FechaISO;
  updated_at?: FechaISO;
}

/** Cuenta anidada en persona.cuenta (listados de administración). */
export interface CuentaPersona {
  id: number;
  persona_id: number;
  email: string;
  rol: RolCuenta;
  email_verified_at: FechaISO | null;
  created_at: FechaISO;
  updated_at: FechaISO;
}

export interface PersonaConCuenta extends Persona {
  cuenta: CuentaPersona | null;
}

/* ------------------------------------------------------------------ */
/* Flota                                                                */
/* ------------------------------------------------------------------ */

export interface Marca {
  id: number;
  nombre: string;
}

export interface Vehiculo {
  id: number;
  marca_id: number;
  modelo: string;
  patente: string;
  color: string;
  anio: number;
  estado: EstadoVehiculo;
  created_at: FechaISO;
  updated_at: FechaISO;
  marca?: Marca | null;
}

export interface Conductor {
  persona_id: number;
  cuil: string;
  fecha_nacimiento: FechaISO;
  domicilio_localidad: string;
  domicilio_calle: string;
  domicilio_numero: string;
  foto: string | null;
  calificacion: string | null;
  estado: EstadoConductor;
  en_servicio: boolean;
  ubicacion_actual: Coordenada | null;
  ubicacion_actualizada_en: FechaISO | null;
  vehiculo_id: number | null;
  created_at: FechaISO;
  updated_at: FechaISO;
  persona: PersonaConCuenta;
  vehiculo: Vehiculo | null;
}

export interface ConductorDetalle extends Conductor {
  /** Últimos 5 viajes (sin relaciones). */
  viajes: ViajeBase[];
}

export interface ConductorCercano extends Omit<Conductor, 'persona'> {
  persona: Persona;
  distancia_metros: number;
}

export interface VehiculoDetalle extends Vehiculo {
  conductores: Array<Omit<Conductor, 'persona' | 'vehiculo'> & { persona: Persona }>;
}

/* ------------------------------------------------------------------ */
/* Clientes                                                             */
/* ------------------------------------------------------------------ */

export interface Cliente {
  persona_id: number;
  created_at: FechaISO;
  updated_at: FechaISO;
  persona: PersonaConCuenta;
}

export interface ClienteDetalle extends Cliente {
  viajes: ViajeBase[];
}

/* ------------------------------------------------------------------ */
/* Tarifas                                                              */
/* ------------------------------------------------------------------ */

export interface Tarifa {
  id: number;
  precio_base: Monto;
  precio_por_km: Monto;
  demanda_umbral_ratio: string | null;
  demanda_recargo_pct: string | null;
  lluvia_umbral_mm: string | null;
  lluvia_recargo_pct: string | null;
  recargo_maximo_pct: string | null;
  zona: string | null;
  activa: boolean;
  vigente_desde: FechaISO;
  vigente_hasta: FechaISO | null;
  creada_por_persona_id: number | null;
  created_at: FechaISO;
  updated_at: FechaISO;
}

export interface ZonaTarifaria {
  id: number;
  nombre: string;
  distancia_max_km: string;
  monto: Monto;
  activa: boolean;
  actualizada_por_persona_id: number | null;
  created_at: FechaISO;
  updated_at: FechaISO;
}

/* ------------------------------------------------------------------ */
/* Pagos y comprobantes                                                 */
/* ------------------------------------------------------------------ */

export interface EntradaHistorialPago {
  accion: string;
  estado: EstadoPago | null;
  metodo_pago: MetodoPago | null;
  monto: Monto | null;
  referencia_externa: string | null;
  persona_id: number | null;
  en: FechaISO;
  mp_payment_id?: string | number;
  [extra: string]: unknown;
}

/** Pago completo (vista de administrador). */
export interface Pago {
  id: number;
  viaje_id: number;
  metodo_pago: MetodoPago;
  monto: Monto;
  referencia_externa: string | null;
  proveedor: string | null;
  preferencia_id: string | null;
  enlace_pago: string | null;
  preferencia_expira_en: FechaISO | null;
  mp_orden_id: string | null;
  estado: EstadoPago;
  registrado_por_persona_id: number | null;
  conciliado_por_persona_id: number | null;
  conciliado_en: FechaISO | null;
  observacion: string | null;
  historial: EntradaHistorialPago[] | null;
  fecha_pago: FechaISO | null;
  created_at: FechaISO;
  updated_at: FechaISO;
}

export interface PagoConComprobante extends Pago {
  comprobante_url: string | null;
}

export interface Comprobante {
  id: number;
  numero: string;
  pago_id: number;
  viaje_id: number;
  total: Monto;
  metodo_pago: MetodoPago;
  cliente_nombre: string;
  conductor_nombre: string | null;
  emitido_en: FechaISO;
  sha256: string;
  created_at: FechaISO;
  updated_at: FechaISO;
}

export interface EnlaceMercadoPago {
  pago_id: number;
  viaje_id: number;
  monto: Monto;
  moneda: 'ARS';
  estado: EstadoPago;
  enlace_pago: string | null;
  vigente_hasta: FechaISO | null;
}

export interface ConfiguracionMercadoPago {
  habilitado: boolean;
  public_key: string | null;
  tarjetas_guardadas: boolean;
  pagos_automaticos: boolean;
  consentimiento_version: string;
}

/* ------------------------------------------------------------------ */
/* Viajes                                                               */
/* ------------------------------------------------------------------ */

export interface DetalleRecargo {
  porcentaje: string;
  demanda_porcentaje?: string;
  clima_porcentaje?: string;
  ratio_demanda?: number | null;
  precipitacion_mm?: number | null;
  motivos: string[];
}

/** Atributos propios del viaje (sin relaciones). */
export interface ViajeBase {
  id: number;
  cliente_id: number;
  conductor_id: number | null;
  vehiculo_id: number | null;
  tarifa_id: number | null;
  origen: Coordenada | null;
  destino: Coordenada | null;
  origen_localidad: string | null;
  origen_calle: string | null;
  origen_numero: string | null;
  destino_localidad: string | null;
  destino_calle: string | null;
  destino_numero: string | null;
  estado: EstadoViaje;
  tipo: TipoViaje;
  metodo_pago: MetodoPago | null;
  canal: string | null;
  registrado_por_persona_id: number | null;
  costo: Monto | null;
  monto_base_cotizado: Monto | null;
  recargo_dinamico_pct: string | null;
  recargo_dinamico_detalle: DetalleRecargo | null;
  precio_base_aplicado: Monto | null;
  precio_por_km_aplicado: Monto | null;
  distancia_estimada_km: number | null;
  duracion_estimada_min: number | null;
  metodo_cotizacion: MetodoCotizacion | null;
  zona_tarifaria_id: number | null;
  calificacion: number | null;
  fecha_viaje: FechaISO;
  despachado_en: FechaISO | null;
  busqueda_agotada_en: FechaISO | null;
  iniciado_en: FechaISO | null;
  distancia_recorrida_metros: number | null;
  puntos_seguimiento?: number | null;
  finalizado_en: FechaISO | null;
  distancia_final_km: number | null;
  duracion_final_min: number | null;
  costo_final: Monto | null;
  costo_final_origen: string | null;
  distancia_al_destino_metros: number | null;
  created_at: FechaISO;
  updated_at: FechaISO;
}

export interface Mensaje {
  id: number;
  viaje_id: number;
  emisor_persona_id: number;
  receptor_persona_id: number;
  contenido: string;
  leido: boolean;
  created_at: FechaISO;
  updated_at: FechaISO;
}

/** Viaje serializado por ViajeResource para un administrador. */
export interface Viaje extends ViajeBase {
  cliente?: (Omit<Cliente, 'persona'> & { persona?: Persona }) | null;
  conductor?: (Omit<Conductor, 'persona' | 'vehiculo'> & { persona?: Persona }) | null;
  vehiculo?: (Vehiculo & { marca: Marca | null }) | null;
  tarifa?: Tarifa | null;
  pago?: Pago | null;
  mensajes?: Mensaje[];
}

export interface Cotizacion {
  cotizacion_id: string;
  vigente_hasta: FechaISO;
  monto: Monto;
  monto_base: Monto;
  recargo: DetalleRecargo;
  distancia_km: number | null;
  duracion_minutos: number | null;
  metodo: MetodoCotizacion;
  tarifa: { id: number | null; precio_base: Monto | null; precio_por_km: Monto | null };
  zona_tarifaria_id: number | null;
  proveedor_mapas: 'ors' | 'google' | 'osrm' | null;
}

/* ------------------------------------------------------------------ */
/* Reportes                                                             */
/* ------------------------------------------------------------------ */

export interface FiltrosReporte {
  fecha_desde?: string;
  fecha_hasta?: string;
  conductor_dni?: string;
  estado?: EstadoViaje | '';
}

export interface Estadisticas {
  filtros: {
    fecha_desde: string;
    fecha_hasta: string;
    conductor_dni: string | null;
    estado: EstadoViaje | null;
  };
  total_viajes: number;
  por_estado: Record<EstadoViaje, number>;
  viajes_finalizados: number;
  viajes_cancelados: number;
  facturacion: Monto;
  pagos_confirmados: number;
  cobros_pendientes: Monto;
  reintegros: Monto;
  ticket_promedio: Monto | null;
  distancia_total_km: number;
}
