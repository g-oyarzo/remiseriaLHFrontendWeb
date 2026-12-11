/**
 * Formatos de Argentina (es-AR, ARS) y zona horaria del sistema
 * (America/Argentina/Buenos_Aires, la del backend).
 */

export const ZONA_HORARIA = 'America/Argentina/Buenos_Aires';
const LOCALE = 'es-AR';

const moneda = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'ARS', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const monedaSinDecimales = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
const numero = new Intl.NumberFormat(LOCALE);
const decimal = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 });

export function aNumero(valor: string | number | null | undefined): number | null {
  if (valor === null || valor === undefined || valor === '') return null;
  const n = typeof valor === 'number' ? valor : Number(valor);
  return Number.isFinite(n) ? n : null;
}

export function formatMonto(valor: string | number | null | undefined, opciones?: { sinDecimales?: boolean }): string {
  const n = aNumero(valor);
  if (n === null) return '—';
  return (opciones?.sinDecimales ? monedaSinDecimales : moneda).format(n);
}

export function formatNumero(valor: number | string | null | undefined): string {
  const n = aNumero(valor);
  return n === null ? '—' : numero.format(n);
}

export function formatDecimal(valor: number | string | null | undefined): string {
  const n = aNumero(valor);
  return n === null ? '—' : decimal.format(n);
}

export function formatPorcentaje(valor: number | string | null | undefined): string {
  const n = aNumero(valor);
  return n === null ? '—' : `${decimal.format(n)} %`;
}

export function formatKm(valor: number | string | null | undefined): string {
  const n = aNumero(valor);
  return n === null ? '—' : `${decimal.format(n)} km`;
}

export function formatMetros(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) return '—';
  return valor >= 1000 ? `${decimal.format(valor / 1000)} km` : `${numero.format(Math.round(valor))} m`;
}

export function formatMinutos(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '—';
  return `${numero.format(valor)} min`;
}

function fecha(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

const fechaCorta = new Intl.DateTimeFormat(LOCALE, { timeZone: ZONA_HORARIA, day: '2-digit', month: '2-digit', year: 'numeric' });
const fechaHora = new Intl.DateTimeFormat(LOCALE, {
  timeZone: ZONA_HORARIA,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});
const hora = new Intl.DateTimeFormat(LOCALE, { timeZone: ZONA_HORARIA, hour: '2-digit', minute: '2-digit', hour12: false });
const partesFecha = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_HORARIA, year: 'numeric', month: '2-digit', day: '2-digit' });

export function formatFecha(iso: string | null | undefined): string {
  const d = fecha(iso);
  return d ? fechaCorta.format(d) : '—';
}

export function formatFechaHora(iso: string | null | undefined): string {
  const d = fecha(iso);
  return d ? fechaHora.format(d) : '—';
}

export function formatHora(iso: string | null | undefined): string {
  const d = fecha(iso);
  return d ? hora.format(d) : '—';
}

/** "YYYY-MM-DD" de una fecha en la zona horaria del sistema (para <input type="date">). */
export function fechaParaInput(iso: string | Date | null | undefined): string {
  const d = iso instanceof Date ? iso : fecha(iso ?? null);
  return d ? partesFecha.format(d) : '';
}

const partesFechaHora = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_HORARIA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** "YYYY-MM-DDTHH:mm" en la hora de Argentina (para <input type="datetime-local">). */
export function fechaHoraParaInput(d: Date): string {
  const p = Object.fromEntries(partesFechaHora.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** Hoy en Argentina, "YYYY-MM-DD". */
export function hoy(): string {
  return partesFecha.format(new Date());
}

/** Suma días a una fecha "YYYY-MM-DD". */
export function sumarDias(fechaTexto: string, dias: number): string {
  const [a, m, d] = fechaTexto.split('-').map(Number);
  const base = new Date(Date.UTC(a, m - 1, d + dias));
  return base.toISOString().slice(0, 10);
}

/** Tiempo relativo breve: "hace 3 min". */
export function formatHace(iso: string | null | undefined, ahora: number = Date.now()): string {
  const d = fecha(iso);
  if (!d) return '—';
  const segundos = Math.round((ahora - d.getTime()) / 1000);
  if (segundos < 45) return 'hace instantes';
  const minutos = Math.round(segundos / 60);
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  return formatFechaHora(iso);
}

/** DNI con puntos cuando son solo dígitos (30123456 → 30.123.456). */
export function formatDni(dni: string | null | undefined): string {
  if (!dni) return '—';
  const digitos = dni.replace(/\D/g, '');
  if (digitos.length >= 7 && digitos.length <= 8 && digitos === dni.replace(/\./g, '')) {
    return numero.format(Number(digitos));
  }
  return dni;
}

/** CUIL 20301234567 → 20-30123456-7. */
export function formatCuil(cuil: string | null | undefined): string {
  if (!cuil) return '—';
  const d = cuil.replace(/\D/g, '');
  return d.length === 11 ? `${d.slice(0, 2)}-${d.slice(2, 10)}-${d.slice(10)}` : cuil;
}

/** Patentes argentinas: AB123CD → AB 123 CD; ABC123 → ABC 123. */
export function formatPatente(patente: string | null | undefined): string {
  if (!patente) return '—';
  const p = patente.toUpperCase().replace(/[\s-]/g, '');
  const mercosur = /^([A-Z]{2})(\d{3})([A-Z]{2})$/.exec(p);
  if (mercosur) return `${mercosur[1]} ${mercosur[2]} ${mercosur[3]}`;
  const anterior = /^([A-Z]{3})(\d{3})$/.exec(p);
  if (anterior) return `${anterior[1]} ${anterior[2]}`;
  return patente.toUpperCase();
}

export function formatTelefono(telefono: string | null | undefined): string {
  return telefono?.trim() || '—';
}

export function nombreCompleto(persona: { nombre?: string | null; apellido?: string | null } | null | undefined): string {
  if (!persona) return '—';
  return [persona.nombre, persona.apellido].filter(Boolean).join(' ').trim() || '—';
}

export function iniciales(persona: { nombre?: string | null; apellido?: string | null } | null | undefined): string {
  if (!persona) return '?';
  const a = persona.nombre?.trim()?.[0] ?? '';
  const b = persona.apellido?.trim()?.[0] ?? '';
  return `${a}${b}`.toUpperCase() || '?';
}

export function formatDireccion(calle?: string | null, numeroCalle?: string | null, localidad?: string | null): string {
  const principal = [calle, numeroCalle].filter((p) => p && p.trim()).join(' ');
  const partes = [principal, localidad].filter((p) => p && p.trim());
  return partes.length ? partes.join(', ') : '';
}

export function formatCoordenada(c: { lat: number; lng: number } | null | undefined): string {
  if (!c) return '—';
  return `${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}`;
}
