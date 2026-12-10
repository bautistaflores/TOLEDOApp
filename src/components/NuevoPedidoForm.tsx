import { useState, type FormEvent } from 'react';
import { Plus, Trash2, FileSpreadsheet } from 'lucide-react';
import { toast } from 'sonner';
import type {
  Almacen,
  CategoriaMaterial,
  MaterialCatalogo,
  PedidoItem,
  Responsable,
} from '../types';
import { pedidosService } from '../services/pedidosService';
import { generarExcelTransferencia } from '../lib/excelGenerator';
import { esMaterialExclusivo, tieneMezclaInvalida } from '../lib/excelNaming';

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
  const [almacen, setAlmacen] = useState<Almacen>('central');
  const [contratista, setContratista] = useState('TOLEDO');
  const [fechaPedido, setFechaPedido] = useState(getHoyISO());

  const [filtroCategoria, setFiltroCategoria] = useState<CategoriaMaterial>('VARIOS');
  const [materialIdSeleccionado, setMaterialIdSeleccionado] = useState('');
  const [cantidad, setCantidad] = useState('1');
  const [items, setItems] = useState<PedidoItem[]>([]);
  const [guardando, setGuardando] = useState(false);

  const materialesFiltrados = materiales.filter((m) => {
    const cat = m.categoria ?? 'VARIOS';
    if (filtroCategoria === 'VARIOS') {
      return cat !== 'MEDIDOR';
    }
    return cat === filtroCategoria;
  });

  const materialActual = materiales.find(
    (m) => String(m.id) === materialIdSeleccionado
  );

  function handleCambiarResponsable(nombre: string) {
    setResponsableNombre(nombre);
    const encontrado = responsables.find((r) => r.nombre === nombre);
    if (encontrado) {
      setReserva(encontrado.reserva_default);
    }
  }

  function handleAgregarItem() {
    if (!materialActual) {
      toast.error('Elegí un material de la lista');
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

    if (items.length > 0 && !esMismoMaterial && (nuevoEsExclusivo || yaHayExclusivo)) {
      toast.error(
        'Los medidores y módems se piden por separado. No podés mezclarlos en un mismo pedido.'
      );
      return;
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
    setCantidad('1');
  }

  function handleQuitarItem(matricula: string) {
    setItems((prev) => prev.filter((i) => i.matricula !== matricula));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    if (!responsableNombre) {
      toast.error('Seleccioná un responsable del sector');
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
        almacen,
        contratista,
        fecha_pedido: fechaPedido,
        items,
      };

      await pedidosService.crear(payload, userId);
      await generarExcelTransferencia({ ...payload, codigo_id: null });

      toast.success('Pedido creado en Pendientes y Excel descargado');

      setItems([]);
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
        <h2 className="text-lg font-bold text-slate-900">
          Nuevo Pedido de Transferencia
        </h2>
        <p className="text-sm text-slate-500">
          Al generar el Excel, el pedido pasará a <strong>Pendientes</strong> hasta que le carguen un ID.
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
            onChange={(e) => setReserva(e.target.value)}
            placeholder="Ej: 74831"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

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
          Materiales a transferir
        </h3>

        {/* Filtro orientativo por categoría */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'VARIOS', label: 'Varios' },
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
          <div className="md:col-span-6">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Descripción del material
            </label>
            <select
              value={materialIdSeleccionado}
              onChange={(e) => setMaterialIdSeleccionado(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              <option value="">-- Seleccionar material --</option>
              {materialesFiltrados.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.descripcion} ({m.matricula})
                </option>
              ))}
            </select>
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
              className="w-full px-3 py-2 border border-slate-200 bg-slate-50 rounded-lg text-sm text-slate-600"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Cantidad {materialActual ? `(${materialActual.um})` : ''}
            </label>
            <input
              type="number"
              min="0.01"
              step="any"
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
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
                    <td className="px-3 py-2 font-mono text-xs">{item.matricula}</td>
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