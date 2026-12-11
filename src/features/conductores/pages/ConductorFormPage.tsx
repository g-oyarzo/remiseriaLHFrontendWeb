import { useState, type SubmitEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { PageHeader, Skeleton } from '@/components/common/misc';
import { Alert, ErrorState, FormErrorSummary } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/ToastProvider';
import { Segmented, SelectField, TextField } from '@/components/forms/Field';
import * as val from '@/components/forms/validacion';
import { useApiQuery } from '@/hooks/useApiQuery';
import { useSubmit } from '@/hooks/useSubmit';
import { conductoresService, type DatosConductor } from '@/services/conductores.service';
import { marcasService, vehiculosService } from '@/services/flota.service';
import type { ConductorDetalle } from '@/types/api';
import { fechaParaInput, formatPatente } from '@/utils/format';

type ModoVehiculo = 'ninguno' | 'existente' | 'datos';

interface Formulario {
  nombre: string;
  apellido: string;
  dni: string;
  cuil: string;
  fecha_nacimiento: string;
  telefono: string;
  email: string;
  password: string;
  domicilio_localidad: string;
  domicilio_calle: string;
  domicilio_numero: string;
  vehiculo_id: string;
  marca_id: string;
  modelo: string;
  patente: string;
  color: string;
  anio: string;
}

const VACIO: Formulario = {
  nombre: '',
  apellido: '',
  dni: '',
  cuil: '',
  fecha_nacimiento: '',
  telefono: '',
  email: '',
  password: '',
  domicilio_localidad: '',
  domicilio_calle: '',
  domicilio_numero: '',
  vehiculo_id: '',
  marca_id: '',
  modelo: '',
  patente: '',
  color: '',
  anio: '',
};

function desdeConductor(c: ConductorDetalle): Formulario {
  return {
    nombre: c.persona.nombre,
    apellido: c.persona.apellido,
    dni: c.persona.dni,
    cuil: c.cuil,
    fecha_nacimiento: fechaParaInput(c.fecha_nacimiento),
    telefono: c.persona.telefono ?? '',
    email: c.persona.cuenta?.email ?? '',
    password: '',
    domicilio_localidad: c.domicilio_localidad,
    domicilio_calle: c.domicilio_calle,
    domicilio_numero: c.domicilio_numero,
    vehiculo_id: c.vehiculo_id ? String(c.vehiculo_id) : '',
    marca_id: c.vehiculo ? String(c.vehiculo.marca_id) : '',
    modelo: c.vehiculo?.modelo ?? '',
    patente: c.vehiculo?.patente ?? '',
    color: c.vehiculo?.color ?? '',
    anio: c.vehiculo ? String(c.vehiculo.anio) : '',
  };
}

const ANIO_MAXIMO = new Date().getFullYear() + 1;

export default function ConductorFormPage() {
  const { id } = useParams();
  const edicion = id !== undefined;
  const conductorId = Number(id);

  const conductor = useApiQuery((signal) => conductoresService.obtener(conductorId, signal), [conductorId], { enabled: edicion });

  if (edicion && conductor.error && !conductor.data) {
    return (
      <>
        <PageHeader title="Editar conductor" back={{ to: '/conductores', label: 'Volver a Conductores' }} />
        <Card>
          <ErrorState error={conductor.error} onRetry={conductor.reload} />
        </Card>
      </>
    );
  }
  if (edicion && !conductor.data) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }
  // El formulario se monta con los datos ya cargados (estado inicial correcto).
  return <FormularioConductor key={conductor.data?.persona_id ?? 'nuevo'} existente={conductor.data ?? null} />;
}

function FormularioConductor({ existente }: { existente: ConductorDetalle | null }) {
  const navigate = useNavigate();
  const toast = useToast();
  const edicion = existente !== null;
  const [f, setF] = useState<Formulario>(() => (existente ? desdeConductor(existente) : VACIO));
  const [modo, setModo] = useState<ModoVehiculo>(() => (existente?.vehiculo_id ? 'existente' : 'ninguno'));
  const [errores, setErrores] = useState<Partial<Record<keyof Formulario, string>>>({});

  const marcas = useApiQuery((signal) => marcasService.listar(signal), []);
  const vehiculos = useApiQuery((signal) => vehiculosService.todos(signal), [], { enabled: modo === 'existente' });

  const guardar = useSubmit((datos: DatosConductor) =>
    existente ? conductoresService.actualizar(existente.persona_id, datos) : conductoresService.crear(datos),
  );

  const set = (campo: keyof Formulario) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [campo]: e.target.value }));
  const err = (campo: keyof Formulario, claveApi: string = campo) => errores[campo] ?? guardar.error?.campo(claveApi);

  const validar = (): boolean => {
    const e: Partial<Record<keyof Formulario, string>> = {
      nombre: val.requerido(f.nombre) ?? val.maximo(f.nombre, 100),
      apellido: val.requerido(f.apellido) ?? val.maximo(f.apellido, 100),
      dni: val.requerido(f.dni) ?? val.maximo(f.dni, 15),
      cuil: val.requerido(f.cuil) ?? (/^\d{2}-?\d{8}-?\d$/.test(f.cuil.trim()) ? undefined : 'Ingresá un CUIL válido (11 dígitos).'),
      fecha_nacimiento: val.edadMinima(f.fecha_nacimiento, 18),
      telefono: f.telefono.trim() ? val.maximo(f.telefono, 30) : undefined,
      email: val.requerido(f.email) ?? val.email(f.email),
      password: edicion && !f.password ? undefined : f.password.length < 8 ? 'La contraseña debe tener al menos 8 caracteres.' : undefined,
      domicilio_localidad: val.requerido(f.domicilio_localidad) ?? val.maximo(f.domicilio_localidad, 100),
      domicilio_calle: val.requerido(f.domicilio_calle) ?? val.maximo(f.domicilio_calle, 100),
      domicilio_numero: val.requerido(f.domicilio_numero) ?? val.maximo(f.domicilio_numero, 15),
    };
    if (modo === 'existente') e.vehiculo_id = f.vehiculo_id ? undefined : 'Elegí un vehículo.';
    if (modo === 'datos') {
      const anio = Number(f.anio);
      e.marca_id = f.marca_id ? undefined : 'Elegí la marca.';
      e.modelo = val.requerido(f.modelo) ?? val.maximo(f.modelo, 60);
      e.patente = val.requerido(f.patente) ?? val.maximo(f.patente, 10);
      e.color = val.requerido(f.color) ?? val.maximo(f.color, 30);
      e.anio = Number.isInteger(anio) && anio >= 1900 && anio <= ANIO_MAXIMO ? undefined : `Ingresá un año entre 1900 y ${ANIO_MAXIMO}.`;
    }
    setErrores(e);
    return val.sinErrores(e);
  };

  const enviar = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!validar()) {
      toast.error('Revisá los campos marcados.');
      return;
    }
    const datos: DatosConductor = {
      dni: f.dni.trim(),
      nombre: f.nombre.trim(),
      apellido: f.apellido.trim(),
      telefono: f.telefono.trim() || null,
      email: f.email.trim(),
      cuil: f.cuil.trim(),
      fecha_nacimiento: f.fecha_nacimiento,
      domicilio_localidad: f.domicilio_localidad.trim(),
      domicilio_calle: f.domicilio_calle.trim(),
      domicilio_numero: f.domicilio_numero.trim(),
      ...(f.password ? { password: f.password } : {}),
      ...(modo === 'existente' ? { vehiculo_id: Number(f.vehiculo_id) } : {}),
      ...(modo === 'ninguno' ? { vehiculo_id: null } : {}),
      ...(modo === 'datos'
        ? {
            vehiculo: {
              marca_id: Number(f.marca_id),
              modelo: f.modelo.trim(),
              patente: f.patente.trim().toUpperCase().replace(/\s+/g, ''),
              color: f.color.trim(),
              anio: Number(f.anio),
            },
          }
        : {}),
    };
    const res = await guardar.run(datos);
    if (res) {
      toast.success(res.message);
      navigate(`/conductores/${res.data.persona_id}`, { replace: true });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const dadoDeBaja = existente?.estado === 'eliminado';
  const camposConocidos = [
    ...Object.keys(VACIO),
    'vehiculo.marca_id',
    'vehiculo.modelo',
    'vehiculo.patente',
    'vehiculo.color',
    'vehiculo.anio',
  ];

  return (
    <>
      <PageHeader
        back={{ to: existente ? `/conductores/${existente.persona_id}` : '/conductores', label: existente ? 'Volver al conductor' : 'Volver a Conductores' }}
        title={existente ? 'Editar conductor' : 'Registrar conductor'}
        subtitle={existente ? 'Se reemplazan todos los datos del legajo con los del formulario.' : 'Se crea el legajo y la cuenta con la que el conductor ingresa a la app.'}
      />

      <form onSubmit={enviar} noValidate className="flex flex-col gap-6">
        {dadoDeBaja ? <Alert tipo="advertencia">Este conductor está dado de baja: reactivalo antes de modificar sus datos.</Alert> : null}
        {guardar.error ? <FormErrorSummary error={guardar.error} campos={camposConocidos} /> : null}

        <Card>
          <CardHeader icon="badge" title="Datos personales" />
          <CardBody className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <TextField label="Nombre" required value={f.nombre} onChange={set('nombre')} error={err('nombre')} maxLength={100} autoComplete="off" />
            <TextField label="Apellido" required value={f.apellido} onChange={set('apellido')} error={err('apellido')} maxLength={100} autoComplete="off" />
            <TextField label="DNI" required mono inputMode="numeric" value={f.dni} onChange={set('dni')} error={err('dni')} maxLength={15} />
            <TextField label="CUIL" required mono value={f.cuil} onChange={set('cuil')} error={err('cuil')} maxLength={15} placeholder="20-30123456-7" />
            <TextField
              label="Fecha de nacimiento"
              required
              type="date"
              value={f.fecha_nacimiento}
              onChange={set('fecha_nacimiento')}
              error={err('fecha_nacimiento')}
              hint="Debe ser mayor de 18 años."
            />
            <TextField label="Teléfono" mono inputMode="tel" value={f.telefono} onChange={set('telefono')} error={err('telefono')} maxLength={30} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader icon="home" title="Domicilio" />
          <CardBody className="grid grid-cols-1 gap-4 md:grid-cols-[2fr_1fr_2fr]">
            <TextField label="Calle" required value={f.domicilio_calle} onChange={set('domicilio_calle')} error={err('domicilio_calle')} maxLength={100} />
            <TextField label="Número" required mono value={f.domicilio_numero} onChange={set('domicilio_numero')} error={err('domicilio_numero')} maxLength={15} />
            <TextField label="Localidad" required value={f.domicilio_localidad} onChange={set('domicilio_localidad')} error={err('domicilio_localidad')} maxLength={100} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader icon="key" title="Cuenta de acceso a la app" subtitle="Cambiar el correo o la contraseña cierra las sesiones abiertas del conductor." />
          <CardBody className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <TextField label="Correo electrónico" required type="email" value={f.email} onChange={set('email')} error={err('email')} maxLength={255} autoComplete="off" />
            <TextField
              label={edicion ? 'Nueva contraseña' : 'Contraseña'}
              required={!edicion}
              type="password"
              value={f.password}
              onChange={set('password')}
              error={err('password')}
              autoComplete="new-password"
              hint={edicion ? 'Dejala vacía para mantener la actual. Mínimo 8 caracteres.' : 'Mínimo 8 caracteres. Comunicásela al conductor por un medio seguro.'}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            icon="directions_car"
            title="Vehículo"
            actions={
              <Segmented<ModoVehiculo>
                label="Vehículo del conductor"
                value={modo}
                onChange={setModo}
                options={[
                  { value: 'ninguno', label: 'Sin vehículo' },
                  { value: 'existente', label: 'Vehículo registrado' },
                  { value: 'datos', label: existente?.vehiculo ? 'Editar datos del asignado' : 'Registrar nuevo' },
                ]}
              />
            }
          />
          <CardBody>
            {modo === 'ninguno' ? (
              <p className="text-sm text-on-surface-variant">
                {existente?.vehiculo ? 'Al guardar, el conductor quedará sin vehículo asignado. ' : ''}
                Sin vehículo el conductor no recibe ofertas de viaje.
              </p>
            ) : modo === 'existente' ? (
              <SelectField
                label="Vehículo"
                required
                value={f.vehiculo_id}
                onChange={set('vehiculo_id')}
                error={err('vehiculo_id')}
                disabled={vehiculos.loading && !vehiculos.data}
                hint={vehiculos.error ? vehiculos.error.message : 'Un vehículo no puede estar asignado a dos conductores a la vez.'}
              >
                <option value="">{vehiculos.loading && !vehiculos.data ? 'Cargando vehículos…' : 'Elegí un vehículo'}</option>
                {vehiculos.data?.items.map((v) => (
                  <option key={v.id} value={v.id}>
                    {formatPatente(v.patente)} · {v.marca?.nombre} {v.modelo} ({v.anio}) · {v.color}
                  </option>
                ))}
              </SelectField>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                <SelectField label="Marca" required value={f.marca_id} onChange={set('marca_id')} error={err('marca_id', 'vehiculo.marca_id')}>
                  <option value="">{marcas.loading ? 'Cargando…' : 'Elegí la marca'}</option>
                  {marcas.data?.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nombre}
                    </option>
                  ))}
                </SelectField>
                <TextField label="Modelo" required value={f.modelo} onChange={set('modelo')} error={err('modelo', 'vehiculo.modelo')} maxLength={60} />
                <TextField label="Patente" required mono value={f.patente} onChange={set('patente')} error={err('patente', 'vehiculo.patente')} maxLength={10} placeholder="AB123CD" />
                <TextField label="Color" required value={f.color} onChange={set('color')} error={err('color', 'vehiculo.color')} maxLength={30} />
                <TextField
                  label="Año"
                  required
                  type="number"
                  mono
                  min={1900}
                  max={ANIO_MAXIMO}
                  value={f.anio}
                  onChange={set('anio')}
                  error={err('anio', 'vehiculo.anio')}
                />
              </div>
            )}
          </CardBody>
        </Card>

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => navigate(-1)} disabled={guardar.pending}>
            Cancelar
          </Button>
          <Button type="submit" icon="save" loading={guardar.pending} disabled={dadoDeBaja}>
            {existente ? 'Guardar cambios' : 'Registrar conductor'}
          </Button>
        </div>
      </form>
    </>
  );
}
