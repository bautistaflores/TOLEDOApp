import {
  useState,
  useRef,
  useEffect,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Plus, Trash2, FileSpreadsheet, Search } from 'lucide-react';
import { toast } from 'sonner';
import type {
  Almacen,
  CategoriaMaterial,
  MaterialCatalogo,
  PedidoItem,
  Responsable,
} from '../types';
import { pedidosService } from '../services/pedidosService';
import {
  esValeriaVazquez,
  generarExcelTransferencia,
} from '../lib/excelGenerator';
import { esMaterialExclusivo, tieneMezclaInvalida } from '../lib/excelNaming';
import { incluyeNormalizado } from '../lib/textUtils';

interface Props {
  responsables: Responsable[];
  materiales: MaterialCatalogo[];
  userId: string;
  onPedidoCreado: () => void;
}

function getHoyISO(): string {
  const hoy = new Date();
  const y = hoy.getFullYear();
  const m = String(hoy.getMonth() + 1).padStart(2, '0');
  const d = String(hoy.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function NuevoPedidoForm({
  responsables,
  materiales,
  userId,
  onPedidoCreado,
}: Props) {
  const [responsableNombre, setResponsableNombre] = useState('');
  const [reserva, setReserva] = useState('');
  const [reservaDesdeMaterial, setReservaDesdeMaterial] = useState(false);
  const [almacen, setAlmacen] = useState<Almacen>('central');
  const [contratista, setContratista] = useState('TOLEDO');
  const [fechaPedido, setFechaPedido] = useState(getHoyISO());
  const [numeroGrafo, setNumeroGrafo] = useState('');
  const mostrarGrafo = esValeriaVazquez(responsableNombre);

  const [filtroCategoria, setFiltroCategoria] =
    useState<CategoriaMaterial>('VARIOS');
  const [materialIdSeleccionado, setMaterialIdSeleccionado] = useState('');
  const [busquedaMaterial, setBusquedaMaterial] = useState('');
  const [mostrarSugerencias, setMostrarSugerencias] = useState(false);
  const [indiceActivo, setIndiceActivo] = useState(0);

  const [cantidad, setCantidad] = useState('1');
  const [items, setItems] = useState<PedidoItem[]>([]);
  const [guardando, setGuardando] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputBusquedaRef = useRef<HTMLInputElement>(null);
  const listaSugerenciasRef = useRef<HTMLDivElement>(null);
  const cantidadRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setMostrarSugerencias(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Cada vez que cambia la búsqueda o la categoría, vuelve a resaltar el primero
  useEffect(() => {
    setIndiceActivo(0);
  }, [busquedaMaterial, filtroCategoria]);

  // Mantiene visible el ítem resaltado si la lista tiene scroll
  useEffect(() => {
    if (!mostrarSugerencias) return;
    const itemEl = listaSugerenciasRef.current?.querySelector(
      `[data-index="${indiceActivo}"]`
    );
    itemEl?.scrollIntoView({ block: 'nearest' });
  }, [indiceActivo, mostrarSugerencias]);

  const materialesPorCategoria = materiales.filter((m) => {
    const cat = m.categoria ?? 'VARIOS';
    if (filtroCategoria === 'VARIOS') {
      return cat !== 'MEDIDOR';
    }
    return cat === filtroCategoria;
  });

  const sugerencias = materialesPorCategoria.filter(
    (m) =>
      !busquedaMaterial.trim() ||
      incluyeNormalizado(m.descripcion, busquedaMaterial) ||
      incluyeNormalizado(m.matricula, busquedaMaterial)
  );

  const sugerenciasVisibles = sugerencias.slice(0, 50);

  const materialActual = materiales.find(
    (m) => String(m.id) === materialIdSeleccionado
  );

  // Busca si ya hay un ítem en el pedido con reserva propia (ej. un medidor/módem)
  function getReservaPorMaterialEnPedido(
    listaItems: PedidoItem[]
  ): string | null {
    for (const item of listaItems) {
      const mat = materiales.find(
        (m) => String(m.matricula).trim() === String(item.matricula).trim()
      );
      if (mat?.reserva_default?.trim()) {
        return mat.reserva_default.trim();
      }
    }
    return null;
  }

  function restaurarReservaResponsable() {
    const resp = responsables.find((r) => r.nombre === responsableNombre);
    setReserva(resp ? resp.reserva_default : '');
    setReservaDesdeMaterial(false);
  }

  function handleCambiarResponsable(nombre: string) {
    setResponsableNombre(nombre);
    setNumeroGrafo(esValeriaVazquez(nombre) ? '4034912' : '');

    // Si ya hay un medidor con reserva propia cargado o seleccionado, no pisarla
    const reservaMaterial =
      getReservaPorMaterialEnPedido(items) ??
      materialActual?.reserva_default?.trim() ??
      null;

    if (reservaMaterial) {
      setReserva(reservaMaterial);
      setReservaDesdeMaterial(true);
      return;
    }

    const encontrado = responsables.find((r) => r.nombre === nombre);
    setReserva(encontrado ? encontrado.reserva_default : '');
    setReservaDesdeMaterial(false);
  }

  function handleSeleccionarMaterial(m: MaterialCatalogo) {
    setMaterialIdSeleccionado(String(m.id));
    setBusquedaMaterial(m.descripcion);
    setMostrarSugerencias(false);

    if (m.reserva_default?.trim()) {
      const nuevaReserva = m.reserva_default.trim();
      setReservaDesdeMaterial(true);
      if (nuevaReserva !== reserva.trim()) {
        setReserva(nuevaReserva);
        toast.info(`Reserva actualizada automáticamente a ${nuevaReserva}`);
      }
    } else if (reservaDesdeMaterial && !getReservaPorMaterialEnPedido(items)) {
      // Venía de un medidor y cambió a un material sin reserva propia → vuelve a la del responsable
      restaurarReservaResponsable();
    }

    // Pasa foco directo a Cantidad y selecciona el número
    setTimeout(() => {
      cantidadRef.current?.focus();
      cantidadRef.current?.select();
    }, 0);
  }

  function handleKeyDownBusqueda(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!mostrarSugerencias) {
        setMostrarSugerencias(true);
        return;
      }
      if (sugerenciasVisibles.length === 0) return;
      setIndiceActivo((prev) =>
        prev < sugerenciasVisibles.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!mostrarSugerencias) {
        setMostrarSugerencias(true);
        return;
      }
      if (sugerenciasVisibles.length === 0) return;
      setIndiceActivo((prev) =>
        prev > 0 ? prev - 1 : sugerenciasVisibles.length - 1
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (mostrarSugerencias && sugerenciasVisibles[indiceActivo]) {
        handleSeleccionarMaterial(sugerenciasVisibles[indiceActivo]);
      }
    } else if (e.key === 'Escape') {
      setMostrarSugerencias(false);
    }
  }

  function handleKeyDownCantidad(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAgregarItem();
    }
  }

  function handleAgregarItem() {
    if (!materialActual) {
      toast.error('Elegí un material de la lista de coincidencias');
      return;
    }

    const cantNum = Number(cantidad);
    if (!cantNum || cantNum <= 0) {
      toast.error('La cantidad debe ser mayor a 0');
      return;
    }

    const matriculaNueva = String(materialActual.matricula).trim();
    const categoriaNueva = materialActual.categoria ?? 'VARIOS';
    const nuevoEsExclusivo = esMaterialExclusivo(matriculaNueva, categoriaNueva);
    const yaHayExclusivo = items.some((i) =>
      esMaterialExclusivo(i.matricula, i.categoria)
    );
    const esMismoMaterial = items.some(
      (i) => String(i.matricula).trim() === matriculaNueva
    );

    if (
      items.length > 0 &&
      !esMismoMaterial &&
      (nuevoEsExclusivo || yaHayExclusivo)
    ) {
      toast.error(
        'Los medidores y módems se piden por separado. No podés mezclarlos en un mismo pedido.'
      );
      return;
    }

    if (materialActual.reserva_default?.trim()) {
      setReserva(materialActual.reserva_default.trim());
      setReservaDesdeMaterial(true);
    }

    const existente = items.find(
      (i) => String(i.matricula).trim() === matriculaNueva
    );
    if (existente) {
      setItems((prev) =>
        prev.map((i) =>
          String(i.matricula).trim() === matriculaNueva
            ? { ...i, cantidad: i.cantidad + cantNum }
            : i
        )
      );
    } else {
      setItems((prev) => [
        ...prev,
        {
          matricula: matriculaNueva,
          descripcion: materialActual.descripcion,
          um: materialActual.um,
          cantidad: cantNum,
          categoria: categoriaNueva,
        },
      ]);
    }

    setMaterialIdSeleccionado('');
    setBusquedaMaterial('');
    setCantidad('1');
    setIndiceActivo(0);
    setMostrarSugerencias(false);

    // Vuelve el foco automático al buscador para cargar el siguiente material
    setTimeout(() => {
      inputBusquedaRef.current?.focus();
    }, 0);
  }

  function handleQuitarItem(matricula: string) {
    const restantes = items.filter((i) => i.matricula !== matricula);
    setItems(restantes);

    // Si quitaste el medidor y no queda ningún material con reserva propia, restaura la del responsable
    if (!getReservaPorMaterialEnPedido(restantes)) {
      restaurarReservaResponsable();
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    if (!responsableNombre) {
      toast.error('Seleccioná un responsable del sector');
      return;
    }
    if (mostrarGrafo && !numeroGrafo.trim()) {
      toast.error('Ingresá el número de grafo');
      return;
    }
    if (!reserva.trim()) {
      toast.error('Ingresá un número de reserva');
      return;
    }
    if (items.length === 0) {
      toast.error('Agregá al menos un material al pedido');
      return;
    }
    if (tieneMezclaInvalida(items)) {
      toast.error(
        'Este pedido mezcla medidores/módems con otros materiales. Dejá solo uno.'
      );
      return;
    }

    setGuardando(true);
    try {
      const payload = {
        reserva,
        responsable_nombre: responsableNombre,
        numero_grafo: mostrarGrafo ? numeroGrafo.trim() : null,
        almacen,
        contratista,
        fecha_pedido: fechaPedido,
        items,
      };

      await pedidosService.crear(payload, userId);
      await generarExcelTransferencia({ ...payload, codigo_id: null });

      toast.success('Pedido creado en Pendientes y Excel descargado');

      setItems([]);
      setReservaDesdeMaterial(false);
      setFechaPedido(getHoyISO());
      onPedidoCreado();
    } catch (err) {
      console.error(err);
      toast.error('No se pudo crear el pedido');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6"
    >
      <div>
        <h2 className="text-lg font-bold text-slate-900">Nuevo Pedido</h2>
        <p className="text-sm text-slate-500">
          Al generar el Excel, el pedido pasará a <strong>Pendientes</strong>{' '}
          hasta que le carguen un ID.
        </p>
      </div>

      {/* Datos de cabecera */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Responsable del sector
          </label>
          <select
            required
            value={responsableNombre}
            onChange={(e) => handleCambiarResponsable(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            <option value="">-- Seleccionar responsable --</option>
            {responsables.map((r) => (
              <option key={r.id} value={r.nombre}>
                {r.nombre} (Reserva: {r.reserva_default})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Sector solicitante - Reserva
          </label>
          <input
            type="text"
            required
            value={reserva}
            onChange={(e) => {
              setReserva(e.target.value);
              setReservaDesdeMaterial(false);
            }}
            placeholder="Ej: 74831"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        {mostrarGrafo && (
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Número de Grafo
            </label>
            <input
              type="text"
              required
              value={numeroGrafo}
              onChange={(e) => setNumeroGrafo(e.target.value)}
              placeholder="Ej: 4034912"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Fecha del pedido
          </label>
          <input
            type="date"
            required
            value={fechaPedido}
            onChange={(e) => setFechaPedido(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Almacén de origen
            </label>
            <select
              value={almacen}
              onChange={(e) => setAlmacen(e.target.value as Almacen)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              <option value="central">central</option>
              <option value="rural">rural</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Contratista
            </label>
            <input
              type="text"
              required
              value={contratista}
              onChange={(e) => setContratista(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        </div>
      </div>

      {/* Selector de materiales */}
      <div className="border-t border-slate-200 pt-5 space-y-3">
        <h3 className="text-sm font-semibold text-slate-800">
          Materiales a pedir
        </h3>

        {/* Filtro orientativo por categoría */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'VARIOS', label: 'Varios (todos menos medidores)' },
              { id: 'MEDIDOR', label: 'Medidores' },
              { id: 'CABLE', label: 'Cables' },
              { id: 'POSTE', label: 'Postes' },
              { id: 'TAPA', label: 'Tapas' },
            ] as const
          ).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setFiltroCategoria(cat.id);
                setMaterialIdSeleccionado('');
                setBusquedaMaterial('');
                if (
                  cat.id !== 'MEDIDOR' &&
                  reservaDesdeMaterial &&
                  !getReservaPorMaterialEnPedido(items)
                ) {
                  restaurarReservaResponsable();
                }
                setTimeout(() => inputBusquedaRef.current?.focus(), 0);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition cursor-pointer ${
                filtroCategoria === cat.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          {/* Buscador con autocompletado por descripción o matrícula */}
          <div className="md:col-span-6 relative" ref={dropdownRef}>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Buscar material (por nombre o matrícula)
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                ref={inputBusquedaRef}
                type="text"
                value={busquedaMaterial}
                onFocus={() => setMostrarSugerencias(true)}
                onChange={(e) => {
                  setBusquedaMaterial(e.target.value);
                  setMaterialIdSeleccionado('');
                  setMostrarSugerencias(true);
                }}
                onKeyDown={handleKeyDownBusqueda}
                placeholder="Escribí descripción o matrícula..."
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            {mostrarSugerencias && (
              <div
                ref={listaSugerenciasRef}
                className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto z-20 divide-y divide-slate-100"
              >
                {sugerenciasVisibles.length === 0 ? (
                  <div className="px-3 py-2.5 text-xs text-slate-400">
                    No hay materiales que coincidan en esta categoría.
                  </div>
                ) : (
                  sugerenciasVisibles.map((m, idx) => (
                    <button
                      key={m.id}
                      type="button"
                      data-index={idx}
                      onMouseEnter={() => setIndiceActivo(idx)}
                      onClick={() => handleSeleccionarMaterial(m)}
                      className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 cursor-pointer transition ${
                        idx === indiceActivo
                          ? 'bg-slate-200 text-slate-900 font-semibold'
                          : 'hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="font-mono font-semibold text-slate-700 mr-2">
                          {m.matricula}
                        </span>
                        <span className="text-slate-800">{m.descripcion}</span>
                        {m.reserva_default && (
                          <span className="ml-2 text-[11px] font-mono text-emerald-700">
                            (Res: {m.reserva_default})
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded">
                        {m.um}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Matrícula
            </label>
            <input
              type="text"
              readOnly
              value={materialActual?.matricula ?? ''}
              placeholder="Auto"
              className="w-full px-3 py-2 border border-slate-200 bg-slate-50 rounded-lg text-sm text-slate-600 font-mono"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Cantidad {materialActual ? `(${materialActual.um})` : ''}
            </label>
            <input
              ref={cantidadRef}
              type="number"
              min="0.01"
              step="any"
              value={cantidad}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => setCantidad(e.target.value)}
              onKeyDown={handleKeyDownCantidad}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="button"
              onClick={handleAgregarItem}
              className="w-full py-2 px-3 bg-slate-800 hover:bg-slate-700 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-1 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Agregar
            </button>
          </div>
        </div>

        {/* Tabla de ítems cargados */}
        {items.length > 0 && (
          <div className="overflow-x-auto border border-slate-200 rounded-lg mt-3">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-3 py-2">Matrícula</th>
                  <th className="px-3 py-2">Descripción</th>
                  <th className="px-3 py-2 text-center">U.M.</th>
                  <th className="px-3 py-2 text-right">Cantidad</th>
                  <th className="px-3 py-2 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((item) => (
                  <tr key={item.matricula}>
                    <td className="px-3 py-2 font-mono text-xs">
                      {item.matricula}
                    </td>
                    <td className="px-3 py-2">{item.descripcion}</td>
                    <td className="px-3 py-2 text-center">{item.um}</td>
                    <td className="px-3 py-2 text-right font-semibold">
                      {item.cantidad}
                    </td>
                    <td className="px-3 py-2 text-center">
                      <button
                        type="button"
                        onClick={() => handleQuitarItem(item.matricula)}
                        className="text-red-500 hover:text-red-700 cursor-pointer"
                        title="Quitar material"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Botón principal */}
      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={guardando || items.length === 0}
          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold rounded-lg flex items-center gap-2 transition cursor-pointer"
        >
          <FileSpreadsheet className="w-4 h-4" />
          {guardando ? 'Generando...' : 'Guardar y Descargar Excel'}
        </button>
      </div>
    </form>
  );
}