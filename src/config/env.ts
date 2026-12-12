/**
 * Configuración del panel leída de las variables VITE_* (ver .env.example).
 * Ningún valor de este archivo es secreto: todo lo que empieza con VITE_ se
 * incluye en el bundle que descarga el navegador.
 */

function texto(valor: string | undefined): string {
  return (valor ?? '').trim();
}

function centroMapa(valor: string | undefined): { lat: number; lng: number } {
  // Por defecto, Plaza Moreno (La Plata), zona de operación de Remisería LH.
  const porDefecto = { lat: -34.9214, lng: -57.9545 };
  const [lat, lng] = texto(valor).split(',').map((parte) => Number(parte.trim()));
  if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    return { lat, lng };
  }
  return porDefecto;
}

const esquemaReverb = texto(import.meta.env.VITE_REVERB_SCHEME) === 'https' ? 'https' : 'http';
const puertoReverb = Number(texto(import.meta.env.VITE_REVERB_PORT)) || (esquemaReverb === 'https' ? 443 : 8080);

export const env = {
  /** Base de la API, por ejemplo http://localhost/api/v1 (sin barra final). */
  apiUrl: texto(import.meta.env.VITE_API_URL).replace(/\/+$/, ''),
  reverb: {
    key: texto(import.meta.env.VITE_REVERB_APP_KEY),
    host: texto(import.meta.env.VITE_REVERB_HOST),
    port: puertoReverb,
    scheme: esquemaReverb as 'http' | 'https',
  },
  mapa: {
    tiles: texto(import.meta.env.VITE_MAP_TILES_URL) || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    atribucion:
      texto(import.meta.env.VITE_MAP_ATTRIBUTION) ||
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
    centro: centroMapa(import.meta.env.VITE_MAP_CENTER),
  },
  /**
   * Geocodificación opcional (API compatible con Nominatim /search). Vacía =
   * deshabilitada: las direcciones se ubican haciendo clic en el mapa. Igual
   * que en el backend (MAPAS_DRIVER=ninguno), no se envían direcciones a
   * terceros sin una configuración explícita.
   */
  geocodificacion: {
    url: texto(import.meta.env.VITE_GEOCODING_URL),
    pais: texto(import.meta.env.VITE_GEOCODING_COUNTRY) || 'ar',
  },
} as const;

export const tiempoRealConfigurado = Boolean(env.reverb.key && env.reverb.host);
