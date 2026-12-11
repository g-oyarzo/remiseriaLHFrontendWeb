import { useEffect, useState } from 'react';

export function useDebounce<T>(valor: T, demoraMs = 400): T {
  const [demorado, setDemorado] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setDemorado(valor), demoraMs);
    return () => clearTimeout(t);
  }, [valor, demoraMs]);
  return demorado;
}
