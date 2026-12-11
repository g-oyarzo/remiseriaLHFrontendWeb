import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Avatar, PageHeader } from '@/components/common/misc';
import { TextField } from '@/components/forms/Field';
import { DataTable } from '@/components/tables/DataTable';
import { Pagination } from '@/components/tables/Pagination';
import { useApiQuery } from '@/hooks/useApiQuery';
import { useDebounce } from '@/hooks/useDebounce';
import { useFiltrosUrl } from '@/hooks/useFiltrosUrl';
import { clientesService } from '@/services/flota.service';
import type { Cliente } from '@/types/api';
import { formatDni, formatFecha, formatTelefono, nombreCompleto } from '@/utils/format';
import { ClienteFormModal } from '../ClienteFormModal';

// WEB-002 (2026-12-01): búsqueda en el servidor (?q=, BACK-007) y alta.
const CLAVES = ['q'] as const;

export default function ClientesPage() {
  const navigate = useNavigate();
  const { filtros, pagina, setFiltro, setPagina } = useFiltrosUrl(CLAVES);
  const [texto, setTexto] = useState(filtros.q);
  const busqueda = useDebounce(texto.trim(), 400);
  const [creando, setCreando] = useState(false);

  useEffect(() => {
    if (busqueda !== filtros.q) setFiltro('q', busqueda);
  }, [busqueda, filtros.q, setFiltro]);

  const clientes = useApiQuery(
    (signal) => clientesService.listar({ page: pagina, per_page: 20, q: filtros.q }, signal),
    [pagina, filtros.q],
  );

  return (
    <>
      <PageHeader
        title="Clientes"
        subtitle="Pasajeros registrados desde la app o cargados en pedidos telefónicos."
        actions={
          <>
            <Button variant="outline" icon="refresh" onClick={clientes.reload} loading={clientes.loading && !clientes.initialLoading}>
              Actualizar
            </Button>
            <Button icon="person_add" onClick={() => setCreando(true)}>
              Nuevo cliente
            </Button>
          </>
        }
      />
      <Card>
        <div className="border-b border-outline-variant/50 p-4">
          <TextField
            label="Buscar"
            icon="search"
            placeholder="Nombre, apellido, DNI o teléfono"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            className="max-w-md"
          />
        </div>
        <DataTable<Cliente>
          rows={clientes.data?.data}
          loading={clientes.loading}
          error={clientes.error}
          onRetry={clientes.reload}
          rowKey={(c) => c.persona_id}
          onRowClick={(c) => navigate(`/clientes/${c.persona_id}`)}
          caption="Listado de clientes"
          empty={{ icon: 'person', title: filtros.q ? 'No hay clientes que coincidan con la búsqueda' : 'Todavía no hay clientes registrados' }}
          columns={[
            {
              key: 'nombre',
              header: 'Nombre',
              render: (c) => (
                <div className="flex items-center gap-3">
                  <Avatar persona={c.persona} />
                  <span className="font-semibold">{nombreCompleto(c.persona)}</span>
                </div>
              ),
            },
            { key: 'dni', header: 'DNI', render: (c) => <span className="font-mono">{formatDni(c.persona.dni)}</span> },
            { key: 'tel', header: 'Teléfono', hideBelow: 'sm', render: (c) => <span className="font-mono">{formatTelefono(c.persona.telefono)}</span> },
            {
              key: 'email',
              header: 'Correo electrónico',
              hideBelow: 'md',
              render: (c) => c.persona.cuenta?.email ?? <span className="text-on-surface-variant">Sin cuenta (cliente telefónico)</span>,
            },
            { key: 'alta', header: 'Alta', hideBelow: 'lg', render: (c) => <span className="font-mono text-[13px]">{formatFecha(c.created_at)}</span> },
          ]}
        />
        <Pagination meta={clientes.data} onPageChange={setPagina} disabled={clientes.loading} noun="clientes" />
      </Card>
      {creando ? (
        <ClienteFormModal
          open
          onClose={() => setCreando(false)}
          onGuardado={(c) => {
            setCreando(false);
            navigate(`/clientes/${c.persona_id}`);
          }}
        />
      ) : null}
    </>
  );
}
