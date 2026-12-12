import { useEffect, useState } from 'react';

/** Hora actual que se actualiza cada `intervaloMs` (cuentas regresivas, "hace X min"). */
export function useNow(intervaloMs = 1_000): number {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), intervaloMs);
    return () => clearInterval(t);
  }, [intervaloMs]);
  return ahora;
}
