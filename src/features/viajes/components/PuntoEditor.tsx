import { useState } from 'react';
import { Button } from '@/components/common/Button';
import { Icon } from '@/components/common/Icon';
import { TextField } from '@/components/forms/Field';
import { ApiError } from '@/services/errors';
import { buscarDireccion, geocodificacionHabilitada, type ResultadoGeocodificacion } from '@/services/geocoding.service';
import { formatCoordenada } from '@/utils/format';
import type { Punto } from '../punto';

interface Props {
  titulo: string;
  icono: string;
  punto: Punto;
  onChange: (punto: Punto) => void;
  activo: boolean;
  onActivar: () => void;
  error?: string;
  cerca?: { lat: number; lng: number };
}

/**
 * Origen o destino: coordenadas (obligatorias para cotizar) más la dirección
 * escrita, que se guarda en el viaje para el conductor.
 */
export function PuntoEditor({ titulo, icono, punto, onChange, activo, onActivar, error, cerca }: Props) {
  const [busqueda, setBusqueda] = useState('');
  const [resultados, setResultados] = useState<ResultadoGeocodificacion[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [errorBusqueda, setErrorBusqueda] = useState<string>();

  const buscar = async () => {
    setBuscando(true);
    setErrorBusqueda(undefined);
    try {
      const r = await buscarDireccion(busqueda, cerca);
      setResultados(r);
      if (!r.length) setErrorBusqueda('No se encontraron direcciones. Probá con otra forma o ubicá el punto en el mapa.');
    } catch (e) {
      setErrorBusqueda(e instanceof ApiError ? e.message : 'No se pudo buscar la dirección.');
    } finally {
      setBuscando(false);
    }
  };

  const elegir = (r: ResultadoGeocodificacion) => {
    onChange({
      coordenada: { lat: r.lat, lng: r.lng },
      calle: r.calle ?? punto.calle,
      numero: r.numero ?? punto.numero,
      localidad: r.localidad ?? punto.localidad,
    });
    setResultados(null);
    setBusqueda('');
  };

  return (
    <fieldset className={`flex min-w-0 flex-col gap-3 rounded-lg border p-4 ${activo ? 'border-primary-container bg-primary-fixed/20' : 'border-outline-variant/60'}`}>
      <legend className="flex items-center gap-2 px-1 text-sm font-semibold text-on-surface">
        <Icon name={icono} className="text-[20px] text-primary" />
        {titulo}
      </legend>

      {geocodificacionHabilitada ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-end gap-2">
            <TextField
              label="Buscar dirección"
              icon="search"
              placeholder="Ej: Calle 7 1234, La Plata"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (busqueda.trim().length >= 3) void buscar();
                }
              }}
              className="flex-1"
            />
            <Button variant="outline" onClick={buscar} loading={buscando} disabled={busqueda.trim().length < 3}>
              Buscar
            </Button>
          </div>
          {errorBusqueda ? <p className="text-xs text-error">{errorBusqueda}</p> : null}
          {resultados?.length ? (
            <ul className="max-h-48 overflow-y-auto rounded-md border border-outline-variant/60 bg-surface-container-lowest">
              {resultados.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => elegir(r)} className="w-full px-3 py-2 text-left text-sm hover:bg-surface-container-low">
                    {r.etiqueta}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr]">
        <TextField label="Calle" value={punto.calle} onChange={(e) => onChange({ ...punto, calle: e.target.value })} maxLength={100} placeholder="Ej: Calle 7" />
        <TextField label="Número" value={punto.numero} onChange={(e) => onChange({ ...punto, numero: e.target.value })} maxLength={15} mono />
      </div>
      <TextField label="Localidad" value={punto.localidad} onChange={(e) => onChange({ ...punto, localidad: e.target.value })} maxLength={100} placeholder="Ej: La Plata" />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={`flex items-center gap-1 font-mono text-xs ${punto.coordenada ? 'text-emerald-700' : error ? 'text-error' : 'text-on-surface-variant'}`}>
          <Icon name={punto.coordenada ? 'check_circle' : 'location_searching'} className="text-[16px]" />
          {punto.coordenada ? formatCoordenada(punto.coordenada) : (error ?? 'Sin ubicar en el mapa')}
        </p>
        <Button size="sm" variant={activo ? 'primary' : 'outline'} icon="ads_click" onClick={onActivar} aria-pressed={activo}>
          {activo ? 'Hacé clic en el mapa' : punto.coordenada ? 'Mover en el mapa' : 'Ubicar en el mapa'}
        </Button>
      </div>
    </fieldset>
  );
}
