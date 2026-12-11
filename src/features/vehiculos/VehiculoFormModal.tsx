import { useState } from 'react';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/feedback/Modal';
import { FormErrorSummary } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/ToastProvider';
import { SelectField, TextField } from '@/components/forms/Field';
import * as val from '@/components/forms/validacion';
import { useApiQuery } from '@/hooks/useApiQuery';
import { useSubmit } from '@/hooks/useSubmit';
import { marcasService, vehiculosService, type DatosVehiculo } from '@/services/flota.service';
import { ESTADOS_VEHICULO, type EstadoVehiculo, type Vehiculo } from '@/types/api';
import { ESTADO_VEHICULO } from '@/utils/labels';

interface Props {
  vehiculo: Vehiculo | null;
  onClose: () => void;
  onGuardado: (v: Vehiculo) => void;
}

const ANIO_MAXIMO = new Date().getFullYear() + 1;
type Campo = 'marca_id' | 'modelo' | 'patente' | 'color' | 'anio' | 'estado';

/** Alta (POST) o edición (PUT) de un vehículo. No existe la baja de vehículos en la API. */
export function VehiculoFormModal({ vehiculo, onClose, onGuardado }: Props) {
  const toast = useToast();
  const [f, setF] = useState<Record<Campo, string>>({
    marca_id: vehiculo ? String(vehiculo.marca_id) : '',
    modelo: vehiculo?.modelo ?? '',
    patente: vehiculo?.patente ?? '',
    color: vehiculo?.color ?? '',
    anio: vehiculo ? String(vehiculo.anio) : '',
    estado: vehiculo?.estado ?? 'operando',
  });
  const [errores, setErrores] = useState<Partial<Record<Campo, string>>>({});
  const marcas = useApiQuery((signal) => marcasService.listar(signal), []);
  const guardar = useSubmit((datos: DatosVehiculo) => (vehiculo ? vehiculosService.actualizar(vehiculo.id, datos) : vehiculosService.crear(datos)));

  const set = (campo: Campo) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [campo]: e.target.value }));
  const err = (campo: Campo) => errores[campo] ?? guardar.error?.campo(campo);

  const enviar = async () => {
    const anio = Number(f.anio);
    const e: Partial<Record<Campo, string>> = {
      marca_id: f.marca_id ? undefined : 'Elegí la marca.',
      modelo: val.requerido(f.modelo) ?? val.maximo(f.modelo, 60),
      patente: val.requerido(f.patente) ?? val.maximo(f.patente, 10),
      color: val.requerido(f.color) ?? val.maximo(f.color, 30),
      anio: Number.isInteger(anio) && anio >= 2000 && anio <= ANIO_MAXIMO ? undefined : `Ingresá un año entre 2000 y ${ANIO_MAXIMO}.`,
    };
    setErrores(e);
    if (!val.sinErrores(e)) return;
    const res = await guardar.run({
      marca_id: Number(f.marca_id),
      modelo: f.modelo.trim(),
      patente: f.patente.trim().toUpperCase().replace(/\s+/g, ''),
      color: f.color.trim(),
      anio,
      estado: f.estado as EstadoVehiculo,
    });
    if (res) {
      toast.success(res.message);
      onGuardado(res.data);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      locked={guardar.pending}
      title={vehiculo ? 'Editar vehículo' : 'Registrar vehículo'}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={guardar.pending}>
            Cancelar
          </Button>
          <Button icon="save" onClick={enviar} loading={guardar.pending}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {guardar.error ? (
          <div className="sm:col-span-2">
            <FormErrorSummary error={guardar.error} campos={['marca_id', 'modelo', 'patente', 'color', 'anio', 'estado']} />
          </div>
        ) : null}
        <SelectField label="Marca" required value={f.marca_id} onChange={set('marca_id')} error={err('marca_id')}>
          <option value="">{marcas.loading ? 'Cargando…' : 'Elegí la marca'}</option>
          {marcas.data?.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nombre}
            </option>
          ))}
        </SelectField>
        <TextField label="Modelo" required value={f.modelo} onChange={set('modelo')} error={err('modelo')} maxLength={60} />
        <TextField label="Patente" required mono value={f.patente} onChange={set('patente')} error={err('patente')} maxLength={10} placeholder="AB123CD" />
        <TextField label="Color" required value={f.color} onChange={set('color')} error={err('color')} maxLength={30} />
        <TextField label="Año" required type="number" mono min={2000} max={ANIO_MAXIMO} value={f.anio} onChange={set('anio')} error={err('anio')} />
        <SelectField label="Estado" required value={f.estado} onChange={set('estado')} error={err('estado')}>
          {ESTADOS_VEHICULO.map((e) => (
            <option key={e} value={e}>
              {ESTADO_VEHICULO[e].etiqueta}
            </option>
          ))}
        </SelectField>
      </div>
    </Modal>
  );
}
