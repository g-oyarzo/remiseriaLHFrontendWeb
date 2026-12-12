export interface Punto {
  coordenada: { lat: number; lng: number } | null;
  calle: string;
  numero: string;
  localidad: string;
}

export const PUNTO_VACIO: Punto = { coordenada: null, calle: '', numero: '', localidad: '' };
