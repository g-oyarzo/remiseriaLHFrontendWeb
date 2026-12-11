import { useEffect, useState } from 'react';
import { Outlet, useLocation, useMatches, useNavigate } from 'react-router-dom';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import { useConfirm } from '@/components/feedback/ConfirmProvider';
import { useAuth } from '@/context/AuthContext';
import { NotificacionesProvider } from '@/context/NotificacionesContext';
import { RealtimeProvider } from '@/context/RealtimeContext';

interface Handle {
  title?: string;
}

function tituloActual(matches: ReturnType<typeof useMatches>): string {
  for (let i = matches.length - 1; i >= 0; i--) {
    const handle = matches[i].handle as Handle | undefined;
    if (handle?.title) return handle.title;
  }
  return 'Panel de Control';
}

/**
 * Layout administrativo: sidebar de 260 px en escritorio, compacto (íconos)
 * en tablet y menú desplegable en móvil.
 */
export default function AdminLayout() {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const matches = useMatches();
  const { pathname } = useLocation();
  const { logout } = useAuth();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const titulo = tituloActual(matches);

  useEffect(() => {
    document.title = `${titulo} · Remisería LH`;
  }, [titulo]);

  useEffect(() => {
    if (!menuAbierto) return;
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setMenuAbierto(false);
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [menuAbierto]);

  const salir = async () => {
    const ok = await confirm({ title: 'Cerrar sesión', message: '¿Querés cerrar la sesión del panel?', confirmLabel: 'Cerrar sesión' });
    if (!ok) return;
    setSaliendo(true);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <RealtimeProvider>
      <NotificacionesProvider>
        <div className="min-h-screen bg-surface">
          <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[2000] focus:rounded focus:bg-white focus:px-3 focus:py-2">
            Saltar al contenido
          </a>

          {/* Tablet: compacto */}
          <aside className="fixed inset-y-0 left-0 z-40 hidden w-[72px] border-r border-outline-variant/60 md:block lg:hidden">
            <Sidebar compacto onLogout={salir} saliendo={saliendo} />
          </aside>
          {/* Escritorio: completo */}
          <aside className="fixed inset-y-0 left-0 z-40 hidden w-sidebar-width border-r border-outline-variant/60 lg:block">
            <Sidebar onLogout={salir} saliendo={saliendo} />
          </aside>
          {/* Móvil: cajón */}
          {menuAbierto ? (
            <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Menú">
              <div className="absolute inset-0 bg-black/40" onClick={() => setMenuAbierto(false)} aria-hidden="true" />
              <aside className="absolute inset-y-0 left-0 w-[min(280px,85vw)] shadow-2xl">
                <Sidebar onNavigate={() => setMenuAbierto(false)} onLogout={salir} saliendo={saliendo} />
              </aside>
            </div>
          ) : null}

          <div className="flex min-h-screen min-w-0 flex-col md:pl-[72px] lg:pl-sidebar-width">
            <Topbar title={titulo} onMenu={() => setMenuAbierto(true)} />
            <main id="contenido" key={pathname} className="mx-auto w-full min-w-0 max-w-[1440px] flex-1 px-4 py-6 md:px-6 lg:px-8">
              <Outlet />
            </main>
          </div>
        </div>
      </NotificacionesProvider>
    </RealtimeProvider>
  );
}
