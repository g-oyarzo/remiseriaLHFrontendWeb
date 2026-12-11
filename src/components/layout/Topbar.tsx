import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useNotificaciones } from '@/context/NotificacionesContext';
import { useRealtime } from '@/context/RealtimeContext';
import { formatHace } from '@/utils/format';
import { IconButton } from '../common/Button';
import { Icon } from '../common/Icon';

function EstadoTiempoReal() {
  const { estado, configurado } = useRealtime();
  const info = !configurado
    ? { texto: 'Tiempo real no configurado', clase: 'bg-surface-container-highest', titulo: 'Definí VITE_REVERB_APP_KEY y VITE_REVERB_HOST para recibir eventos en vivo.' }
    : estado === 'conectado'
      ? { texto: 'En vivo', clase: 'bg-emerald-500', titulo: 'Conectado al servidor de tiempo real.' }
      : estado === 'conectando'
        ? { texto: 'Conectando…', clase: 'bg-amber-400', titulo: 'Conectando al servidor de tiempo real.' }
        : { texto: 'Sin tiempo real', clase: 'bg-red-500', titulo: 'Sin conexión al servidor de tiempo real; se reintenta automáticamente.' };
  return (
    <span title={info.titulo} className="hidden items-center gap-2 rounded-full bg-surface-container px-3 py-1 font-mono text-[11px] text-on-surface-variant xl:inline-flex">
      <span className={`h-2 w-2 rounded-full ${info.clase}`} aria-hidden="true" />
      {info.texto}
    </span>
  );
}

function BuscadorViaje() {
  const [valor, setValor] = useState('');
  const navigate = useNavigate();
  const enviar = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const id = Number(valor.replace(/\D/g, ''));
    if (!id) return;
    setValor('');
    navigate(`/viajes/${id}`);
  };
  return (
    <form onSubmit={enviar} role="search" className="relative hidden w-full max-w-xs md:block">
      <label htmlFor="buscar-viaje" className="sr-only">
        Buscar viaje por número
      </label>
      <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-on-surface-variant/70" />
      <input
        id="buscar-viaje"
        inputMode="numeric"
        value={valor}
        onChange={(e) => setValor(e.target.value)}
        placeholder="Ir al viaje N°…"
        className="h-10 w-full rounded-md border border-outline-variant bg-surface-container-lowest pl-10 pr-3 font-mono text-sm focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/20"
      />
    </form>
  );
}

function CampanaNotificaciones() {
  const { notificaciones, noLeidas, marcarLeidas, limpiar } = useNotificaciones();
  const [abierto, setAbierto] = useState(false);
  const contenedor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      if (contenedor.current && !contenedor.current.contains(e.target as Node)) setAbierto(false);
    };
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setAbierto(false);
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', escape);
    };
  }, [abierto]);

  const alternar = () => {
    if (!abierto) marcarLeidas();
    setAbierto((a) => !a);
  };

  return (
    <div ref={contenedor} className="relative">
      <button
        type="button"
        onClick={alternar}
        aria-expanded={abierto}
        aria-label={noLeidas ? `Notificaciones (${noLeidas} sin leer)` : 'Notificaciones'}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-container hover:text-on-surface focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-container/30"
      >
        <Icon name="notifications" className="text-[22px]" />
        {noLeidas ? (
          <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary-container px-1 font-mono text-[10px] text-white">
            {noLeidas}
          </span>
        ) : null}
      </button>
      {abierto ? (
        <div className="absolute right-0 top-12 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-outline-variant/60 bg-surface-container-lowest shadow-xl">
          <div className="flex items-center justify-between border-b border-outline-variant/50 px-4 py-3">
            <p className="text-sm font-semibold">Alertas de despacho</p>
            {notificaciones.length ? (
              <button type="button" onClick={limpiar} className="text-xs font-semibold text-primary hover:underline">
                Limpiar
              </button>
            ) : null}
          </div>
          {notificaciones.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-on-surface-variant">
              Sin alertas en esta sesión. Acá aparecen los viajes que ningún conductor aceptó.
            </p>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {notificaciones.map((n) => (
                <li key={n.id} className="border-b border-outline-variant/30 last:border-b-0">
                  <Link to={`/viajes/${n.viajeId}`} onClick={() => setAbierto(false)} className="block px-4 py-3 hover:bg-surface-container-low">
                    <p className="text-sm font-semibold text-on-surface">{n.titulo}</p>
                    <p className="text-xs text-on-surface-variant">{n.detalle}</p>
                    <p className="mt-1 font-mono text-[11px] text-on-surface-variant/80">{formatHace(new Date(n.recibida).toISOString())}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function Topbar({ title, onMenu }: { title: string; onMenu: () => void }) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-outline-variant/60 bg-surface/95 px-4 backdrop-blur md:px-6">
      <IconButton icon="menu" label="Abrir menú" onClick={onMenu} className="md:hidden" />
      <p className="min-w-0 flex-1 truncate text-lg font-semibold text-primary md:text-xl">{title}</p>
      <BuscadorViaje />
      <EstadoTiempoReal />
      <CampanaNotificaciones />
    </header>
  );
}
