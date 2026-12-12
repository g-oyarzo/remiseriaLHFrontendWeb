/**
 * Aviso de "sesión vencida" desde el cliente HTTP hacia el AuthContext, sin
 * que el interceptor de Axios dependa de React ni recargue la página.
 */

type Oyente = () => void;

const oyentes = new Set<Oyente>();

export const sessionEvents = {
  onExpired(oyente: Oyente): () => void {
    oyentes.add(oyente);
    return () => {
      oyentes.delete(oyente);
    };
  },
  emitExpired(): void {
    for (const oyente of [...oyentes]) oyente();
  },
};
