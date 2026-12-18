import { useEffect, useRef, useState } from 'react';
import { Toaster } from 'sonner';
import {
  PlusCircle,
  Database,
  ClipboardList,
  Search,
  Moon,
  Sun,
  Monitor,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
} from 'lucide-react';
import { useTheme } from './shared/hooks/useTheme';
import { UserSettingsModal } from './features/auth/UserSettingsModal';
import { useAuth } from './features/auth/useAuth';
import { usePedidos } from './features/pedidos/usePedidos';
import { Login } from './features/auth/Login';
import { NuevoPedidoForm } from './features/pedidos/NuevoPedidoForm';
import { PedidoCard } from './features/pedidos/PedidoCard';
import { CatalogoView } from './features/catalogo/CatalogoView';
import { esMaterialExclusivo } from './features/pedidos/excelNaming';
import type { CategoriaMaterial } from './shared/types';
import { incluyeNormalizado } from './shared/lib/textUtils';
import { ToledoLogo } from './shared/components/ToledoLogo';

type Tab = 'NUEVO' | 'PENDIENTE' | 'DISPONIBLE' | 'RETIRADO' | 'CATALOGO';
type SeccionId = 'PEDIDOS' | 'CATALOGO';
type FiltroCategoria = 'TODOS' | CategoriaMaterial;

interface SeccionNav {
  id: SeccionId;
  label: string;
  descripcion: string;
  icon: typeof ClipboardList;
}

const SECCIONES_NAV: SeccionNav[] = [
  {
    id: 'PEDIDOS',
    label: 'Pedidos',
    descripcion: 'Pendientes, disponibles y retirados',
    icon: ClipboardList,
  },
  {
    id: 'CATALOGO',
    label: 'Catálogo',
    descripcion: 'Materiales y responsables',
    icon: Database,
  },
];

const RETIRADOS_POR_PAGINA = 12;

const FILTROS_CATEGORIA: { id: FiltroCategoria; label: string }[] = [
  { id: 'TODOS', label: 'Todos' },
  { id: 'MEDIDOR', label: 'Medidores' },
  { id: 'CABLE', label: 'Cables' },
  { id: 'POSTE', label: 'Postes' },
  { id: 'TAPA', label: 'Tapas' },
  { id: 'VARIOS', label: 'Varios' },
];

export default function App() {
  const {
    user,
    perfil,
    loading: authLoading,
    signOut,
    actualizarNombreLocal,
  } = useAuth();
  const {
    pedidos,
    responsables,
    materiales,
    loading: dataLoading,
    recargarPedidos,
    recargarCatalogos,
  } = usePedidos(Boolean(user));

  const [tab, setTab] = useState<Tab>('DISPONIBLE');
  const [busqueda, setBusqueda] = useState('');
  const [filtroCategoria, setFiltroCategoria] =
    useState<FiltroCategoria>('TODOS');
  const [paginaRetirados, setPaginaRetirados] = useState(1);
  const { theme, resolvedTheme, cycleTheme } = useTheme();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [navMenuOpen, setNavMenuOpen] = useState(false);
  const navMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!navMenuOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        navMenuRef.current &&
        !navMenuRef.current.contains(event.target as Node)
      ) {
        setNavMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setNavMenuOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [navMenuOpen]);

  const seccionActiva: SeccionId =
    tab === 'CATALOGO' ? 'CATALOGO' : 'PEDIDOS';
  const seccionActual =
    SECCIONES_NAV.find((s) => s.id === seccionActiva) ?? SECCIONES_NAV[0];
  const SeccionIcon = seccionActual.icon;

  function handleSeleccionarSeccion(seccion: SeccionId) {
    setNavMenuOpen(false);
    if (seccion === 'CATALOGO') {
      setTab('CATALOGO');
    } else if (seccion === 'PEDIDOS') {
      setTab((prev) => (prev === 'CATALOGO' ? 'DISPONIBLE' : prev));
    }
  }

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 text-slate-500 text-sm">
        Cargando...
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <Toaster position="top-right" richColors theme={resolvedTheme} />
        <Login />
      </>
    );
  }

  const pendientes = pedidos.filter((p) => p.estado === 'PENDIENTE');
  const disponibles = pedidos.filter((p) => p.estado === 'DISPONIBLE');
  const retirados = pedidos
    .filter((p) => p.estado === 'RETIRADO')
    .sort((a, b) => {
      const fechaA =
        Date.parse(a.retirado_at ?? a.created_at ?? a.fecha_pedido) || 0;
      const fechaB =
        Date.parse(b.retirado_at ?? b.created_at ?? b.fecha_pedido) || 0;
      return fechaB - fechaA;
    });

  const listaActiva =
    tab === 'PENDIENTE'
      ? pendientes
      : tab === 'DISPONIBLE'
      ? disponibles
      : retirados;

  const listaFiltrada = listaActiva.filter((p) => {
    const coincideCategoria =
      filtroCategoria === 'TODOS' ||
      p.pedido_items.some((item) => {
        if (filtroCategoria === 'MEDIDOR') {
          return esMaterialExclusivo(item.matricula, item.categoria);
        }
        return (item.categoria ?? 'VARIOS') === filtroCategoria;
      });

    if (!coincideCategoria) return false;
    if (!busqueda.trim()) return true;

    return (
      incluyeNormalizado(p.codigo_id, busqueda) ||
      incluyeNormalizado(p.reserva, busqueda) ||
      incluyeNormalizado(p.responsable_nombre, busqueda) ||
      p.pedido_items.some(
        (i) =>
          incluyeNormalizado(i.descripcion, busqueda) ||
          incluyeNormalizado(i.matricula, busqueda)
      )
    );
  });

  const totalPaginasRetirados = Math.max(
    1,
    Math.ceil(listaFiltrada.length / RETIRADOS_POR_PAGINA)
  );
  const paginaActual = Math.min(paginaRetirados, totalPaginasRetirados);

  const listaVisible =
    tab === 'RETIRADO'
      ? listaFiltrada.slice(
          (paginaActual - 1) * RETIRADOS_POR_PAGINA,
          paginaActual * RETIRADOS_POR_PAGINA
        )
      : listaFiltrada;

  return (
    <div className="min-h-screen bg-slate-100">
      <Toaster position="top-right" richColors theme={resolvedTheme} />

      {/* Navbar limpia */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setNavMenuOpen(false);
                setTab('DISPONIBLE');
              }}
              className="flex items-center cursor-pointer hover:opacity-90 transition"
              title="Ir a Disponibles"
            >
              <ToledoLogo />
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Desplegable de secciones */}
            <div className="relative" ref={navMenuRef}>
              <button
                type="button"
                onClick={() => setNavMenuOpen((open) => !open)}
                aria-expanded={navMenuOpen}
                aria-haspopup="menu"
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border flex items-center gap-1.5 transition cursor-pointer ${
                  navMenuOpen
                    ? 'bg-slate-50 border-slate-300 text-slate-900'
                    : 'bg-white border-slate-200 text-slate-700 hover:text-slate-900 hover:bg-slate-50'
                }`}
                title="Elegí una sección"
              >
                <SeccionIcon className="w-3.5 h-3.5" />
                <span>{seccionActual.label}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                    navMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {navMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-72 max-w-[calc(100vw-2rem)] bg-white border border-slate-200 rounded-xl shadow-lg p-1 z-30"
                >
                  {SECCIONES_NAV.map((sec) => {
                    const Icon = sec.icon;
                    const activa = sec.id === seccionActiva;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        role="menuitem"
                        onClick={() => handleSeleccionarSeccion(sec.id)}
                        className={`w-full px-2.5 py-2 rounded-lg text-left flex items-center gap-2.5 transition cursor-pointer ${
                          activa
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold leading-tight">
                            {sec.label}
                          </div>
                          <div
                            className={`text-[11px] leading-tight mt-0.5 truncate ${
                              activa ? 'opacity-75' : 'text-slate-500'
                            }`}
                          >
                            {sec.descripcion}
                          </div>
                        </div>
                        {activa && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="w-px h-4 bg-slate-200" />

            {/* Selector Claro / Oscuro / Sistema */}
            <button
              type="button"
              onClick={cycleTheme}
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition cursor-pointer flex items-center gap-1 text-xs"
              title={`Tema: ${
                theme === 'light'
                  ? 'Claro'
                  : theme === 'dark'
                  ? 'Oscuro'
                  : 'Sistema'
              } (clic para cambiar)`}
            >
              {theme === 'light' ? (
                <Sun className="w-4 h-4" />
              ) : theme === 'dark' ? (
                <Moon className="w-4 h-4" />
              ) : (
                <Monitor className="w-4 h-4" />
              )}
              <span className="hidden md:inline capitalize">
                {theme === 'light'
                  ? 'Claro'
                  : theme === 'dark'
                  ? 'Oscuro'
                  : 'Sistema'}
              </span>
            </button>

            <div className="w-px h-4 bg-slate-200" />

            {/* Usuario + Configuración */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="px-2 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
              title="Configuración de usuario"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {perfil?.nombre ?? user.email}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-5">
        {/* Barra de navegación (izquierda) + Acción principal (derecha) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {tab === 'CATALOGO' ? (
            <div>
              <h1 className="text-xl font-bold text-slate-900 leading-tight">
                Catálogo
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Administración de materiales y responsables
              </p>
            </div>
          ) : (
            <div className="flex flex-wrap items-center bg-white p-1 rounded-xl border border-slate-200 gap-1">
              <button
                onClick={() => setTab('PENDIENTE')}
                className={`px-3 py-1.5 text-sm font-medium rounded-lg transition cursor-pointer ${
                  tab === 'PENDIENTE'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Pendientes ({pendientes.length})
              </button>

              <button
                onClick={() => setTab('DISPONIBLE')}
                className={`px-3 py-1.5 text-sm font-medium rounded-lg transition cursor-pointer ${
                  tab === 'DISPONIBLE'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Disponibles ({disponibles.length})
              </button>

              <button
                onClick={() => {
                  setTab('RETIRADO');
                  setPaginaRetirados(1);
                }}
                className={`px-3 py-1.5 text-sm font-medium rounded-lg transition cursor-pointer ${
                  tab === 'RETIRADO'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Retirados ({retirados.length})
              </button>
            </div>
          )}

          <button
            onClick={() => setTab('NUEVO')}
            className={`px-4 py-2 text-sm font-semibold rounded-xl flex items-center gap-1.5 shadow-sm transition cursor-pointer ${
              tab === 'NUEVO'
                ? 'bg-emerald-700 text-white ring-2 ring-emerald-700/30'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            Nuevo Pedido
          </button>
        </div>

        {/* Contenido */}
        {tab === 'NUEVO' ? (
          <NuevoPedidoForm
            responsables={responsables}
            materiales={materiales}
            userId={user.id}
            onPedidoCreado={() => {
              recargarPedidos();
              setTab('PENDIENTE');
            }}
          />
        ) : tab === 'CATALOGO' ? (
          <CatalogoView
            materiales={materiales}
            responsables={responsables}
            onSaved={recargarCatalogos}
          />
        ) : (
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => {
                  setBusqueda(e.target.value);
                  setPaginaRetirados(1);
                }}
                placeholder="Buscar por ID, reserva, responsable o material..."
                className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            {/* Filtros por categoría */}
            <div className="flex flex-wrap gap-2">
              {FILTROS_CATEGORIA.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setFiltroCategoria(cat.id);
                    setPaginaRetirados(1);
                  }}
                  className={`px-3 py-1 text-xs font-medium rounded-lg border transition cursor-pointer ${
                    filtroCategoria === cat.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {dataLoading ? (
              <p className="text-center text-sm text-slate-500 py-10">
                Cargando pedidos...
              </p>
            ) : listaFiltrada.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                No hay pedidos en esta sección.
              </div>
            ) : (
              <div className="space-y-3">
                {listaVisible.map((pedido) => (
                  <PedidoCard
                    key={pedido.id}
                    pedido={pedido}
                    userId={user.id}
                    onUpdated={recargarPedidos}
                  />
                ))}

                {tab === 'RETIRADO' && totalPaginasRetirados > 1 && (
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-xs text-slate-500">
                      Mostrando {(paginaActual - 1) * RETIRADOS_POR_PAGINA + 1}–
                      {Math.min(
                        paginaActual * RETIRADOS_POR_PAGINA,
                        listaFiltrada.length
                      )}{' '}
                      de {listaFiltrada.length} retirados
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={paginaActual <= 1}
                        onClick={() => {
                          setPaginaRetirados((p) => Math.max(1, p - 1));
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        Anterior
                      </button>

                      <span className="text-xs font-medium text-slate-600 px-1">
                        {paginaActual} / {totalPaginasRetirados}
                      </span>

                      <button
                        type="button"
                        disabled={paginaActual >= totalPaginasRetirados}
                        onClick={() => {
                          setPaginaRetirados((p) =>
                            Math.min(totalPaginasRetirados, p + 1)
                          );
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
                      >
                        Siguiente
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      <UserSettingsModal
        key={perfil?.nombre ?? user.id}
        open={settingsOpen}
        userId={user.id}
        email={user.email ?? ''}
        nombreActual={perfil?.nombre ?? ''}
        onClose={() => setSettingsOpen(false)}
        onNombreActualizado={(nuevoNombre) => {
          actualizarNombreLocal(nuevoNombre);
          recargarPedidos();
        }}
        onSignOut={signOut}
      />
    </div>
  );
}