import { useEffect, useRef } from 'react';

/** Recarga periódica (solo con la pestaña visible) y al volver a ella. */
export function useAutoReload(recargar: () => void, intervaloMs: number): void {
  const ref = useRef(recargar);
  useEffect(() => {
    ref.current = recargar;
  });
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') ref.current();
    }, intervaloMs);
    const alVolver = () => {
      if (document.visibilityState === 'visible') ref.current();
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [intervaloMs]);
}
