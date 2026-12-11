import { useCallback, useRef, useState } from 'react';
import { ApiError, toApiError } from '@/services/errors';

export interface Submit<A extends unknown[], R> {
  run: (...args: A) => Promise<R | undefined>;
  pending: boolean;
  error: ApiError | null;
  reset: () => void;
}

/**
 * Ejecuta una operación de escritura: evita envíos dobles mientras está en
 * curso y guarda el ApiError (con los errores de campo de un 422).
 * Devuelve undefined si falló; el error queda en `error`.
 */
export function useSubmit<A extends unknown[], R>(fn: (...args: A) => Promise<R>): Submit<A, R> {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const enCurso = useRef(false);

  const run = useCallback(
    async (...args: A): Promise<R | undefined> => {
      if (enCurso.current) return undefined;
      enCurso.current = true;
      setPending(true);
      setError(null);
      try {
        return await fn(...args);
      } catch (e) {
        setError(e instanceof ApiError ? e : toApiError(e));
        return undefined;
      } finally {
        enCurso.current = false;
        setPending(false);
      }
    },
    [fn],
  );

  const reset = useCallback(() => setError(null), []);
  return { run, pending, error, reset };
}
