import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { Icon } from '@/components/common/Icon';
import { Avatar, PageHeader } from '@/components/common/misc';
import { Alert, FormErrorSummary } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/ToastProvider';
import { Segmented, SelectField, TextField } from '@/components/forms/Field';
import * as v from '@/components/forms/validacion';
import { MapView, type MarcadorMapa } from '@/components/map/MapView';
import { useApiQuery } from '@/hooks/useApiQuery';
import { useDebounce } from '@/hooks/useDebounce';
import { useNow } from '@/hooks/useNow';
import { useSubmit } from '@/hooks/useSubmit';
import { conductoresService } from '@/services/conductores.service';
import { viajesService } from '@/services/viajes.service';
import { METODOS_PAGO, type Cliente, type Cotizacion, type MetodoPago } from '@/types/api';
import {
  fechaHoraParaInput,
  formatDni,
  formatKm,
  formatMetros,
  formatMinutos,
  formatMonto,
  formatPatente,
  formatPorcentaje,
  formatTelefono,
  nombreCompleto,
} from '@/utils/format';
import { METODO_COTIZACION, METODO_PAGO } from '@/utils/labels';
import { PuntoEditor } from '../components/PuntoEditor';
import { SelectorClienteModal } from '../components/SelectorClienteModal';
import { PUNTO_VACIO, type Punto } from '../punto';

type ModoCliente = 'datos' | 'registrado';
type CampoCliente = 'dni' | 'nombre' | 'apellido' | 'telefono';

const ANTICIPACION_MINIMA_MIN = 60;
const ANTICIPACION_MAXIMA_DIAS = 30;

function claveTrayecto(origen: Punto, destino: Punto, reserva: boolean): string | null {
  if (!origen.coordenada || !destino.coordenada) return null;
  return JSON.stringify([origen.coordenada, destino.coordenada, reserva]);
}

export default function NuevoViajePage() {
  const navigate = useNavigate();
  const toast = useToast();
  const ahora = useNow(1_000);

  // Cliente
  const [modoCliente, setModoCliente] = useState<ModoCliente>('datos');
  const [datosCliente, setDatosCliente] = useState<Record<CampoCliente, string>>({ dni: '', nombre: '', apellido: '', telefono: '' });
  const [clienteRegistrado, setClienteRegistrado] = useState<Cliente | null>(null);
  const [selectorAbierto, setSelectorAbierto] = useState(false);

  // Recorrido
  const [origen, setOrigen] = useState<Punto>(PUNTO_VACIO);
  const [destino, setDestino] = useState<Punto>(PUNTO_VACIO);
  const [puntoActivo, setPuntoActivo] = useState<'origen' | 'destino' | null>('origen');

  // Viaje
  const [reserva, setReserva] = useState(false);
  const [fechaReserva, setFechaReserva] = useState('');
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('efectivo');

  // Cotización (precio calculado por el backend)
  const [cotizacion, setCotizacion] = useState<{ datos: Cotizacion; clave: string } | null>(null);
  const cotizar = useSubmit(viajesService.cotizar);
  const registrar = useSubmit(viajesService.registrarTelefonico);
  const [errores, setErrores] = useState<Record<string, string | undefined>>({});

  const trayecto = claveTrayecto(origen, destino, reserva);
  const vigenteHasta = cotizacion ? Date.parse(cotizacion.datos.vigente_hasta) : 0;
  const cotizacionValida = cotizacion !== null && cotizacion.clave === trayecto && vigenteHasta > ahora;
  const segundosRestantes = cotizacionValida ? Math.max(0, Math.floor((vigenteHasta - ahora) / 1000)) : 0;

  // Conductores disponibles cerca del origen (informativo: el despacho lo hace el backend).
  const origenDebounced = useDebounce(origen.coordenada, 600);
  const cercanos = useApiQuery(
    (signal) => conductoresService.cercanos({ lat: origenDebounced!.lat, lng: origenDebounced!.lng, radio_metros: 10_000, limite: 8 }, signal),
    [origenDebounced?.lat, origenDebounced?.lng],
    { enabled: origenDebounced !== null && !reserva },
  );

  const marcadores = useMemo<MarcadorMapa[]>(() => {
    const lista: MarcadorMapa[] = [];
    if (origen.coordenada) lista.push({ id: 'origen', ...origen.coordenada, tipo: 'origen', titulo: 'Origen' });
    if (destino.coordenada) lista.push({ id: 'destino', ...destino.coordenada, tipo: 'destino', titulo: 'Destino' });
    for (const c of cercanos.data ?? []) {
      if (c.ubicacion_actual) {
        lista.push({ id: `c${c.persona_id}`, ...c.ubicacion_actual, tipo: 'libre', titulo: `${nombreCompleto(c.persona)} · a ${formatMetros(c.distancia_metros)}` });
      }
    }
    return lista;
  }, [origen.coordenada, destino.coordenada, cercanos.data]);

  const alClicMapa = (p: { lat: number; lng: number }) => {
    if (puntoActivo === 'origen') {
      setOrigen((o) => ({ ...o, coordenada: p }));
      setPuntoActivo(destino.coordenada ? null : 'destino');
    } else if (puntoActivo === 'destino') {
      setDestino((d) => ({ ...d, coordenada: p }));
      setPuntoActivo(null);
    }
  };

  const intercambiar = () => {
    setOrigen(destino);
    setDestino(origen);
  };

  const pedirCotizacion = async () => {
    const faltan = {
      origen: origen.coordenada ? undefined : 'Ubicá el origen en el mapa.',
      destino: destino.coordenada ? undefined : 'Ubicá el destino en el mapa.',
    };
    setErrores((e) => ({ ...e, ...faltan }));
    if (!origen.coordenada || !destino.coordenada || !trayecto) return;
    const datos = await cotizar.run(origen.coordenada, destino.coordenada, reserva);
    if (datos) setCotizacion({ datos, clave: trayecto });
  };

  const validar = (): boolean => {
    const e: Record<string, string | undefined> = {};
    if (modoCliente === 'datos') {
      e.dni = v.dni(datosCliente.dni);
      e.nombre = v.requerido(datosCliente.nombre) ?? v.maximo(datosCliente.nombre, 100);
      e.apellido = v.requerido(datosCliente.apellido) ?? v.maximo(datosCliente.apellido, 100);
      e.telefono = v.requerido(datosCliente.telefono) ?? v.telefono(datosCliente.telefono);
    } else if (!clienteRegistrado) {
      e.clienteRegistrado = 'Elegí un cliente registrado.';
    }
    e.origen = origen.coordenada ? undefined : 'Ubicá el origen en el mapa.';
    e.destino = destino.coordenada ? undefined : 'Ubicá el destino en el mapa.';
    if (reserva) {
      const fecha = fechaReserva ? new Date(fechaReserva) : null;
      if (!fecha) e.fecha = 'Elegí la fecha y hora de la reserva.';
      else if (fecha.getTime() < Date.now() + ANTICIPACION_MINIMA_MIN * 60_000)
        e.fecha = `La reserva debe hacerse con al menos ${ANTICIPACION_MINIMA_MIN} minutos de anticipación.`;
      else if (fecha.getTime() > Date.now() + ANTICIPACION_MAXIMA_DIAS * 86_400_000)
        e.fecha = `La reserva no puede superar los ${ANTICIPACION_MAXIMA_DIAS} días.`;
    }
    e.cotizacion = cotizacionValida ? undefined : 'Calculá la tarifa antes de confirmar.';
    setErrores(e);
    return v.sinErrores(e);
  };

  const confirmar = async () => {
    if (!validar() || !cotizacion || !origen.coordenada || !destino.coordenada) return;
    const res = await registrar.run({
      ...(modoCliente === 'registrado' && clienteRegistrado
        ? { cliente_id: clienteRegistrado.persona_id }
        : {
            cliente: {
              dni: datosCliente.dni.trim(),
              nombre: datosCliente.nombre.trim(),
              apellido: datosCliente.apellido.trim(),
              telefono: datosCliente.telefono.trim(),
            },
          }),
      origen: origen.coordenada,
      destino: destino.coordenada,
      direccionOrigen: origen,
      direccionDestino: destino,
      metodo_pago: metodoPago,
      cotizacion_id: cotizacion.datos.cotizacion_id,
      fecha_viaje: reserva ? `${fechaReserva.replace('T', ' ')}:00` : undefined,
    });
    if (res) {
      toast.success(
        reserva ? 'La reserva se despachará automáticamente antes del horario pactado.' : 'El sistema ya está ofreciendo el viaje a los conductores cercanos.',
        res.message,
      );
      navigate(`/viajes/${res.data.id}`, { replace: true });
    }
  };

  // Una cotización vencida o ya usada (409) obliga a cotizar de nuevo.
  const errorRegistro = registrar.error;
  const cotizacionRechazada = errorRegistro && (errorRegistro.status === 409 || errorRegistro.campo('cotizacion_id'));
  const errorCampo = (campo: string) => errorRegistro?.campo(campo);

  const minimoReserva = fechaHoraParaInput(new Date(ahora + (ANTICIPACION_MINIMA_MIN + 1) * 60_000));
  const maximoReserva = fechaHoraParaInput(new Date(ahora + ANTICIPACION_MAXIMA_DIAS * 86_400_000));

  const campoCliente = (campo: CampoCliente, label: string, extra?: Partial<Parameters<typeof TextField>[0]>) => (
    <TextField
      label={label}
      required
      value={datosCliente[campo]}
      onChange={(e) => setDatosCliente((d) => ({ ...d, [campo]: e.target.value }))}
      error={errores[campo] ?? errorCampo(`cliente.${campo}`)}
      {...extra}
    />
  );

  return (
    <>
      <PageHeader
        back={{ to: '/viajes', label: 'Volver a Viajes' }}
        title="Registro manual de viaje"
        subtitle="Pedido telefónico: el precio lo calcula el backend y el viaje se ofrece automáticamente a los conductores cercanos."
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="flex flex-col gap-6 xl:col-span-2">
          {/* Cliente */}
          <Card>
            <CardHeader
              icon="person"
              title="Datos del cliente"
              actions={
                <Segmented<ModoCliente>
                  label="Tipo de cliente"
                  value={modoCliente}
                  onChange={setModoCliente}
                  options={[
                    { value: 'datos', label: 'Cargar datos', icon: 'edit' },
                    { value: 'registrado', label: 'Cliente registrado', icon: 'person_search' },
                  ]}
                />
              }
            />
            <CardBody>
              {modoCliente === 'datos' ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {campoCliente('dni', 'DNI', { mono: true, inputMode: 'numeric', placeholder: 'Ej: 30123456', hint: 'Si el DNI ya está registrado se usa esa ficha (el nombre debe coincidir).' })}
                  {campoCliente('telefono', 'Teléfono', { mono: true, inputMode: 'tel', placeholder: 'Ej: 221 456 7890', maxLength: 30 })}
                  {campoCliente('nombre', 'Nombre', { maxLength: 100 })}
                  {campoCliente('apellido', 'Apellido', { maxLength: 100 })}
                </div>
              ) : clienteRegistrado ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-surface-container-low p-4">
                  <div className="flex items-center gap-3">
                    <Avatar persona={clienteRegistrado.persona} />
                    <div>
                      <p className="font-semibold">{nombreCompleto(clienteRegistrado.persona)}</p>
                      <p className="font-mono text-xs text-on-surface-variant">
                        DNI {formatDni(clienteRegistrado.persona.dni)} · {formatTelefono(clienteRegistrado.persona.telefono)}
                      </p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setSelectorAbierto(true)}>
                    Cambiar
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col items-start gap-2">
                  <Button variant="outline" icon="person_search" onClick={() => setSelectorAbierto(true)}>
                    Elegir cliente
                  </Button>
                  {errores.clienteRegistrado ? <p className="text-xs text-error">{errores.clienteRegistrado}</p> : null}
                  {errorCampo('cliente_id') ? <p className="text-xs text-error">{errorCampo('cliente_id')}</p> : null}
                </div>
              )}
            </CardBody>
          </Card>

          {/* Recorrido */}
          <Card>
            <CardHeader
              icon="route"
              title="Ruta del viaje"
              subtitle="Ubicá origen y destino haciendo clic en el mapa. La dirección escrita se guarda para el conductor."
              actions={
                <Button variant="ghost" size="sm" icon="swap_horiz" onClick={intercambiar} disabled={!origen.coordenada && !destino.coordenada}>
                  Intercambiar
                </Button>
              }
            />
            <CardBody className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <PuntoEditor
                  titulo="Origen"
                  icono="trip_origin"
                  punto={origen}
                  onChange={setOrigen}
                  activo={puntoActivo === 'origen'}
                  onActivar={() => setPuntoActivo(puntoActivo === 'origen' ? null : 'origen')}
                  error={errores.origen ?? errorCampo('origen_lat')}
                />
                <PuntoEditor
                  titulo="Destino"
                  icono="location_on"
                  punto={destino}
                  onChange={setDestino}
                  activo={puntoActivo === 'destino'}
                  onActivar={() => setPuntoActivo(puntoActivo === 'destino' ? null : 'destino')}
                  error={errores.destino ?? errorCampo('destino_lat')}
                  cerca={origen.coordenada ?? undefined}
                />
              </div>
              {puntoActivo ? (
                <p className="flex items-center gap-2 text-sm font-semibold text-primary">
                  <Icon name="ads_click" className="text-[18px]" />
                  Hacé clic en el mapa para ubicar el {puntoActivo}.
                </p>
              ) : null}
              <MapView
                marcadores={marcadores}
                onMapClick={puntoActivo ? alClicMapa : undefined}
                claveEncuadre={`${origen.coordenada?.lat ?? ''}${destino.coordenada?.lat ?? ''}`}
                className="h-80"
                ariaLabel="Mapa para ubicar origen y destino del viaje"
              />
              <p className="text-xs text-on-surface-variant">
                El mapa muestra los puntos elegidos y los conductores disponibles cercanos; no dibuja el recorrido por calles.
              </p>
            </CardBody>
          </Card>

          {/* Tipo y pago */}
          <Card>
            <CardHeader icon="event" title="Horario y forma de pago" />
            <CardBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <span className="text-sm font-semibold text-on-surface-variant">Tipo de viaje</span>
                <Segmented<'inmediato' | 'reserva'>
                  label="Tipo de viaje"
                  value={reserva ? 'reserva' : 'inmediato'}
                  onChange={(valor) => setReserva(valor === 'reserva')}
                  options={[
                    { value: 'inmediato', label: 'Ahora', icon: 'bolt' },
                    { value: 'reserva', label: 'Reserva', icon: 'event' },
                  ]}
                />
              </div>
              <SelectField label="Medio de pago" value={metodoPago} onChange={(e) => setMetodoPago(e.target.value as MetodoPago)} required error={errorCampo('metodo_pago')}>
                {METODOS_PAGO.map((m) => (
                  <option key={m} value={m}>
                    {METODO_PAGO[m]}
                  </option>
                ))}
              </SelectField>
              {reserva ? (
                <TextField
                  label="Fecha y hora de la reserva"
                  type="datetime-local"
                  required
                  min={minimoReserva}
                  max={maximoReserva}
                  value={fechaReserva}
                  onChange={(e) => setFechaReserva(e.target.value)}
                  error={errores.fecha ?? errorCampo('fecha_viaje')}
                  hint={`Entre ${ANTICIPACION_MINIMA_MIN} minutos y ${ANTICIPACION_MAXIMA_DIAS} días desde ahora (hora de Argentina).`}
                  className="sm:col-span-2"
                />
              ) : null}
            </CardBody>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          {/* Cotización */}
          <Card className="xl:sticky xl:top-20">
            <CardHeader icon="calculate" title="Cotización" subtitle="Precio cerrado: el pasajero paga exactamente este importe." />
            <CardBody className="flex flex-col gap-4">
              <Button variant="outline" icon="calculate" onClick={pedirCotizacion} loading={cotizar.pending} disabled={!origen.coordenada || !destino.coordenada}>
                {cotizacion ? 'Volver a calcular' : 'Calcular tarifa'}
              </Button>
              {cotizar.error ? <Alert tipo="error">{cotizar.error.campo('destino_lat') ?? cotizar.error.message}</Alert> : null}
              {cotizacion ? (
                <div className={`rounded-lg border p-4 text-center ${cotizacionValida ? 'border-primary-container/40 bg-primary-fixed/50' : 'border-outline-variant bg-surface-container'}`}>
                  <p className="text-sm text-on-surface-variant">Tarifa {reserva ? 'de la reserva' : 'estimada'}</p>
                  <p className={`font-mono text-3xl font-bold ${cotizacionValida ? 'text-primary' : 'text-on-surface-variant line-through'}`}>
                    {formatMonto(cotizacion.datos.monto)}
                  </p>
                  <dl className="mt-3 grid grid-cols-2 gap-2 text-left text-xs">
                    <dt className="text-on-surface-variant">Base</dt>
                    <dd className="text-right font-mono">{formatMonto(cotizacion.datos.monto_base)}</dd>
                    <dt className="text-on-surface-variant">Recargo</dt>
                    <dd className="text-right font-mono">{formatPorcentaje(cotizacion.datos.recargo.porcentaje)}</dd>
                    <dt className="text-on-surface-variant">Distancia</dt>
                    <dd className="text-right font-mono">{formatKm(cotizacion.datos.distancia_km)}</dd>
                    {cotizacion.datos.duracion_minutos !== null ? (
                      <>
                        <dt className="text-on-surface-variant">Duración</dt>
                        <dd className="text-right font-mono">{formatMinutos(cotizacion.datos.duracion_minutos)}</dd>
                      </>
                    ) : null}
                    <dt className="text-on-surface-variant">Cálculo</dt>
                    <dd className="text-right">{METODO_COTIZACION[cotizacion.datos.metodo] ?? cotizacion.datos.metodo}</dd>
                  </dl>
                  {cotizacion.datos.recargo.motivos.length ? (
                    <p className="mt-2 text-left text-xs text-amber-800">Recargo por: {cotizacion.datos.recargo.motivos.join(', ')}</p>
                  ) : null}
                  <p className={`mt-3 font-mono text-xs ${cotizacionValida ? 'text-on-surface-variant' : 'font-semibold text-error'}`}>
                    {cotizacionValida
                      ? `Vigente por ${Math.floor(segundosRestantes / 60)}:${String(segundosRestantes % 60).padStart(2, '0')}`
                      : cotizacion.clave !== trayecto
                        ? 'Cambió el recorrido: volvé a calcular.'
                        : 'La cotización venció: volvé a calcular.'}
                  </p>
                  {cotizacion.datos.proveedor_mapas === 'ors' ? (
                    <p className="mt-2 text-[10px] text-on-surface-variant">© openrouteservice.org by HeiGIT · Map data © OpenStreetMap contributors</p>
                  ) : null}
                </div>
              ) : null}
              {errores.cotizacion && !cotizacionValida ? <p className="text-xs text-error">{errores.cotizacion}</p> : null}
            </CardBody>
          </Card>

          {/* Asignación */}
          <Card>
            <CardHeader icon="local_taxi" title="Asignación" />
            <CardBody className="flex flex-col gap-3">
              <Alert tipo="info">
                {reserva
                  ? 'Las reservas se despachan automáticamente unos minutos antes del horario pactado.'
                  : 'Al confirmar, el sistema ofrece el viaje a los conductores disponibles más cercanos (30 s por oferta). La API no permite elegir el conductor manualmente.'}
              </Alert>
              {!reserva && origen.coordenada ? (
                cercanos.error ? (
                  <p className="text-xs text-error">{cercanos.error.message}</p>
                ) : cercanos.loading && !cercanos.data ? (
                  <p className="text-sm text-on-surface-variant">Buscando conductores disponibles…</p>
                ) : cercanos.data?.length ? (
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-on-surface-variant">Disponibles a menos de 10 km del origen</p>
                    <ul className="divide-y divide-outline-variant/30 rounded-lg border border-outline-variant/50">
                      {cercanos.data.map((c) => (
                        <li key={c.persona_id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                          <span className="min-w-0 truncate">
                            {nombreCompleto(c.persona)}
                            {c.vehiculo ? <span className="ml-1 font-mono text-xs text-on-surface-variant">{formatPatente(c.vehiculo.patente)}</span> : null}
                          </span>
                          <span className="shrink-0 font-mono text-xs text-on-surface-variant">{formatMetros(c.distancia_metros)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : cercanos.data ? (
                  <Alert tipo="advertencia">No hay conductores disponibles cerca del origen ahora. El viaje igual se registra y el sistema reintenta la búsqueda.</Alert>
                ) : null
              ) : null}
            </CardBody>
          </Card>

          {/* Confirmación */}
          <Card>
            <CardBody className="flex flex-col gap-3">
              {errorRegistro ? (
                cotizacionRechazada ? (
                  <Alert tipo="error" title="La cotización ya no es válida">
                    {errorRegistro.campo('cotizacion_id') ?? errorRegistro.message} Volvé a calcular la tarifa.
                  </Alert>
                ) : (
                  <FormErrorSummary error={errorRegistro} campos={['cliente.dni', 'cliente.nombre', 'cliente.apellido', 'cliente.telefono', 'fecha_viaje', 'metodo_pago', 'origen_lat', 'destino_lat']} />
                )
              ) : null}
              <Button icon="check" onClick={confirmar} loading={registrar.pending} disabled={!cotizacionValida} className="w-full">
                Confirmar y despachar
              </Button>
              {!cotizacionValida ? <p className="text-center text-xs text-on-surface-variant">Calculá una tarifa vigente para confirmar.</p> : null}
            </CardBody>
          </Card>
        </div>
      </div>

      <SelectorClienteModal
        open={selectorAbierto}
        onClose={() => setSelectorAbierto(false)}
        onSelect={(c) => {
          setClienteRegistrado(c);
          setSelectorAbierto(false);
          setErrores((e) => ({ ...e, clienteRegistrado: undefined }));
        }}
      />
    </>
  );
}
