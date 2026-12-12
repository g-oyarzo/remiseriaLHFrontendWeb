/**
 * Validaciones del lado del cliente que replican las reglas del backend para
 * dar respuesta inmediata. El backend siempre vuelve a validar.
 */

export type Errores<K extends string = string> = Partial<Record<K, string>>;

export const requerido = (valor: string, mensaje = 'Este campo es obligatorio.') => (valor.trim() ? undefined : mensaje);

export const maximo = (valor: string, max: number) =>
  valor.trim().length > max ? `No puede superar los ${max} caracteres.` : undefined;

export const email = (valor: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor.trim()) ? undefined : 'Ingresá un correo electrónico válido.';

/** DNI argentino con o sin puntos (regla del backend: /^\d{1,2}\.?\d{3}\.?\d{3}$/). */
export const dni = (valor: string) => (/^\d{1,2}\.?\d{3}\.?\d{3}$/.test(valor.trim()) ? undefined : 'Ingresá un DNI válido (7 u 8 dígitos).');

export const telefono = (valor: string) =>
  /^\+?[\d\s\-()]{6,30}$/.test(valor.trim()) ? undefined : 'Ingresá un teléfono válido (solo números, espacios, guiones o paréntesis).';

/** Monto mayor a 0 con hasta dos decimales (Dinero::reglasMontoPositivo). */
export function montoPositivo(valor: string): string | undefined {
  const v = valor.trim().replace(',', '.');
  if (!v) return 'Ingresá un importe.';
  if (!/^\d+(\.\d{1,2})?$/.test(v)) return 'Usá números con hasta dos decimales.';
  if (Number(v) <= 0) return 'El importe debe ser mayor a cero.';
  if (Number(v) > 99_999_999.99) return 'El importe es demasiado alto.';
  return undefined;
}

/** Número con hasta dos decimales dentro de un rango. */
export function decimalEnRango(valor: string, min: number, max: number, opciones?: { mayorEstricto?: boolean }): string | undefined {
  const v = valor.trim().replace(',', '.');
  if (!v) return 'Ingresá un valor.';
  if (!/^\d+(\.\d{1,2})?$/.test(v)) return 'Usá números con hasta dos decimales.';
  const n = Number(v);
  if (opciones?.mayorEstricto ? n <= min : n < min) return `Debe ser ${opciones?.mayorEstricto ? 'mayor a' : 'al menos'} ${min}.`;
  if (n > max) return `No puede superar ${max}.`;
  return undefined;
}

/** Normaliza "1.500,50" o "1500,5" a "1500.50" (formato que espera la API). */
export function normalizarMonto(valor: string): string {
  let v = valor.trim();
  if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.');
  const n = Number(v);
  return Number.isFinite(n) ? n.toFixed(2) : v;
}

export function edadMinima(fechaIso: string, anios: number): string | undefined {
  if (!fechaIso) return 'Ingresá la fecha de nacimiento.';
  const fecha = new Date(`${fechaIso}T00:00:00`);
  if (Number.isNaN(fecha.getTime())) return 'Fecha inválida.';
  const limite = new Date();
  limite.setFullYear(limite.getFullYear() - anios);
  return fecha < limite ? undefined : `Debe ser mayor de ${anios} años.`;
}

export function sinErrores(errores: Record<string, string | undefined>): boolean {
  return Object.values(errores).every((e) => !e);
}
