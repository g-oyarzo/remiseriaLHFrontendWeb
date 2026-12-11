/**
 * Guarda el token Bearer de Sanctum.
 *
 * - "Recordarme" marcado: localStorage (sobrevive al cierre del navegador
 *   hasta que el token vence en el backend, SANCTUM_TOKEN_EXPIRATION).
 * - Sin marcar: sessionStorage (se pierde al cerrar la pestaña).
 *
 * El token nunca se escribe en logs ni en la URL. La contraseña no se guarda.
 */

const CLAVE = 'remiserialh.token';
// WEB-004 (2026-12-01): fecha de emisión, para rotar el token antes de que venza.
const CLAVE_EMITIDO = 'remiserialh.token.emitido';
// Clave usada por versiones anteriores del panel: se migra o se borra.
const CLAVE_ANTERIOR = 'token';

function almacenSeguro(fabrica: () => Storage): Storage | null {
  try {
    return fabrica();
  } catch {
    return null;
  }
}

const local = () => almacenSeguro(() => window.localStorage);
const sesion = () => almacenSeguro(() => window.sessionStorage);

export const tokenStorage = {
  get(): string | null {
    const anterior = local()?.getItem(CLAVE_ANTERIOR);
    if (anterior) {
      local()?.removeItem(CLAVE_ANTERIOR);
      local()?.setItem(CLAVE, anterior);
    }
    return sesion()?.getItem(CLAVE) ?? local()?.getItem(CLAVE) ?? null;
  },

  set(token: string, recordar: boolean, emitidoEn: number = Date.now()): void {
    this.clear();
    const almacen = recordar ? local() : sesion();
    almacen?.setItem(CLAVE, token);
    almacen?.setItem(CLAVE_EMITIDO, String(emitidoEn));
  },

  /**
   * Reemplaza el token conservando dónde estaba guardado ("mantener la
   * sesión" o no). Se usa al rotarlo o al cambiar la contraseña.
   */
  reemplazar(token: string): void {
    this.set(token, this.recordado());
  },

  /** ¿El token actual está en localStorage ("mantener la sesión")? */
  recordado(): boolean {
    return local()?.getItem(CLAVE) != null;
  },

  /**
   * Momento en que se guardó el token (ms). Un token sin fecha (guardado por
   * una versión anterior del panel) se considera emitido ahora: se rotará
   * cuando cumpla la antigüedad configurada.
   */
  emitidoEn(): number {
    const valor = Number(sesion()?.getItem(CLAVE_EMITIDO) ?? local()?.getItem(CLAVE_EMITIDO));
    return Number.isFinite(valor) && valor > 0 ? valor : Date.now();
  },

  clear(): void {
    local()?.removeItem(CLAVE);
    local()?.removeItem(CLAVE_EMITIDO);
    local()?.removeItem(CLAVE_ANTERIOR);
    sesion()?.removeItem(CLAVE);
    sesion()?.removeItem(CLAVE_EMITIDO);
  },
};
