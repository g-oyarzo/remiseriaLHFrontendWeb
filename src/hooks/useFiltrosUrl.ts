import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Filtros y página guardados en la URL (?estado=...&page=2): sobreviven a la
 * recarga y se pueden compartir. Cambiar un filtro vuelve a la página 1.
 * `claves` debe ser una constante (definida fuera del componente).
 */
export function useFiltrosUrl<K extends string>(claves: readonly K[]) {
  const [params, setParams] = useSearchParams();

  const filtros = useMemo(() => {
    const resultado = {} as Record<K, string>;
    for (const clave of claves) resultado[clave] = params.get(clave) ?? '';
    return resultado;
  }, [params, claves]);

  const pagina = Math.max(1, Number(params.get('page')) || 1);

  const setFiltro = useCallback(
    (clave: K, valor: string) => {
      setParams(
        (actual) => {
          const nuevo = new URLSearchParams(actual);
          if (valor) nuevo.set(clave, valor);
          else nuevo.delete(clave);
          nuevo.delete('page');
          return nuevo;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const setPagina = useCallback(
    (p: number) => {
      setParams(
        (actual) => {
          const nuevo = new URLSearchParams(actual);
          if (p > 1) nuevo.set('page', String(p));
          else nuevo.delete('page');
          return nuevo;
        },
        { replace: false },
      );
    },
    [setParams],
  );

  const limpiar = useCallback(() => setParams(new URLSearchParams(), { replace: true }), [setParams]);

  return { filtros, pagina, setFiltro, setPagina, limpiar };
}
