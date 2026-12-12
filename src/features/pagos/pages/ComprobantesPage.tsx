import { useState, type SubmitEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button, IconButton } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { PageHeader } from '@/components/common/misc';
import { useToast } from '@/components/feedback/ToastProvider';
import { SelectField, TextField } from '@/components/forms/Field';
import { DataTable } from '@/components/tables/DataTable';
import { Pagination } from '@/components/tables/Pagination';
import { useApiQuery } from '@/hooks/useApiQuery';
import { useFiltrosUrl } from '@/hooks/useFiltrosUrl';
import { ApiError } from '@/services/errors';
import { comprobantesService } from '@/services/pagos.service';
import { METODOS_PAGO, type Comprobante, type MetodoPago } from '@/types/api';
import { guardarArchivo } from '@/utils/download';
import { formatFechaHora, formatMonto } from '@/utils/format';
import { METODO_PAGO } from '@/utils/labels';
import { PagosTabs } from '../PagosTabs';

const CLAVES = ['fecha_desde', 'fecha_hasta', 'numero', 'viaje_id', 'metodo_pago'] as const;

export default function ComprobantesPage() {
  const toast = useToast();
  const { filtros, pagina, setFiltro, setPagina, limpiar } = useFiltrosUrl(CLAVES);
  const [borrador, setBorrador] = useState(filtros);
  const [descargando, setDescargando] = useState<number | null>(null);
  const metodo = (METODOS_PAGO as readonly string[]).includes(filtros.metodo_pago) ? (filtros.metodo_pago as MetodoPago) : '';

  const comprobantes = useApiQuery(
    (signal) =>
      comprobantesService.listar(
        {
          fecha_desde: filtros.fecha_desde,
          fecha_hasta: filtros.fecha_hasta,
          numero: filtros.numero.replace(/\D/g, ''),
          viaje_id: filtros.viaje_id.replace(/\D/g, ''),
          metodo_pago: metodo,
          page: pagina,
          per_page: 15,
        },
        signal,
      ),
    [filtros, metodo, pagina],
  );

  const aplicar = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    for (const clave of CLAVES) if (borrador[clave] !== filtros[clave]) setFiltro(clave, borrador[clave]);
  };

  const descargar = async (c: Comprobante) => {
    setDescargando(c.id);
    try {
      guardarArchivo(await comprobantesService.descargar(c.id), `comprobante-${c.numero}-viaje-${c.viaje_id}.pdf`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'No se pudo descargar el comprobante.');
    } finally {
      setDescargando(null);
    }
  };

  return (
    <>
      <PageHeader title="Pagos y comprobantes" subtitle="Registro inmutable de comprobantes emitidos (no son facturas electrónicas)." />
      <PagosTabs />
      <Card>
        <form onSubmit={aplicar} className="grid grid-cols-1 gap-4 border-b border-outline-variant/50 p-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
          <TextField label="Desde" type="date" value={borrador.fecha_desde} onChange={(e) => setBorrador((b) => ({ ...b, fecha_desde: e.target.value }))} error={comprobantes.error?.campo('fecha_desde')} />
          <TextField label="Hasta" type="date" value={borrador.fecha_hasta} onChange={(e) => setBorrador((b) => ({ ...b, fecha_hasta: e.target.value }))} error={comprobantes.error?.campo('fecha_hasta')} />
          <TextField label="N° de comprobante" mono inputMode="numeric" value={borrador.numero} onChange={(e) => setBorrador((b) => ({ ...b, numero: e.target.value }))} />
          <TextField label="N° de viaje" mono inputMode="numeric" value={borrador.viaje_id} onChange={(e) => setBorrador((b) => ({ ...b, viaje_id: e.target.value }))} />
          <SelectField label="Medio de pago" value={borrador.metodo_pago} onChange={(e) => setBorrador((b) => ({ ...b, metodo_pago: e.target.value }))}>
            <option value="">Todos</option>
            {METODOS_PAGO.map((m) => (
              <option key={m} value={m}>
                {METODO_PAGO[m]}
              </option>
            ))}
          </SelectField>
          <div className="flex gap-2">
            <Button type="submit" icon="search" className="flex-1">
              Buscar
            </Button>
            <IconButton
              icon="filter_alt_off"
              label="Limpiar filtros"
              onClick={() => {
                setBorrador({ fecha_desde: '', fecha_hasta: '', numero: '', viaje_id: '', metodo_pago: '' });
                limpiar();
              }}
            />
          </div>
        </form>
        <DataTable<Comprobante>
          rows={comprobantes.data?.data}
          loading={comprobantes.loading}
          error={comprobantes.error}
          onRetry={comprobantes.reload}
          rowKey={(c) => c.id}
          caption="Comprobantes emitidos"
          empty={{ icon: 'description', title: 'No hay comprobantes con esos filtros' }}
          columns={[
            { key: 'numero', header: 'Número', render: (c) => <span className="font-mono font-semibold">{c.numero}</span> },
            { key: 'fecha', header: 'Emitido', render: (c) => <span className="whitespace-nowrap font-mono text-[13px]">{formatFechaHora(c.emitido_en)}</span> },
            {
              key: 'viaje',
              header: 'Viaje',
              render: (c) => (
                <Link to={`/viajes/${c.viaje_id}`} className="font-mono text-primary hover:underline">
                  #{c.viaje_id}
                </Link>
              ),
            },
            { key: 'cliente', header: 'Cliente', hideBelow: 'md', render: (c) => c.cliente_nombre },
            { key: 'conductor', header: 'Conductor', hideBelow: 'lg', render: (c) => c.conductor_nombre ?? '—' },
            { key: 'medio', header: 'Medio', hideBelow: 'sm', render: (c) => METODO_PAGO[c.metodo_pago] ?? c.metodo_pago },
            { key: 'total', header: 'Total', align: 'right', render: (c) => <span className="font-mono">{formatMonto(c.total)}</span> },
            {
              key: 'pdf',
              header: <span className="sr-only">Descargar</span>,
              align: 'right',
              render: (c) => <IconButton icon="download" label={`Descargar comprobante ${c.numero}`} disabled={descargando === c.id} onClick={() => descargar(c)} />,
            },
          ]}
        />
        <Pagination meta={comprobantes.data} onPageChange={setPagina} disabled={comprobantes.loading} noun="comprobantes" />
      </Card>
    </>
  );
}
