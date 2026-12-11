import axios from 'axios';
import { env } from '@/config/env';
import { ApiError } from './errors';

/**
 * Búsqueda opcional de direcciones con una API compatible con Nominatim
 * (VITE_GEOCODING_URL). El backend no expone geocodificación; si no se
 * configura, el panel ubica los puntos con un clic en el mapa.
 *
 * Política de uso de Nominatim público: como máximo 1 pedido por segundo y
 * sin autocompletar mientras se escribe; por eso solo se busca a pedido.
 */

export interface ResultadoGeocodificacion {
  id: string;
  etiqueta: string;
  lat: number;
  lng: number;
  calle: string | null;
  numero: string | null;
  localidad: string | null;
}

interface RespuestaNominatim {
  place_id: number | string;
  display_name: string;
  lat: string;
  lon: string;
  address?: {
    road?: string;
    pedestrian?: string;
    house_number?: string;
    city?: string;
    town?: string;
    village?: string;
    suburb?: string;
    state_district?: string;
  };
}

export const geocodificacionHabilitada = Boolean(env.geocodificacion.url);

let ultimoPedido = 0;

export async function buscarDireccion(consulta: string, cerca?: { lat: number; lng: number }): Promise<ResultadoGeocodificacion[]> {
  if (!geocodificacionHabilitada) return [];
  const texto = consulta.trim();
  if (texto.length < 3) return [];

  const espera = 1_100 - (Date.now() - ultimoPedido);
  if (espera > 0) await new Promise((resolver) => setTimeout(resolver, espera));
  ultimoPedido = Date.now();

  const params: Record<string, string | number> = {
    q: texto,
    format: 'jsonv2',
    addressdetails: 1,
    limit: 5,
    countrycodes: env.geocodificacion.pais,
    'accept-language': 'es',
  };
  if (cerca) {
    const d = 0.35;
    params.viewbox = `${cerca.lng - d},${cerca.lat + d},${cerca.lng + d},${cerca.lat - d}`;
  }

  try {
    const res = await axios.get<RespuestaNominatim[]>(env.geocodificacion.url, { params, timeout: 10_000 });
    return res.data
      .map((r) => {
        const lat = Number(r.lat);
        const lng = Number(r.lon);
        const a = r.address ?? {};
        return {
          id: String(r.place_id),
          etiqueta: r.display_name,
          lat,
          lng,
          calle: a.road ?? a.pedestrian ?? null,
          numero: a.house_number ?? null,
          localidad: a.city ?? a.town ?? a.village ?? a.state_district ?? a.suburb ?? null,
        };
      })
      .filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng));
  } catch {
    throw new ApiError({ message: 'No se pudo consultar el servicio de direcciones. Ubicá el punto en el mapa.', status: null });
  }
}
