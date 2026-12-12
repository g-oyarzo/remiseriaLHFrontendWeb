import { useState, type SubmitEvent } from 'react';
import { Button } from '@/components/common/Button';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { useConfirm } from '@/components/feedback/ConfirmProvider';
import { Alert, FormErrorSummary } from '@/components/feedback/states';
import { useToast } from '@/components/feedback/ToastProvider';
import { TextField, Toggle } from '@/components/forms/Field';
import * as val from '@/components/forms/validacion';
import { useSubmit } from '@/hooks/useSubmit';
import { tarifasService } from '@/services/tarifas.service';
import type { Tarifa } from '@/types/api';
import { formatFechaHora } from '@/utils/format';

type Campo = 'demanda_umbral_ratio' | 'demanda_recargo_pct' | 'lluvia_umbral_mm' | 'lluvia_recargo_pct' | 'recargo_maximo_pct';

const texto = (valor: string | null) => (valor === null ? '' : String(Number(valor)));

/**
 * Parámetros del recargo dinámico. Son columnas de la tarifa: guardarlos crea
 * una nueva versión con los mismos precios (PUT /admin/tarifas).
 */
export function RecargoDinamicoForm({ tarifa, onGuardado }: { tarifa: Tarifa; onGuardado: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [demandaActiva, setDemandaActiva] = useState(tarifa.demanda_umbral_ratio !== null);
  const [f, setF] = useState<Record<Campo, string>>({
    demanda_umbral_ratio: texto(tarifa.demanda_umbral_ratio),
    demanda_recargo_pct: texto(tarifa.demanda_recargo_pct) || '0',
    lluvia_umbral_mm: texto(tarifa.lluvia_umbral_mm) || '0',
    lluvia_recargo_pct: texto(tarifa.lluvia_recargo_pct) || '0',
    recargo_maximo_pct: texto(tarifa.recargo_maximo_pct) || '0',
  });
  const [errores, setErrores] = useState<Partial<Record<Campo, string>>>({});
  const guardar = useSubmit(tarifasService.actualizar);

  const set = (campo: Campo) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [campo]: e.target.value.replace(',', '.') }));
  const err = (campo: Campo) => errores[campo] ?? guardar.error?.campo(campo);

  const enviar = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const nuevos: Partial<Record<Campo, string>> = {
      demanda_umbral_ratio: demandaActiva ? val.decimalEnRango(f.demanda_umbral_ratio, 0, 999.99, { mayorEstricto: true }) : undefined,
      demanda_recargo_pct: val.decimalEnRango(f.demanda_recargo_pct, 0, 300),
      lluvia_umbral_mm: val.decimalEnRango(f.lluvia_umbral_mm, 0, 999.99),
      lluvia_recargo_pct: val.decimalEnRango(f.lluvia_recargo_pct, 0, 300),
      recargo_maximo_pct: val.decimalEnRango(f.recargo_maximo_pct, 0, 300),
    };
    setErrores(nuevos);
    if (!val.sinErrores(nuevos)) return;
    const ok = await confirm({
      title: 'Guardar recargo dinámico',
      message: 'Se creará una nueva versión de la tarifa con los mismos precios y estos parámetros. Las cotizaciones nuevas los aplican de inmediato.',
      confirmLabel: 'Guardar',
    });
    if (!ok) return;
    const res = await guardar.run({
      precio_base: tarifa.precio_base,
      precio_por_km: tarifa.precio_por_km,
      zona: tarifa.zona,
      demanda_umbral_ratio: demandaActiva ? f.demanda_umbral_ratio : null,
      demanda_recargo_pct: f.demanda_recargo_pct,
      lluvia_umbral_mm: f.lluvia_umbral_mm,
      lluvia_recargo_pct: f.lluvia_recargo_pct,
      recargo_maximo_pct: f.recargo_maximo_pct,
    });
    if (res) {
      toast.success('Los parámetros del recargo dinámico se actualizaron.', res.message);
      onGuardado();
    }
  };

  return (
    <Card>
      <CardHeader
        icon="trending_up"
        title="Recargo dinámico"
        subtitle={`Tarifa vigente desde ${formatFechaHora(tarifa.vigente_desde)}. Las reservas se cotizan sin recargo dinámico.`}
      />
      <CardBody>
        <form onSubmit={enviar} noValidate className="flex flex-col gap-6">
          {guardar.error ? <FormErrorSummary error={guardar.error} campos={Object.keys(f)} /> : null}

          <section className="flex flex-col gap-4">
            <Toggle
              checked={demandaActiva}
              onChange={setDemandaActiva}
              label="Recargo por demanda"
              description="Se aplica cuando las solicitudes de los últimos 30 minutos sin conductor cerca del origen, divididas por los conductores disponibles en la zona, alcanzan el umbral."
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                label="Umbral de demanda (solicitudes por conductor)"
                mono
                inputMode="decimal"
                disabled={!demandaActiva}
                value={f.demanda_umbral_ratio}
                onChange={set('demanda_umbral_ratio')}
                error={err('demanda_umbral_ratio')}
                hint="Mayor a 0, hasta 999,99."
              />
              <TextField label="Recargo por demanda" mono inputMode="decimal" suffix="%" value={f.demanda_recargo_pct} onChange={set('demanda_recargo_pct')} error={err('demanda_recargo_pct')} hint="De 0 a 300 %." />
            </div>
          </section>

          <section className="flex flex-col gap-4">
            <div>
              <p className="text-sm font-semibold">Recargo por lluvia</p>
              <p className="text-xs text-on-surface-variant">Depende de un servicio de clima configurado en el servidor; si no responde, no se aplica.</p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField label="Umbral de precipitación" mono inputMode="decimal" suffix="mm" value={f.lluvia_umbral_mm} onChange={set('lluvia_umbral_mm')} error={err('lluvia_umbral_mm')} />
              <TextField label="Recargo por lluvia" mono inputMode="decimal" suffix="%" value={f.lluvia_recargo_pct} onChange={set('lluvia_recargo_pct')} error={err('lluvia_recargo_pct')} hint="0 % lo desactiva." />
            </div>
          </section>

          <TextField
            label="Recargo máximo total"
            mono
            inputMode="decimal"
            suffix="%"
            value={f.recargo_maximo_pct}
            onChange={set('recargo_maximo_pct')}
            error={err('recargo_maximo_pct')}
            hint="Tope del recargo combinado de demanda y lluvia (0 a 300 %)."
            className="sm:max-w-sm"
          />

          <Alert tipo="info">El cálculo del recargo lo hace el backend al cotizar; el panel solo administra los parámetros.</Alert>
          <div className="flex justify-end">
            <Button type="submit" icon="save" loading={guardar.pending}>
              Guardar cambios
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
