import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  RotateCcw,
  Trash2,
  Hash,
  User,
  Calendar,
  ImageDown,
  Copy,
  Printer,
  Pencil,
  Check,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Pedido } from '../../shared/types';
import {
  pedidosService,
  type CantidadRetiradaInput,
} from './pedidosService';
import { generarExcelTransferencia } from './excelGenerator';
import {
  copiarImagenPedido,
  descargarImagenPedido,
  imprimirPedido,
} from './imageGenerator';
import { ConfirmModal } from '../../shared/components/ConfirmModal';
import { RetiroModal } from './RetiroModal';
import {
  getBadgeDiferenciaPedido,
  getTipoDiferenciaItem,
} from './retiroUtils';

interface Props {
  pedido: Pedido;
  userId: string;
  onUpdated: () => void;
}

export function PedidoCard({ pedido, userId, onUpdated }: Props) {
  const [codigoIdInput, setCodigoIdInput] = useState(pedido.codigo_id ?? '');
  const [procesando, setProcesando] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [confirmRevertOpen, setConfirmRevertOpen] = useState(false);
  const [retiroModalModo, setRetiroModalModo] = useState<
    'retirar' | 'editar' | null
  >(null);

  // Edición de ID en pedidos disponibles
  const [editandoId, setEditandoId] = useState(false);
  const [nuevoIdInput, setNuevoIdInput] = useState(pedido.codigo_id ?? '');
  const [confirmEditIdOpen, setConfirmEditIdOpen] = useState(false);

  function getDatosPlanilla(codigoOverride?: string | null) {
    return {
      codigo_id:
        codigoOverride !== undefined ? codigoOverride : pedido.codigo_id,
      reserva: pedido.reserva,
      responsable_nombre: pedido.responsable_nombre,
      numero_grafo: pedido.numero_grafo,
      almacen: pedido.almacen,
      contratista: pedido.contratista,
      fecha_pedido: pedido.fecha_pedido,
      items: pedido.pedido_items,
    };
  }

  async function handleAsignarId() {
    const codigoLimpio = codigoIdInput.trim();
    if (!codigoLimpio) {
      toast.error('Ingresá el número de ID');
      return;
    }
    setProcesando(true);
    try {
      await pedidosService.asignarId(pedido.id, codigoLimpio, userId);
      toast.success(`ID ${codigoLimpio} asignado → pasó a Disponibles`, {
        duration: 10000,
        action: {
          label: 'Descargar Excel con ID',
          onClick: () => {
            generarExcelTransferencia(getDatosPlanilla(codigoLimpio));
          },
        },
      });
      onUpdated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error al asignar ID');
    } finally {
      setProcesando(false);
    }
  }

  function handleIniciarEdicionId() {
    setNuevoIdInput(pedido.codigo_id ?? '');
    setEditandoId(true);
  }

  function handleCancelarEdicionId() {
    setEditandoId(false);
    setNuevoIdInput(pedido.codigo_id ?? '');
  }

  function handleSolicitarCambioId() {
    const limpio = nuevoIdInput.trim();
    if (!limpio) {
      toast.error('El ID no puede quedar vacío');
      return;
    }
    if (limpio === (pedido.codigo_id ?? '').trim()) {
      setEditandoId(false);
      return;
    }
    setConfirmEditIdOpen(true);
  }

  async function handleConfirmarCambioId() {
    const limpio = nuevoIdInput.trim();
    setProcesando(true);
    try {
      await pedidosService.actualizarId(pedido.id, limpio, userId);
      setConfirmEditIdOpen(false);
      setEditandoId(false);
      toast.success(`ID actualizado a ${limpio}`, {
        duration: 10000,
        action: {
          label: 'Descargar Excel actualizado',
          onClick: () => {
            generarExcelTransferencia(getDatosPlanilla(limpio));
          },
        },
      });
      onUpdated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error al actualizar ID');
    } finally {
      setProcesando(false);
    }
  }

  async function handleConfirmarRetiroModal(
    itemsRetirados: CantidadRetiradaInput[],
    retiradoAtIso: string
  ) {
    if (!retiroModalModo) return;
    setProcesando(true);
    try {
      const huboDiferencias = pedido.pedido_items.some((item, idx) => {
        const actualizado = itemsRetirados[idx];
        return (
          actualizado &&
          Number(actualizado.cantidad_retirada) !== Number(item.cantidad)
        );
      });

      if (retiroModalModo === 'retirar') {
        await pedidosService.marcarRetirado(
          pedido.id,
          itemsRetirados,
          userId,
          retiradoAtIso
        );
        toast.success(
          huboDiferencias
            ? `Pedido ID ${pedido.codigo_id} retirado con diferencias`
            : `Pedido ID ${pedido.codigo_id} marcado como Retirado`
        );
      } else {
        const cambioFecha = retiradoAtIso !== pedido.retirado_at;
        await pedidosService.actualizarCantidadesRetiradas(
          pedido.id,
          itemsRetirados,
          userId,
          cambioFecha ? retiradoAtIso : undefined
        );
        toast.success('Retiro actualizado');
      }

      setRetiroModalModo(null);
      onUpdated();
    } catch (err) {
      console.error(err);
      toast.error(
        retiroModalModo === 'retirar'
          ? 'Error al registrar el retiro'
          : 'Error al actualizar el retiro'
      );
    } finally {
      setProcesando(false);
    }
  }

  async function handleVolverDisponible() {
    setProcesando(true);
    try {
      await pedidosService.volverADisponible(pedido.id, userId);
      setConfirmRevertOpen(false);
      toast.success('Pedido devuelto a Disponibles');
      onUpdated();
    } catch (err) {
      console.error(err);
      toast.error('Error al revertir estado');
    } finally {
      setProcesando(false);
    }
  }

  async function handleEliminar() {
    setProcesando(true);
    try {
      await pedidosService.eliminar(pedido.id);
      setConfirmDeleteOpen(false);
      toast.success('Pedido eliminado');
      onUpdated();
    } catch (err) {
      console.error(err);
      toast.error('Error al eliminar');
    } finally {
      setProcesando(false);
    }
  }

  async function handleDescargarExcel() {
    await generarExcelTransferencia(getDatosPlanilla());
  }

  async function handleCopiarImagen() {
    try {
      const resultado = await copiarImagenPedido(getDatosPlanilla());
      if (resultado === 'copiado') {
        toast.success('Imagen copiada → pegala con Ctrl + V en WhatsApp');
      } else {
        toast.success('Imagen descargada (PNG)');
      }
    } catch (err) {
      console.error(err);
      toast.error('No se pudo generar la imagen');
    }
  }

  async function handleDescargarImagen() {
    try {
      await descargarImagenPedido(getDatosPlanilla());
    } catch (err) {
      console.error(err);
      toast.error('No se pudo descargar la imagen');
    }
  }

  async function handleImprimir() {
    try {
      await imprimirPedido(getDatosPlanilla());
    } catch (err) {
      console.error(err);
      toast.error('No se pudo abrir la impresión');
    }
  }

  const badgeColors = {
    PENDIENTE: 'bg-amber-100 text-amber-800 border-amber-200',
    DISPONIBLE: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    RETIRADO: 'bg-slate-200 text-slate-600 border-slate-300',
  };

  const esRetirado = pedido.estado === 'RETIRADO';
  const badgeDiferencia = esRetirado
    ? getBadgeDiferenciaPedido(pedido.pedido_items)
    : null;
  const tieneDiferencias = badgeDiferencia !== null;

  return (
    <div
      className={`bg-white rounded-xl border p-5 shadow-sm space-y-4 ${
        esRetirado
          ? tieneDiferencias
            ? 'border-slate-200 border-l-4 border-l-amber-500'
            : 'border-slate-200 opacity-80'
          : 'border-slate-200'
      }`}
    >
      {/* Cabecera */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                badgeColors[pedido.estado]
              }`}
            >
              {pedido.estado}
            </span>

            {badgeDiferencia && (
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full border bg-amber-100 text-amber-800 border-amber-200">
                {badgeDiferencia}
              </span>
            )}

            {pedido.codigo_id ? (
              editandoId && pedido.estado === 'DISPONIBLE' ? (
                <div className="inline-flex items-center gap-1.5">
                  <span className="text-sm font-bold text-slate-700 font-mono">
                    ID:
                  </span>
                  <input
                    type="text"
                    autoFocus
                    value={nuevoIdInput}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setNuevoIdInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSolicitarCambioId();
                      } else if (e.key === 'Escape') {
                        handleCancelarEdicionId();
                      }
                    }}
                    className="w-32 px-2 py-0.5 border border-slate-300 rounded-md text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  <button
                    type="button"
                    onClick={handleSolicitarCambioId}
                    disabled={procesando}
                    className="p-1 text-emerald-600 hover:bg-emerald-50 rounded transition cursor-pointer"
                    title="Guardar nuevo ID"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelarEdicionId}
                    disabled={procesando}
                    className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition cursor-pointer"
                    title="Cancelar edición"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5">
                  <span className="text-base font-bold text-slate-900 font-mono">
                    ID: {pedido.codigo_id}
                  </span>
                  {pedido.estado === 'DISPONIBLE' && (
                    <button
                      type="button"
                      onClick={handleIniciarEdicionId}
                      disabled={procesando}
                      className="p-1 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded transition cursor-pointer"
                      title="Editar ID del pedido"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )
            ) : (
              <span className="text-sm font-medium text-amber-700">
                Sin ID asignado
              </span>
            )}
          </div>

          <p className="text-sm text-slate-700">
            <strong>{pedido.responsable_nombre}</strong> · Reserva{' '}
            <span className="font-mono font-semibold">{pedido.reserva}</span>
            {pedido.numero_grafo && (
              <>
                {' '}· Grafo{' '}
                <span className="font-mono font-semibold">
                  {pedido.numero_grafo}
                </span>
              </>
            )}{' '}
            · Almacén <span className="capitalize">{pedido.almacen}</span>
          </p>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              Fecha pedido: {pedido.fecha_pedido.split('-').reverse().join('/')}
            </span>
            <span className="flex items-center gap-1">
              <User className="w-3.5 h-3.5" />
              Creado por: {pedido.creador?.nombre ?? 'Usuario'}
            </span>
            {pedido.actualizador?.nombre && pedido.estado !== 'PENDIENTE' && (
              <span>
                · Último cambio: <strong>{pedido.actualizador.nombre}</strong>
              </span>
            )}
          </div>
        </div>

        {/* Botones superiores: Excel + Eliminar siempre disponible */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleDescargarExcel}
            className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {pedido.codigo_id ? 'Excel (con ID)' : 'Excel'}
          </button>

          <button
            onClick={() => setConfirmDeleteOpen(true)}
            disabled={procesando}
            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
            title="Eliminar pedido"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Lista compacta de materiales */}
      <div className="bg-slate-50 rounded-lg border border-slate-200 divide-y divide-slate-200 text-xs overflow-hidden">
        {pedido.pedido_items.map((item, idx) => {
          const tipoDiff = esRetirado ? getTipoDiferenciaItem(item) : 'igual';
          const rowBg =
            tipoDiff === 'sin_entrega'
              ? 'bg-red-50'
              : tipoDiff === 'parcial'
              ? 'bg-amber-50'
              : tipoDiff === 'excedente'
              ? 'bg-sky-50'
              : '';

          return (
            <div
              key={item.id ?? `${item.matricula}-${idx}`}
              className={`px-3 py-2 flex items-center justify-between gap-2 ${rowBg}`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-slate-500 shrink-0">
                  {item.matricula}
                </span>
                <span className="text-slate-800 truncate">
                  {item.descripcion}
                </span>
              </div>

              {tipoDiff === 'igual' ? (
                <span className="font-semibold text-slate-900 shrink-0">
                  {item.cantidad} {item.um}
                </span>
              ) : (
                <div className="flex items-center gap-2 shrink-0">
                  {tipoDiff === 'sin_entrega' && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-red-100 text-red-700 border border-red-200">
                      Sin entrega
                    </span>
                  )}
                  <span className="text-slate-400 line-through">
                    {item.cantidad}
                  </span>
                  <span
                    className={`font-bold ${
                      tipoDiff === 'sin_entrega'
                        ? 'text-red-600'
                        : tipoDiff === 'excedente'
                        ? 'text-sky-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {item.cantidad_retirada} {item.um}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Acciones según estado */}
      <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
        {pedido.estado === 'PENDIENTE' && (
          <div className="flex items-center gap-2 flex-1 max-w-sm">
            <div className="relative flex-1">
              <Hash className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={codigoIdInput}
                onChange={(e) => setCodigoIdInput(e.target.value)}
                placeholder="Ej: 0029779"
                className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <button
              onClick={handleAsignarId}
              disabled={procesando}
              className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition cursor-pointer"
            >
              Asignar ID
            </button>
          </div>
        )}

        {pedido.estado === 'DISPONIBLE' && (
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopiarImagen}
                className="px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
                title="Copia la imagen para pegar directo con Ctrl + V en WhatsApp"
              >
                <Copy className="w-3.5 h-3.5" />
                Copiar para WSP
              </button>

              <button
                type="button"
                onClick={handleDescargarImagen}
                className="px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
                title="Descargar imagen PNG"
              >
                <ImageDown className="w-3.5 h-3.5" />
                Imagen
              </button>

              <button
                type="button"
                onClick={handleImprimir}
                className="px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
                title="Imprimir planilla del pedido"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir
              </button>
            </div>

            <button
              type="button"
              onClick={() => setRetiroModalModo('retirar')}
              disabled={procesando}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg flex items-center gap-1.5 transition cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Marcar como Retirado
            </button>
          </div>
        )}

        {pedido.estado === 'RETIRADO' && (
          <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              Retirado el{' '}
              {pedido.retirado_at
                ? new Date(pedido.retirado_at).toLocaleString('es-AR')
                : '-'}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setRetiroModalModo('editar')}
                disabled={procesando}
                className="text-slate-600 hover:text-slate-900 flex items-center gap-1 transition cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Editar retiro
              </button>
              <button
                type="button"
                onClick={() => setConfirmRevertOpen(true)}
                disabled={procesando}
                className="text-slate-600 hover:text-slate-900 flex items-center gap-1 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Volver a Disponible
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal confirmar eliminación */}
      <ConfirmModal
        open={confirmDeleteOpen}
        titulo="Eliminar pedido"
        mensaje={`¿Seguro que querés eliminar el pedido ${
          pedido.codigo_id
            ? `ID ${pedido.codigo_id}`
            : `de ${pedido.responsable_nombre}`
        } (Reserva ${pedido.reserva})? Esta acción no se puede deshacer.`}
        loading={procesando}
        onConfirm={handleEliminar}
        onCancel={() => setConfirmDeleteOpen(false)}
      />

      {/* Modal confirmar cambio de ID */}
      <ConfirmModal
        open={confirmEditIdOpen}
        titulo="Modificar ID del pedido"
        mensaje={`¿Estás seguro de cambiar el ID de "${pedido.codigo_id}" a "${nuevoIdInput.trim()}"? Este número identifica al pedido en el sistema y en la planilla.`}
        confirmText="Modificar"
        variant="warning"
        loading={procesando}
        onConfirm={handleConfirmarCambioId}
        onCancel={() => setConfirmEditIdOpen(false)}
      />

      {/* Modal confirmar volver a disponible */}
      <ConfirmModal
        open={confirmRevertOpen}
        titulo="¿Volver pedido a Disponible?"
        mensaje={`¿Seguro que querés volver a Disponible el pedido ${
          pedido.codigo_id
            ? `ID ${pedido.codigo_id} (${pedido.responsable_nombre})`
            : `de ${pedido.responsable_nombre}`
        }? Se perderán la fecha de retiro y las cantidades reales retiradas cargadas${
          tieneDiferencias
            ? ', incluyendo las diferencias registradas en este retiro parcial'
            : ''
        }.`}
        confirmText="Volver a Disponible"
        variant="warning"
        loading={procesando}
        onConfirm={handleVolverDisponible}
        onCancel={() => setConfirmRevertOpen(false)}
      />

      {/* Modal confirmar / editar retiro */}
      {retiroModalModo && (
        <RetiroModal
          open
          modo={retiroModalModo}
          pedido={pedido}
          loading={procesando}
          onConfirm={handleConfirmarRetiroModal}
          onCancel={() => setRetiroModalModo(null)}
        />
      )}
    </div>
  );
}