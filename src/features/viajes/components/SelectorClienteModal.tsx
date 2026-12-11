import { useState } from 'react';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/feedback/Modal';
import { TextField } from '@/components/forms/Field';
import { DataTable } from '@/components/tables/DataTable';
import { Pagination } from '@/components/tables/Pagination';
import { useApiQuery } from '@/hooks/useApiQuery';
import { useDebounce } from '@/hooks/useDebounce';
import { clientesService } from '@/services/flota.service';
import type { Cliente } from '@/types/api';
import { formatDni, formatTelefono, nombreCompleto } from '@/utils/format';

interface Props {
  open: boolean;
  onClose: () => void;
  onSelect: (cliente: Cliente) => void;
}

/**
 * Selección de un cliente registrado, con búsqueda en el servidor
 * (GET /admin/clientes?q=, BACK-007, 2026-12-01).
 */
export function SelectorClienteModal({ open, onClose, onSelect }: Props) {
  const [pagina, setPagina] = useState(1);
  const [texto, setTexto] = useState('');
  const q = useDebounce(texto.trim(), 400);
  const clientes = useApiQuery(
    (signal) => clientesService.listar({ page: pagina, per_page: 10, q }, signal),
    [pagina, q],
    { enabled: open },
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Elegir un cliente registrado"
      description="Si el cliente no figura, cargá sus datos: el sistema reutiliza la ficha existente cuando el DNI ya está registrado."
    >
      <TextField
        label="Buscar"
        icon="search"
        placeholder="Nombre, apellido, DNI o teléfono"
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          setPagina(1);
        }}
        className="mb-4"
      />
      <div className="-mx-5">
        <DataTable<Cliente>
          rows={clientes.data?.data}
          loading={clientes.loading}
          error={clientes.error}
          onRetry={clientes.reload}
          rowKey={(c) => c.persona_id}
          skeletonRows={6}
          empty={{ title: q ? 'Ningún cliente coincide con la búsqueda' : 'No hay clientes registrados' }}
          columns={[
            { key: 'nombre', header: 'Nombre', render: (c) => <span className="font-semibold">{nombreCompleto(c.persona)}</span> },
            { key: 'dni', header: 'DNI', render: (c) => <span className="font-mono">{formatDni(c.persona.dni)}</span> },
            { key: 'tel', header: 'Teléfono', hideBelow: 'sm', render: (c) => <span className="font-mono">{formatTelefono(c.persona.telefono)}</span> },
            {
              key: 'accion',
              header: <span className="sr-only">Acción</span>,
              align: 'right',
              render: (c) => (
                <Button size="sm" variant="outline" onClick={() => onSelect(c)}>
                  Elegir
                </Button>
              ),
            },
          ]}
        />
        <Pagination meta={clientes.data} onPageChange={setPagina} disabled={clientes.loading} noun="clientes" />
      </div>
    </Modal>
  );
}
