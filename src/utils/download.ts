import type { ArchivoDescargado } from '@/services/http';

/**
 * Guarda en el equipo un archivo recibido de la API. El backend no expone
 * Content-Disposition por CORS, así que se usa un nombre por defecto cuando
 * el navegador no lo puede leer.
 */
export function guardarArchivo(archivo: ArchivoDescargado, nombrePorDefecto: string): void {
  const url = URL.createObjectURL(archivo.blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = archivo.nombre ?? nombrePorDefecto;
  enlace.rel = 'noopener';
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
