import { useState, type SubmitEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, ButtonLink } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { PageHeader } from '@/components/common/misc';
import { SelectField, TextField } from '@/components/forms/Field';
import { Pagination } from '@/components/tables/Pagination';
import { useApiQuery } from '@/hooks/useApiQuery';
import { useFiltrosUrl } from '@/hooks/useFiltrosUrl';
import { conductoresService } from '@/services/conductores.service';
import { viajesService } from '@/services/viajes.service';
import { ESTADOS_VIAJE, TIPOS_VIAJE, type EstadoViaje, type TipoViaje } from '@/types/api';
import { nombreCompleto } from '@/utils/format';
import { ESTADO_VIAJE, TIPO_VIAJE } from '@/utils/labels';
import { ViajesTabla } from '../components/ViajesTabla';

// WEB-002 (2026-12-01): filtros de fecha, canal, conductor y cliente (BACK-004).
const CLAVES = ['estado', 'tipo', 'fecha_desde', 'fecha_hasta', 'canal', 'conductor_id', 'cliente_id'] as const;
const CANALES = { app: 'App', telefono: 'Teléfono' } as const;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export default function ViajesPage() {
  const { filtros, pagina, setFiltro, setPagina, limpiar } = useFiltrosUrl(CLAVES);
  const [numero, setNumero] = useState('');
  const navigate = useNavigate();

  const estado = (ESTADOS_VIAJE as readonly string[]).includes(filtros.estado) ? (filtros.estado as EstadoViaje) : '';
  const tipo = (TIPOS_VIAJE as readonly string[]).includes(filtros.tipo) ? (filtros.tipo as TipoViaje) : '';
  const fechaDesde = FECHA.test(filtros.fecha_desde) ? filtros.fecha_desde : '';
  const fechaHasta = FECHA.test(filtros.fecha_hasta) ? filtros.fecha_hasta : '';
  const canal = filtros.canal === 'app' || filtros.canal === 'telefono' ? filtros.canal : '';
  const conductorId = Number(filtros.conductor_id) > 0 ? Number(filtros.conductor_id) : '';
  const clienteId = Number(filtros.cliente_id) > 0 ? Number(filtros.cliente_id) : '';
  const rangoInvalido = Boolean(fechaDesde && fechaHasta && fechaDesde > fechaHasta);
  const hayFiltros = Boolean(estado || tipo || fechaDesde || fechaHasta || canal || conductorId || clienteId);

  const conductores = useApiQuery((signal) => conductoresService.activos(signal), []);

  const viajes = useApiQuery(
    (signal) =>
      viajesService.listar(
        {
          estado,
          tipo,
          fecha_desde: rangoInvalido ? '' : fechaDesde,
          fecha_hasta: rangoInvalido ? '' : fechaHasta,
          canal,
          conductor_id: conductorId,
          cliente_id: clienteId,
          page: pagina,
          per_page: 15,
        },
        signal,
      ),
    [estado, tipo, fechaDesde, fechaHasta, canal, conductorId, clienteId, rangoInvalido, pagina],
  );

  const irAlViaje = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const id = Number(numero.replace(/\D/g, ''));
    if (id) navigate(`/viajes/${id}`);
  };

  return (
    <>
      <PageHeader
        title="Viajes"
        subtitle="Consultá los viajes de la remisería, su estado, cotización y cobro."
        actions={
          <>
            <Button variant="outline" icon="refresh" onClick={viajes.reload} loading={viajes.loading && !viajes.initialLoading}>
              Actualizar
            </Button>
            <ButtonLink to="/viajes/nuevo" icon="add_call">
              Registrar viaje telefónico
            </ButtonLink>
          </>
        }
      />

      <Card>
        <div className="grid grid-cols-1 gap-4 border-b border-outline-variant/50 p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
          <SelectField label="Estado" value={estado} onChange={(e) => setFiltro('estado', e.target.value)}>
            <option value="">Todos los estados</option>
            {ESTADOS_VIAJE.map((e) => (
              <option key={e} value={e}>
                {ESTADO_VIAJE[e].etiqueta}
              </option>
            ))}
          </SelectField>
          <SelectField label="Tipo" value={tipo} onChange={(e) => setFiltro('tipo', e.target.value)}>
            <option value="">Inmediatos y reservas</option>
            {TIPOS_VIAJE.map((t) => (
              <option key={t} value={t}>
                {TIPO_VIAJE[t]}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Desde"
            type="date"
            value={fechaDesde}
            max={fechaHasta || undefined}
            onChange={(e) => setFiltro('fecha_desde', e.target.value)}
          />
          <TextField
            label="Hasta"
            type="date"
            value={fechaHasta}
            min={fechaDesde || undefined}
            error={rangoInvalido ? 'La fecha final debe ser posterior a la inicial.' : undefined}
            onChange={(e) => setFiltro('fecha_hasta', e.target.value)}
          />
          <SelectField label="Canal" value={canal} onChange={(e) => setFiltro('canal', e.target.value)}>
            <option value="">App y teléfono</option>
            {Object.entries(CANALES).map(([valor, texto]) => (
              <option key={valor} value={valor}>
                {texto}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="Conductor"
            value={conductorId === '' ? '' : String(conductorId)}
            onChange={(e) => setFiltro('conductor_id', e.target.value)}
            disabled={conductores.loading}
          >
            <option value="">Todos los conductores</option>
            {(conductores.data?.items ?? []).map((c) => (
              <option key={c.persona_id} value={c.persona_id}>
                {nombreCompleto(c.persona)}
              </option>
            ))}
          </SelectField>
          <form onSubmit={irAlViaje} className="flex items-end gap-2">
            <TextField
              label="Buscar por N° de viaje"
              icon="tag"
              inputMode="numeric"
              placeholder="Ej: 42"
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
              className="flex-1"
              mono
            />
            <Button type="submit" variant="outline" disabled={!numero.replace(/\D/g, '')}>
              Ir
            </Button>
          </form>
          <div className="flex lg:justify-end">
            <Button variant="ghost" icon="filter_alt_off" onClick={limpiar} disabled={!hayFiltros}>
              Limpiar filtros
            </Button>
          </div>
        </div>

        <ViajesTabla
          viajes={viajes.data?.data}
          loading={viajes.loading}
          error={viajes.error}
          onRetry={viajes.reload}
          empty={{
            title: hayFiltros ? 'No hay viajes con esos filtros' : 'Todavía no hay viajes registrados',
            description: 'Los viajes pedidos desde la app o registrados por teléfono aparecen acá.',
          }}
        />
        <Pagination meta={viajes.data} onPageChange={setPagina} disabled={viajes.loading} noun="viajes" />
      </Card>
      {clienteId ? (
        <p className="mt-3 text-xs text-on-surface-variant">Mostrando solo los viajes del cliente N° {clienteId}.</p>
      ) : null}
      <p className="mt-3 text-xs text-on-surface-variant">
        El listado se ordena por fecha del viaje (más recientes primero). Las fechas filtran por la fecha del viaje.
      </p>
    </>
  );
}
