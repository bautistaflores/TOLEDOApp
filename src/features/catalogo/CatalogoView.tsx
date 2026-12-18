import { useState, type FormEvent } from 'react';
import { Plus, Pencil, Trash2, Check, Search } from 'lucide-react';
import { toast } from 'sonner';
import { catalogosService } from './catalogosService';
import type { CategoriaMaterial, MaterialCatalogo, Responsable } from '../../shared/types';
import { ConfirmModal } from '../../shared/components/ConfirmModal';
import { ImportarMaterialesBar } from './ImportarMaterialesBar';
import { incluyeNormalizado } from '../../shared/lib/textUtils';

interface Props {
  materiales: MaterialCatalogo[];
  responsables: Responsable[];
  onSaved: () => void;
}

type ConfirmTarget =
  | { tipo: 'material'; item: MaterialCatalogo }
  | { tipo: 'responsable'; item: Responsable }
  | null;

type FiltroCategoria = 'TODOS' | CategoriaMaterial;

const FILTROS_CATEGORIA: { id: FiltroCategoria; label: string }[] = [
  { id: 'TODOS', label: 'Todos' },
  { id: 'MEDIDOR', label: 'Medidores' },
  { id: 'CABLE', label: 'Cables' },
  { id: 'POSTE', label: 'Postes' },
  { id: 'TAPA', label: 'Tapas' },
  { id: 'VARIOS', label: 'Varios' },
];

export function CatalogoView({ materiales, responsables, onSaved }: Props) {
  const [subTab, setSubTab] = useState<'material' | 'responsable'>('material');
  const [busqueda, setBusqueda] = useState('');
  const [filtroCategoria, setFiltroCategoria] =
    useState<FiltroCategoria>('TODOS');
  const [loading, setLoading] = useState(false);

  // Estado Material
  const [editMaterialId, setEditMaterialId] = useState<number | null>(null);
  const [matricula, setMatricula] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [um, setUm] = useState<'PZ' | 'MTS'>('PZ');
  const [categoria, setCategoria] = useState<CategoriaMaterial>('VARIOS');
  const [reservaMaterial, setReservaMaterial] = useState('');

  // Estado Responsable
  const [editResponsableId, setEditResponsableId] = useState<number | null>(
    null
  );
  const [nombre, setNombre] = useState('');
  const [reservaDefault, setReservaDefault] = useState('');

  // Estado Modal de confirmación
  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget>(null);

  function resetMaterialForm() {
    setEditMaterialId(null);
    setMatricula('');
    setDescripcion('');
    setUm('PZ');
    setCategoria('VARIOS');
    setReservaMaterial('');
  }

  function resetResponsableForm() {
    setEditResponsableId(null);
    setNombre('');
    setReservaDefault('');
  }

  function handleEditarMaterial(m: MaterialCatalogo) {
    setEditMaterialId(m.id);
    setMatricula(m.matricula);
    setDescripcion(m.descripcion);
    setUm(m.um === 'MTS' ? 'MTS' : 'PZ');
    setCategoria(m.categoria ?? 'VARIOS');
    setReservaMaterial(m.reserva_default ?? '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleEditarResponsable(r: Responsable) {
    setEditResponsableId(r.id);
    setNombre(r.nombre);
    setReservaDefault(r.reserva_default);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleGuardarMaterial(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const reservaAEnviar =
        categoria === 'MEDIDOR' ? reservaMaterial : null;

      if (editMaterialId !== null) {
        await catalogosService.actualizarMaterial(
          editMaterialId,
          matricula,
          descripcion,
          um,
          categoria,
          reservaAEnviar
        );
        toast.success('Material actualizado');
      } else {
        await catalogosService.crearMaterial(
          matricula,
          descripcion,
          um,
          categoria,
          reservaAEnviar
        );
        toast.success('Material agregado al catálogo');
      }
      resetMaterialForm();
      onSaved();
    } catch {
      toast.error('Error: verificá que la matrícula no esté repetida');
    } finally {
      setLoading(false);
    }
  }

  async function handleGuardarResponsable(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      if (editResponsableId !== null) {
        await catalogosService.actualizarResponsable(
          editResponsableId,
          nombre,
          reservaDefault
        );
        toast.success('Responsable actualizado');
      } else {
        await catalogosService.crearResponsable(nombre, reservaDefault);
        toast.success('Responsable agregado');
      }
      resetResponsableForm();
      onSaved();
    } catch {
      toast.error('Error: verificá que el responsable no exista ya');
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmarEliminacion() {
    if (!confirmTarget) return;
    setLoading(true);
    try {
      if (confirmTarget.tipo === 'material') {
        await catalogosService.eliminarMaterial(confirmTarget.item.id);
        if (editMaterialId === confirmTarget.item.id) resetMaterialForm();
        toast.success('Material eliminado');
      } else {
        await catalogosService.eliminarResponsable(confirmTarget.item.id);
        if (editResponsableId === confirmTarget.item.id) resetResponsableForm();
        toast.success('Responsable eliminado');
      }
      setConfirmTarget(null);
      onSaved();
    } catch {
      toast.error('No se pudo eliminar el registro');
    } finally {
      setLoading(false);
    }
  }

  const materialesFiltrados = materiales.filter((m) => {
    const cat = m.categoria ?? 'VARIOS';
    const coincideCategoria =
      filtroCategoria === 'TODOS' || cat === filtroCategoria;
    const coincideTexto =
      !busqueda.trim() ||
      incluyeNormalizado(m.matricula, busqueda) ||
      incluyeNormalizado(m.descripcion, busqueda) ||
      incluyeNormalizado(m.um, busqueda) ||
      incluyeNormalizado(cat, busqueda) ||
      incluyeNormalizado(m.reserva_default, busqueda);
    return coincideCategoria && coincideTexto;
  });

  const responsablesFiltrados = responsables.filter(
    (r) =>
      !busqueda.trim() ||
      incluyeNormalizado(r.nombre, busqueda) ||
      incluyeNormalizado(r.reserva_default, busqueda)
  );

  return (
    <div className="space-y-5">
      {/* Sub-pestañas Materiales / Responsables */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex border-b border-slate-200 text-sm font-semibold">
          <button
            onClick={() => {
              setSubTab('material');
              setBusqueda('');
            }}
            className={`flex-1 py-3 transition cursor-pointer ${
              subTab === 'material'
                ? 'border-b-2 border-slate-900 text-slate-900 bg-slate-50/50'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Materiales ({materiales.length})
          </button>
          <button
            onClick={() => {
              setSubTab('responsable');
              setBusqueda('');
            }}
            className={`flex-1 py-3 transition cursor-pointer ${
              subTab === 'responsable'
                ? 'border-b-2 border-slate-900 text-slate-900 bg-slate-50/50'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Responsables ({responsables.length})
          </button>
        </div>

        {/* Formulario de alta / edición */}
        <div className="p-5">
          {subTab === 'material' ? (
            <>
              <form onSubmit={handleGuardarMaterial} className="space-y-3">
                <h3 className="text-sm font-bold text-slate-800">
                  {editMaterialId !== null
                    ? 'Editar Material'
                    : 'Agregar Nuevo Material'}
                </h3>

                {/* Fila 1: datos principales */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Matrícula
                    </label>
                    <input
                      required
                      value={matricula}
                      onChange={(e) => setMatricula(e.target.value)}
                      placeholder="Ej: 1027500"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>

                  <div className="md:col-span-5">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Descripción
                    </label>
                    <input
                      required
                      value={descripcion}
                      onChange={(e) => setDescripcion(e.target.value)}
                      placeholder="Ej: POSTE EUCALIPTO 7,5M..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      U.M.
                    </label>
                    <select
                      value={um}
                      onChange={(e) => setUm(e.target.value as 'PZ' | 'MTS')}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                    >
                      <option value="PZ">PZ</option>
                      <option value="MTS">MTS</option>
                    </select>
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Categoría
                    </label>
                    <select
                      value={categoria}
                      onChange={(e) => {
                        const nuevaCat = e.target.value as CategoriaMaterial;
                        setCategoria(nuevaCat);
                        if (nuevaCat !== 'MEDIDOR') {
                          setReservaMaterial('');
                        }
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                    >
                      <option value="VARIOS">Varios</option>
                      <option value="MEDIDOR">Medidor / Módem</option>
                      <option value="CABLE">Cable</option>
                      <option value="POSTE">Poste</option>
                      <option value="TAPA">Tapa</option>
                    </select>
                  </div>
                </div>

                {/* Fila 2: Reserva (solo si es Medidor) + Botones */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
                  {categoria === 'MEDIDOR' && (
                    <div className="w-full sm:w-64">
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Reserva predeterminada
                      </label>
                      <input
                        value={reservaMaterial}
                        onChange={(e) => setReservaMaterial(e.target.value)}
                        placeholder="Ej: 74683"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 sm:ml-auto">
                    {editMaterialId !== null && (
                      <button
                        type="button"
                        onClick={resetMaterialForm}
                        className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-lg transition cursor-pointer"
                      >
                        Cancelar
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={loading}
                      className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      {editMaterialId !== null ? (
                        <>
                          <Check className="w-4 h-4" />
                          Guardar
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4" />
                          Agregar
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>

              <ImportarMaterialesBar onImported={onSaved} />
            </>
          ) : (
            <form onSubmit={handleGuardarResponsable} className="space-y-3">
              <h3 className="text-sm font-bold text-slate-800">
                {editResponsableId !== null
                  ? 'Editar Responsable'
                  : 'Agregar Nuevo Responsable'}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-5">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Nombre y Apellido
                  </label>
                  <input
                    required
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Ej: Christian, Casali"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div className="md:col-span-4">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Reserva predeterminada
                  </label>
                  <input
                    required
                    value={reservaDefault}
                    onChange={(e) => setReservaDefault(e.target.value)}
                    placeholder="Ej: 74831"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div className="md:col-span-3 flex items-center justify-end gap-2">
                  {editResponsableId !== null && (
                    <button
                      type="button"
                      onClick={resetResponsableForm}
                      className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-lg transition cursor-pointer shrink-0"
                    >
                      Cancelar
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 py-2 px-3 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-1 transition cursor-pointer"
                  >
                    {editResponsableId !== null ? (
                      <>
                        <Check className="w-4 h-4" />
                        Guardar
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4" />
                        Agregar
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Buscador + Filtros + Tabla completa */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder={
              subTab === 'material'
                ? 'Buscar por matrícula, descripción, categoría o reserva...'
                : 'Buscar por responsable o número de reserva...'
            }
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        {subTab === 'material' && (
          <div className="flex flex-wrap gap-2">
            {FILTROS_CATEGORIA.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFiltroCategoria(cat.id)}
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
        )}

        {subTab === 'material' ? (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Matrícula</th>
                  <th className="px-4 py-2.5">Descripción</th>
                  <th className="px-4 py-2.5 text-center">Categoría</th>
                  <th className="px-4 py-2.5 text-center">U.M.</th>
                  <th className="px-4 py-2.5 text-right w-24">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {materialesFiltrados.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-slate-400"
                    >
                      No se encontraron materiales.
                    </td>
                  </tr>
                ) : (
                  materialesFiltrados.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-700">
                        {m.matricula}
                      </td>
                      <td className="px-4 py-2.5 text-slate-800">
                        <div className="flex flex-wrap items-center gap-2">
                          <span>{m.descripcion}</span>
                          {m.reserva_default && (
                            <span className="px-2 py-0.5 text-[11px] font-mono bg-emerald-50 text-emerald-700 border border-emerald-200 rounded font-semibold">
                              Res: {m.reserva_default}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <span className="px-2 py-0.5 text-xs bg-slate-100 text-slate-700 rounded font-medium">
                          {m.categoria ?? 'VARIOS'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <span className="px-2 py-0.5 text-xs bg-slate-100 text-slate-700 rounded font-medium">
                          {m.um}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleEditarMaterial(m)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                            title="Editar"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmTarget({ tipo: 'material', item: m })
                            }
                            className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                            title="Eliminar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Responsable</th>
                  <th className="px-4 py-2.5">Reserva predeterminada</th>
                  <th className="px-4 py-2.5 text-right w-24">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {responsablesFiltrados.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-4 py-8 text-center text-slate-400"
                    >
                      No se encontraron responsables.
                    </td>
                  </tr>
                ) : (
                  responsablesFiltrados.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-medium text-slate-800">
                        {r.nombre}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-600">
                        {r.reserva_default}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleEditarResponsable(r)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                            title="Editar"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmTarget({
                                tipo: 'responsable',
                                item: r,
                              })
                            }
                            className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                            title="Eliminar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de confirmación propio */}
      <ConfirmModal
        open={confirmTarget !== null}
        titulo={
          confirmTarget?.tipo === 'material'
            ? 'Eliminar material'
            : 'Eliminar responsable'
        }
        mensaje={
          confirmTarget?.tipo === 'material'
            ? `¿Seguro que querés eliminar "${confirmTarget.item.descripcion}" (${confirmTarget.item.matricula})?`
            : confirmTarget?.tipo === 'responsable'
            ? `¿Seguro que querés eliminar a "${confirmTarget.item.nombre}" del catálogo?`
            : ''
        }
        loading={loading}
        onConfirm={handleConfirmarEliminacion}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}