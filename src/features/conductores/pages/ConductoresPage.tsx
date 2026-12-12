import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, ButtonLink, IconButton } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Avatar, PageHeader, StatCard } from '@/components/common/misc';
import { EstadoConductorBadge, ServicioBadge } from '@/components/common/StatusBadges';
import { SelectField, TextField } from '@/components/forms/Field';
import { DataTable, type Columna } from '@/components/tables/DataTable';
import { Pagination } from '@/components/tables/Pagination';
import { useApiQuery } from '@/hooks/useApiQuery';
import { useDebounce } from '@/hooks/useDebounce';
import { useFiltrosUrl } from '@/hooks/useFiltrosUrl';
import { conductoresService } from '@/services/conductores.service';
import { viajesService } from '@/services/viajes.service';
import type { Conductor, EstadoConductor } from '@/types/api';
import { formatDni, formatNumero, formatPatente, formatTelefono, nombreCompleto } from '@/utils/format';
import { useCambiarEstadoConductor } from '../useCambiarEstadoConductor';

const CLAVES = ['nombre', 'dni', 'estado'] as const;

export default function ConductoresPage() {
  const navigate = useNavigate();
  const { filtros, pagina, setFiltro, setPagina, limpiar } = useFiltrosUrl(CLAVES);
  const [nombre, setNombre] = useState(filtros.nombre);
  const [dni, setDni] = useState(filtros.dni);
  const nombreDebounced = useDebounce(nombre.trim(), 400);
  const dniDebounced = useDebounce(dni.replace(/\D/g, ''), 400);
  const estado: EstadoConductor | '' = filtros.estado === 'activo' || filtros.estado === 'eliminado' ? filtros.estado : '';

  useEffect(() => {
    if (nombreDebounced !== filtros.nombre) setFiltro('nombre', nombreDebounced);
  }, [nombreDebounced, filtros.nombre, setFiltro]);
  useEffect(() => {
    if (dniDebounced !== filtros.dni) setFiltro('dni', dniDebounced);
  }, [dniDebounced, filtros.dni, setFiltro]);

  const conductores = useApiQuery(
    (signal) => conductoresService.listar({ nombre: filtros.nombre, dni: filtros.dni, estado, page: pagina, per_page: 15 }, signal),
    [filtros.nombre, filtros.dni, estado, pagina],
  );

  const resumen = useApiQuery(async (signal) => {
    const [activos, bajas, aceptados, enCurso] = await Promise.all([
      conductoresService.contar('activo', signal),
      conductoresService.contar('eliminado', signal),
      viajesService.contar('aceptado', signal),
      viajesService.contar('en_curso', signal),
    ]);
    return { activos, bajas, enViaje: aceptados + enCurso };
  }, []);

  const recargar = () => {
    conductores.reload();
    resumen.reload();
  };
  const { cambiar, procesando } = useCambiarEstadoConductor(recargar);

  const columnas: Columna<Conductor>[] = [
    {
      key: 'nombre',
      header: 'Nombre',
      render: (c) => (
        <div className="flex items-center gap-3">
          <Avatar persona={c.persona} tono={c.estado === 'activo' ? 'primario' : 'gris'} />
          <div className="min-w-0">
            <Link to={`/conductores/${c.persona_id}`} onClick={(e) => e.stopPropagation()} className="font-semibold hover:text-primary hover:underline">
              {nombreCompleto(c.persona)}
            </Link>
            <p className="truncate text-xs text-on-surface-variant">{c.persona.cuenta?.email ?? 'Sin cuenta'}</p>
          </div>
        </div>
      ),
    },
    { key: 'dni', header: 'DNI', render: (c) => <span className="font-mono">{formatDni(c.persona.dni)}</span> },
    { key: 'tel', header: 'Teléfono', hideBelow: 'lg', render: (c) => <span className="font-mono">{formatTelefono(c.persona.telefono)}</span> },
    {
      key: 'vehiculo',
      header: 'Vehículo',
      hideBelow: 'md',
      render: (c) =>
        c.vehiculo ? (
          <div>
            <p>
              {c.vehiculo.marca?.nombre} {c.vehiculo.modelo}
            </p>
            <p className="font-mono text-xs tracking-wider text-on-surface-variant">{formatPatente(c.vehiculo.patente)}</p>
          </div>
        ) : (
          <span className="text-on-surface-variant">Sin vehículo</span>
        ),
    },
    {
      key: 'estado',
      header: 'Estado',
      render: (c) => (
        <div className="flex flex-col items-start gap-1">
          <EstadoConductorBadge estado={c.estado} />
          {c.estado === 'activo' ? <ServicioBadge enServicio={c.en_servicio} /> : null}
        </div>
      ),
    },
    {
      key: 'acciones',
      header: <span className="sr-only">Acciones</span>,
      align: 'right',
      render: (c) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <IconButton icon="visibility" label={`Ver ${nombreCompleto(c.persona)}`} onClick={() => navigate(`/conductores/${c.persona_id}`)} />
          {c.estado === 'activo' ? (
            <>
              <IconButton icon="edit" label={`Editar ${nombreCompleto(c.persona)}`} onClick={() => navigate(`/conductores/${c.persona_id}/editar`)} />
              <IconButton
                icon="person_off"
                tone="danger"
                label={`Dar de baja a ${nombreCompleto(c.persona)}`}
                disabled={procesando === c.persona_id}
                onClick={() => cambiar(c)}
              />
            </>
          ) : (
            <IconButton icon="person_check" tone="primary" label={`Reactivar a ${nombreCompleto(c.persona)}`} disabled={procesando === c.persona_id} onClick={() => cambiar(c)} />
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Gestión de conductores"
        subtitle="Administrá la flota y el personal activo."
        actions={
          <ButtonLink to="/conductores/nuevo" icon="person_add">
            Registrar conductor
          </ButtonLink>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Conductores activos" icon="local_taxi" value={formatNumero(resumen.data?.activos)} loading={resumen.initialLoading} />
        <StatCard label="En viaje" icon="route" tone="azul" value={formatNumero(resumen.data?.enViaje)} loading={resumen.initialLoading} hint="Viajes aceptados o en curso" />
        <StatCard label="Dados de baja" icon="person_off" tone="gris" value={formatNumero(resumen.data?.bajas)} loading={resumen.initialLoading} />
      </div>

      <Card>
        <div className="grid grid-cols-1 gap-4 border-b border-outline-variant/50 p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
          <TextField label="Nombre o apellido" icon="search" placeholder="Buscar…" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={100} />
          <TextField label="DNI" icon="badge" inputMode="numeric" placeholder="Ej: 30123456" value={dni} onChange={(e) => setDni(e.target.value)} mono maxLength={15} />
          <SelectField label="Estado" value={estado} onChange={(e) => setFiltro('estado', e.target.value)}>
            <option value="">Todos</option>
            <option value="activo">Activos</option>
            <option value="eliminado">Dados de baja</option>
          </SelectField>
          <div className="flex gap-2 lg:justify-end">
            <Button
              variant="ghost"
              icon="filter_alt_off"
              disabled={!nombre && !dni && !estado}
              onClick={() => {
                setNombre('');
                setDni('');
                limpiar();
              }}
            >
              Limpiar
            </Button>
            <Button variant="outline" icon="refresh" onClick={recargar} loading={conductores.loading && !conductores.initialLoading}>
              Actualizar
            </Button>
          </div>
        </div>
        <DataTable
          columns={columnas}
          rows={conductores.data?.data}
          rowKey={(c) => c.persona_id}
          loading={conductores.loading}
          error={conductores.error}
          onRetry={conductores.reload}
          onRowClick={(c) => navigate(`/conductores/${c.persona_id}`)}
          caption="Listado de conductores"
          empty={{
            icon: 'group',
            title: filtros.nombre || filtros.dni || estado ? 'No hay conductores con esos filtros' : 'Todavía no hay conductores',
            action: <ButtonLink to="/conductores/nuevo" variant="outline" icon="person_add">Registrar conductor</ButtonLink>,
          }}
        />
        <Pagination meta={conductores.data} onPageChange={setPagina} disabled={conductores.loading} noun="conductores" />
      </Card>
    </>
  );
}
