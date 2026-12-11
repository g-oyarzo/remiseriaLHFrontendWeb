import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { PageHeader } from '@/components/common/misc';
import { EstadoPagoBadge } from '@/components/common/StatusBadges';
import { SelectField } from '@/components/forms/Field';
import { DataTable } from '@/components/tables/DataTable';
import { Pagination } from '@/components/tables/Pagination';
import { useApiQuery } from '@/hooks/useApiQuery';
import { useFiltrosUrl } from '@/hooks/useFiltrosUrl';
import { pagosService } from '@/services/pagos.service';
import { ESTADOS_PAGO, type EstadoPago, type Pago } from '@/types/api';
import { formatFechaHora, formatMonto } from '@/utils/format';
import { ESTADO_PAGO, METODO_PAGO } from '@/utils/labels';
import { PagosTabs } from '../PagosTabs';
import { ConciliarModal, ReintegroModal, operacionesReintegrables } from '../modales';

const CLAVES = ['estado'] as const;

export default function PagosPage() {
  const { filtros, pagina, setFiltro, setPagina } = useFiltrosUrl(CLAVES);
  const estado = (ESTADOS_PAGO as readonly string[]).includes(filtros.estado) ? (filtros.estado as EstadoPago) : '';
  const pagos = useApiQuery((signal) => pagosService.listar({ estado, page: pagina, per_page: 15 }, signal), [estado, pagina]);
  const [conciliando, setConciliando] = useState<Pago | null>(null);
  const [reintegrando, setReintegrando] = useState<Pago | null>(null);

  return (
    <>
      <PageHeader title="Pagos y comprobantes" subtitle="Conciliá los cobros digitales registrados manualmente y consultá el registro de cobros." />
      <PagosTabs />
      <Card>
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-outline-variant/50 p-4">
          <SelectField label="Estado" value={estado} onChange={(e) => setFiltro('estado', e.target.value)} className="w-full sm:w-64">
            <option value="">Todos</option>
            {ESTADOS_PAGO.map((e) => (
              <option key={e} value={e}>
                {ESTADO_PAGO[e].etiqueta}
              </option>
            ))}
          </SelectField>
          <Button variant="outline" icon="refresh" onClick={pagos.reload} loading={pagos.loading && !pagos.initialLoading}>
            Actualizar
          </Button>
        </div>
        <DataTable<Pago>
          rows={pagos.data?.data}
          loading={pagos.loading}
          error={pagos.error}
          onRetry={pagos.reload}
          rowKey={(p) => p.id}
          caption="Pagos"
          empty={{ icon: 'receipt_long', title: estado === 'pendiente' ? 'No hay pagos pendientes de conciliación' : 'No hay pagos para mostrar' }}
          columns={[
            { key: 'id', header: 'Pago', render: (p) => <span className="font-mono">#{p.id}</span> },
            {
              key: 'viaje',
              header: 'Viaje',
              render: (p) => (
                <Link to={`/viajes/${p.viaje_id}`} className="font-mono font-semibold text-primary hover:underline">
                  #{p.viaje_id}
                </Link>
              ),
            },
            {
              key: 'metodo',
              header: 'Medio',
              render: (p) => (
                <div>
                  <p>{METODO_PAGO[p.metodo_pago] ?? p.metodo_pago}</p>
                  <p className="text-xs text-on-surface-variant">{p.proveedor === 'mercadopago' ? 'Mercado Pago' : 'Manual'}</p>
                </div>
              ),
            },
            { key: 'monto', header: 'Importe', align: 'right', render: (p) => <span className="font-mono">{formatMonto(p.monto)}</span> },
            { key: 'ref', header: 'Referencia', hideBelow: 'lg', render: (p) => <span className="font-mono text-[13px]">{p.referencia_externa ?? '—'}</span> },
            {
              key: 'fecha',
              header: 'Fecha',
              hideBelow: 'md',
              render: (p) => <span className="whitespace-nowrap font-mono text-[13px]">{formatFechaHora(p.fecha_pago ?? p.created_at)}</span>,
            },
            { key: 'estado', header: 'Estado', render: (p) => <EstadoPagoBadge estado={p.estado} /> },
            {
              key: 'acciones',
              header: <span className="sr-only">Acciones</span>,
              align: 'right',
              render: (p) => (
                <div className="flex justify-end gap-2">
                  {p.estado === 'pendiente' && p.proveedor !== 'mercadopago' ? (
                    <Button size="sm" variant="outline" icon="fact_check" onClick={() => setConciliando(p)}>
                      Conciliar
                    </Button>
                  ) : null}
                  {operacionesReintegrables(p).length ? (
                    <Button size="sm" variant="outline" icon="currency_exchange" onClick={() => setReintegrando(p)}>
                      Reintegrar
                    </Button>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
        <Pagination meta={pagos.data} onPageChange={setPagina} disabled={pagos.loading} noun="pagos" />
      </Card>

      {conciliando ? (
        <ConciliarModal
          pago={conciliando}
          onClose={() => setConciliando(null)}
          onListo={() => {
            setConciliando(null);
            pagos.reload();
          }}
        />
      ) : null}
      {reintegrando ? (
        <ReintegroModal
          pago={reintegrando}
          onClose={() => setReintegrando(null)}
          onListo={() => {
            setReintegrando(null);
            pagos.reload();
          }}
        />
      ) : null}
    </>
  );
}
