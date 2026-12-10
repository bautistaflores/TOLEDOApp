import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  RotateCcw,
  Trash2,
  Hash,
  User,
  Calendar,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Pedido } from '../types';
import { pedidosService } from '../services/pedidosService';
import { generarExcelTransferencia } from '../lib/excelGenerator';
import { ConfirmModal } from './ConfirmModal';
import { ImageDown, Copy, Printer } from 'lucide-react'; // sumalos a tu import actual de lucide-react
import {
  copiarImagenPedido,
  descargarImagenPedido,
  imprimirPedido
} from '../lib/imageGenerator';

interface Props {
  pedido: Pedido;
  userId: string;
  onUpdated: () => void;
}

export function PedidoCard({ pedido, userId, onUpdated }: Props) {
  const [codigoIdInput, setCodigoIdInput] = useState(pedido.codigo_id ?? '');
  const [procesando, setProcesando] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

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
            generarExcelTransferencia({
              codigo_id: codigoLimpio,
              reserva: pedido.reserva,
              responsable_nombre: pedido.responsable_nombre,
              numero_grafo: pedido.numero_grafo,
              almacen: pedido.almacen,
              contratista: pedido.contratista,
              fecha_pedido: pedido.fecha_pedido,
              items: pedido.pedido_items,
            });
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

  async function handleMarcarRetirado() {
    setProcesando(true);
    try {
      await pedidosService.marcarRetirado(pedido.id, userId);
      toast.success(`Pedido ID ${pedido.codigo_id} marcado como Retirado`);
      onUpdated();
    } catch (err) {
      console.error(err);
      toast.error('Error al actualizar estado');
    } finally {
      setProcesando(false);
    }
  }

  async function handleVolverDisponible() {
    setProcesando(true);
    try {
      await pedidosService.volverADisponible(pedido.id, userId);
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
    await generarExcelTransferencia({
      codigo_id: pedido.codigo_id,
      reserva: pedido.reserva,
      responsable_nombre: pedido.responsable_nombre,
      numero_grafo: pedido.numero_grafo,
      almacen: pedido.almacen,
      contratista: pedido.contratista,
      fecha_pedido: pedido.fecha_pedido,
      items: pedido.pedido_items,
    });
  }

  function getDatosImagen() {
    return {
      codigo_id: pedido.codigo_id,
      reserva: pedido.reserva,
      responsable_nombre: pedido.responsable_nombre,
      numero_grafo: pedido.numero_grafo,
      almacen: pedido.almacen,
      contratista: pedido.contratista,
      fecha_pedido: pedido.fecha_pedido,
      items: pedido.pedido_items,
    };
  }

  async function handleCopiarImagen() {
    try {
      const resultado = await copiarImagenPedido(getDatosImagen());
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
      await descargarImagenPedido(getDatosImagen());
    } catch (err) {
      console.error(err);
      toast.error('No se pudo descargar la imagen');
    }
  }

  async function handleImprimir() {
    try {
      await imprimirPedido(getDatosImagen());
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

  return (
    <div
      className={`bg-white rounded-xl border p-5 shadow-sm space-y-4 ${
        pedido.estado === 'RETIRADO' ? 'border-slate-200 opacity-80' : 'border-slate-200'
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
            {pedido.codigo_id ? (
              <span className="text-base font-bold text-slate-900 font-mono">
                ID: {pedido.codigo_id}
              </span>
            ) : (
              <span className="text-sm font-medium text-amber-700">
                Sin ID asignado
              </span>
            )}
          </div>

          <p className="text-sm text-slate-700">
            <strong>{pedido.responsable_nombre}</strong> · Reserva{' '}
            <span className="font-mono font-semibold">{pedido.reserva}</span> ·
            Almacén <span className="capitalize">{pedido.almacen}</span>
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
      <div className="bg-slate-50 rounded-lg border border-slate-200 divide-y divide-slate-200 text-xs">
        {pedido.pedido_items.map((item, idx) => (
          <div
            key={`${item.matricula}-${idx}`}
            className="px-3 py-2 flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono text-slate-500 shrink-0">
                {item.matricula}
              </span>
              <span className="text-slate-800 truncate">{item.descripcion}</span>
            </div>
            <span className="font-semibold text-slate-900 shrink-0">
              {item.cantidad} {item.um}
            </span>
          </div>
        ))}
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
              onClick={handleMarcarRetirado}
              disabled={procesando}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg flex items-center gap-1.5 transition cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Marcar como Retirado
            </button>
          </div>
        )}

        {pedido.estado === 'RETIRADO' && (
          <div className="w-full flex items-center justify-between text-xs text-slate-500">
            <span>
              Retirado el{' '}
              {pedido.retirado_at
                ? new Date(pedido.retirado_at).toLocaleString('es-AR')
                : '-'}
            </span>
            <button
              onClick={handleVolverDisponible}
              disabled={procesando}
              className="text-slate-600 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Volver a Disponible
            </button>
          </div>
        )}
      </div>

      <ConfirmModal
        open={confirmDeleteOpen}
        titulo="Eliminar pedido"
        mensaje={`¿Seguro que querés eliminar el pedido ${
          pedido.codigo_id ? `ID ${pedido.codigo_id}` : `de ${pedido.responsable_nombre}`
        } (Reserva ${pedido.reserva})? Esta acción no se puede deshacer.`}
        loading={procesando}
        onConfirm={handleEliminar}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}