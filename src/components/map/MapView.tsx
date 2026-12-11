import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { env } from '@/config/env';

export type TipoMarcador = 'libre' | 'viaje' | 'origen' | 'destino' | 'conductor';

export interface MarcadorMapa {
  id: string;
  lat: number;
  lng: number;
  tipo: TipoMarcador;
  /** Texto del tooltip (se muestra como texto plano, nunca como HTML). */
  titulo?: string;
}

const ESTILO: Record<TipoMarcador, { icono: string; clase: string }> = {
  libre: { icono: 'local_taxi', clase: 'mapa-pin mapa-pin--libre' },
  viaje: { icono: 'local_taxi', clase: 'mapa-pin mapa-pin--viaje' },
  conductor: { icono: 'local_taxi', clase: 'mapa-pin mapa-pin--viaje' },
  origen: { icono: 'trip_origin', clase: 'mapa-pin mapa-pin--origen' },
  destino: { icono: 'location_on', clase: 'mapa-pin mapa-pin--destino' },
};

function icono(tipo: TipoMarcador): L.DivIcon {
  const { icono: nombre, clase } = ESTILO[tipo];
  return L.divIcon({
    className: '',
    html: `<span class="${clase}"><span class="material-symbols-outlined">${nombre}</span></span>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    tooltipAnchor: [0, -16],
  });
}

interface MapViewProps {
  marcadores: MarcadorMapa[];
  onMapClick?: (punto: { lat: number; lng: number }) => void;
  /** Encuadra los marcadores cuando cambia esta clave (por ejemplo, al cargar datos). */
  claveEncuadre?: string | number;
  className?: string;
  ariaLabel: string;
  zoomInicial?: number;
}

/**
 * Mapa con Leaflet y teselas configurables (VITE_MAP_TILES_URL). Solo dibuja
 * las posiciones que recibe: no inventa ni interpola ubicaciones.
 */
export function MapView({ marcadores, onMapClick, claveEncuadre, className = 'h-80', ariaLabel, zoomInicial = 13 }: MapViewProps) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const capas = useRef(new Map<string, L.Marker>());
  const alClic = useRef(onMapClick);

  useEffect(() => {
    alClic.current = onMapClick;
  });

  useEffect(() => {
    if (!contenedor.current) return;
    const instancia = L.map(contenedor.current, { zoomControl: true, attributionControl: true }).setView(
      [env.mapa.centro.lat, env.mapa.centro.lng],
      zoomInicial,
    );
    L.tileLayer(env.mapa.tiles, { maxZoom: 19, attribution: env.mapa.atribucion }).addTo(instancia);
    instancia.on('click', (e: L.LeafletMouseEvent) => alClic.current?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
    mapa.current = instancia;
    const marcadoresActuales = capas.current;

    // El contenedor puede cambiar de tamaño (sidebar, responsive).
    const observador = new ResizeObserver(() => instancia.invalidateSize());
    observador.observe(contenedor.current);

    return () => {
      observador.disconnect();
      instancia.remove();
      mapa.current = null;
      marcadoresActuales.clear();
    };
  }, [zoomInicial]);

  // Sincroniza marcadores sin recrear el mapa.
  useEffect(() => {
    const instancia = mapa.current;
    if (!instancia) return;
    const vigentes = new Set(marcadores.map((m) => m.id));
    for (const [id, marcador] of capas.current) {
      if (!vigentes.has(id)) {
        marcador.remove();
        capas.current.delete(id);
      }
    }
    for (const m of marcadores) {
      const existente = capas.current.get(m.id);
      if (existente) {
        existente.setLatLng([m.lat, m.lng]);
        existente.setIcon(icono(m.tipo));
        if (m.titulo) existente.setTooltipContent(m.titulo);
      } else {
        const nuevo = L.marker([m.lat, m.lng], { icon: icono(m.tipo), keyboard: false });
        if (m.titulo) nuevo.bindTooltip(m.titulo, { direction: 'top' });
        nuevo.addTo(instancia);
        capas.current.set(m.id, nuevo);
      }
    }
  }, [marcadores]);

  // Encuadre explícito.
  useEffect(() => {
    const instancia = mapa.current;
    if (!instancia || claveEncuadre === undefined) return;
    const puntos = [...capas.current.values()].map((m) => m.getLatLng());
    if (puntos.length === 1) instancia.setView(puntos[0], Math.max(instancia.getZoom(), 14));
    else if (puntos.length > 1) instancia.fitBounds(L.latLngBounds(puntos), { padding: [40, 40], maxZoom: 16 });
  }, [claveEncuadre]);

  return (
    <div
      ref={contenedor}
      role="region"
      aria-label={ariaLabel}
      className={`relative z-0 w-full overflow-hidden rounded-lg bg-surface-container ${onMapClick ? 'cursor-crosshair' : ''} ${className}`}
    />
  );
}
