import { useState } from 'react';
import { Toaster } from 'sonner';
import {
  LogOut,
  PlusCircle,
  Database,
  Search,
  Moon,
  Sun,
  Monitor,
  Settings,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useTheme } from './hooks/useTheme';
import { UserSettingsModal } from './components/UserSettingsModal';
import { useAuth } from './hooks/useAuth';
import { usePedidos } from './hooks/usePedidos';
import { Login } from './components/Login';
import { NuevoPedidoForm } from './components/NuevoPedidoForm';
import { PedidoCard } from './components/PedidoCard';
import { CatalogoView } from './components/CatalogoView';
import { esMaterialExclusivo } from './lib/excelNaming';
import type { CategoriaMaterial } from './types';
import { incluyeNormalizado } from './lib/textUtils';
import { ToledoLogo } from './components/ToledoLogo';

type Tab = 'NUEVO' | 'PENDIENTE' | 'DISPONIBLE' | 'RETIRADO' | 'CATALOGO';
type FiltroCategoria = 'TODOS' | CategoriaMaterial;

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
  const retirados = pedidos.filter((p) => p.estado === 'RETIRADO');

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
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setTab('DISPONIBLE')}
              className="flex items-center cursor-pointer hover:opacity-90 transition"
              title="Ir a Disponibles"
            >
              <ToledoLogo />
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Catálogo */}
            <button
              type="button"
              onClick={() => setTab('CATALOGO')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg flex items-center gap-1.5 transition cursor-pointer ${
                tab === 'CATALOGO'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
              title="Administrar materiales y responsables"
            >
              <Database className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Catálogo</span>
            </button>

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

            <button
              onClick={signOut}
              className="p-1.5 text-slate-500 hover:text-red-600 transition cursor-pointer"
              title="Cerrar sesión"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-5">
        {/* Barra de navegación (izquierda) + Acción principal (derecha) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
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
      />
    </div>
  );
}