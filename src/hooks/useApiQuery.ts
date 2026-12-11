import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, esCancelacion, toApiError } from '@/services/errors';

interface Estado<T> {
  clave: string | null;
  data: T | undefined;
  error: ApiError | null;
}

export interface ApiQuery<T> {
  data: T | undefined;
  error: ApiError | null;
  /** Hay un pedido en curso (primera carga o recarga). */
  loading: boolean;
  /** Primera carga sin datos todavía (mostrar skeleton). */
  initialLoading: boolean;
  reload: () => void;
  setData: (actualizar: (anterior: T | undefined) => T | undefined) => void;
}

/**
 * Carga datos de la API cuando cambian las dependencias (serializables).
 * Cancela el pedido anterior con AbortController y conserva los datos
 * previos mientras recarga.
 */
export function useApiQuery<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  deps: ReadonlyArray<unknown>,
  opciones?: { enabled?: boolean },
): ApiQuery<T> {
  const habilitado = opciones?.enabled ?? true;
  const [nonce, setNonce] = useState(0);
  const clave = habilitado ? JSON.stringify([deps, nonce]) : null;
  const [estado, setEstado] = useState<Estado<T>>({ clave: null, data: undefined, error: null });
  const fetcherRef = useRef(fetcher);

  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  useEffect(() => {
    if (clave === null) return;
    const controlador = new AbortController();
    fetcherRef.current(controlador.signal).then(
      (data) => {
        if (!controlador.signal.aborted) setEstado({ clave, data, error: null });
      },
      (error: unknown) => {
        if (controlador.signal.aborted || esCancelacion(error)) return;
        setEstado((anterior) => ({ clave, data: anterior.data, error: toApiError(error) }));
      },
    );
    return () => controlador.abort();
  }, [clave]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const setData = useCallback(
    (actualizar: (anterior: T | undefined) => T | undefined) =>
      setEstado((anterior) => ({ ...anterior, data: actualizar(anterior.data) })),
    [],
  );

  const loading = clave !== null && estado.clave !== clave;
  return {
    data: estado.data,
    error: loading ? null : estado.error,
    loading,
    initialLoading: loading && estado.data === undefined,
    reload,
    setData,
  };
}
