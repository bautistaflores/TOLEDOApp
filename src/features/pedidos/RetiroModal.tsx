import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { X, AlertTriangle, CheckCircle2, RotateCcw, Calendar } from 'lucide-react';
import { toast } from 'sonner';
import type { Pedido } from '../../shared/types';
import type { CantidadRetiradaInput } from './pedidosService';
import {
  construirRetiradoAtIso,
  getHoyLocalISO,
  isoToLocalDateInput,
} from './retiroUtils';

interface Props {
  open: boolean;
  modo: 'retirar' | 'editar';
  pedido: Pedido;
  loading?: boolean;
  onConfirm: (
    items: CantidadRetiradaInput[],
    retiradoAtIso: string
  ) => void | Promise<void>;
  onCancel: () => void;
}

function parseCantidad(raw: string): number | null {
  const limpio = raw.trim();
  if (!limpio) return null;
  const num = Number(limpio);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

export function RetiroModal({
  open,
  modo,
  pedido,
  loading = false,
  onConfirm,
  onCancel,
}: Props) {
  const [valores, setValores] = useState<string[]>(() =>
    pedido.pedido_items.map((item) =>
      modo === 'editar'
        ? String(item.cantidad_retirada ?? item.cantidad)
        : String(item.cantidad)
    )
  );
  const [fechaRetiro, setFechaRetiro] = useState<string>(() =>
    modo === 'editar' && pedido.retirado_at
      ? isoToLocalDateInput(pedido.retirado_at)
      : getHoyLocalISO()
  );

  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!open) return;

    formRef.current?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (loading) return;

      if (e.key === 'Escape') {
        onCancel();
        return;
      }

      if (e.key === 'Enter') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'BUTTON' || tag === 'TEXTAREA') {
          return;
        }
        e.preventDefault();
        formRef.current?.requestSubmit();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const parseados = valores.map((v) => parseCantidad(v));
  const hayInvalidos = parseados.some((n) => n === null);
  const hayDiferencias = pedido.pedido_items.some((item, idx) => {
    const num = parseados[idx];
    return num !== null && num !== Number(item.cantidad);
  });

  function handleChangeValor(idx: number, nuevoValor: string) {
    setValores((prev) => prev.map((v, i) => (i === idx ? nuevoValor : v)));
  }

  function handleIgualarAPedido() {
    setValores(pedido.pedido_items.map((item) => String(item.cantidad)));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;

    if (hayInvalidos) {
      toast.error(
        'Verificá las cantidades ingresadas: deben ser números mayores o iguales a 0'
      );
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaRetiro)) {
      toast.error('Elegí una fecha de retiro válida');
      return;
    }

    const payload: CantidadRetiradaInput[] = pedido.pedido_items.map(
      (item, idx) => ({
        id: item.id,
        matricula: item.matricula,
        cantidad_retirada: parseados[idx]!,
      })
    );

    const retiradoAtIso = construirRetiradoAtIso({
      modo,
      fechaInput: fechaRetiro,
      retiradoAtActual: pedido.retirado_at,
    });

    void onConfirm(payload, retiradoAtIso);
  }

  return createPortal(
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[60]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !loading) {
          onCancel();
        }
      }}
    >
      <form
        ref={formRef}
        tabIndex={-1}
        noValidate
        onSubmit={handleSubmit}
        className="bg-white rounded-xl w-full max-w-2xl shadow-xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] outline-none"
      >
        {/* Cabecera */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200">
          <div className="space-y-1 min-w-0">
            <h3 className="font-bold text-slate-900 text-base leading-tight">
              {modo === 'retirar' ? 'Confirmar retiro' : 'Editar retiro'}
            </h3>
            <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {pedido.codigo_id && (
                <span className="font-mono font-semibold text-slate-700">
                  ID: {pedido.codigo_id}
                </span>
              )}
              <span>· {pedido.responsable_nombre}</span>
              <span>
                · Reserva{' '}
                <span className="font-mono font-semibold text-slate-700">
                  {pedido.reserva}
                </span>
              </span>
            </p>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="text-slate-400 hover:text-slate-700 disabled:opacity-40 cursor-pointer p-0.5"
            title="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Lista de ítems */}
        <div className="overflow-y-auto flex-1">
          <div className="grid grid-cols-12 gap-2 px-5 py-2 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <div className="col-span-6 sm:col-span-7">Material</div>
            <div className="col-span-3 sm:col-span-2 text-right">Pedido</div>
            <div className="col-span-3 text-right">Retirado</div>
          </div>

          <div className="divide-y divide-slate-200">
            {pedido.pedido_items.map((item, idx) => {
              const valorStr = valores[idx] ?? '';
              const num = parseados[idx];
              const pedida = Number(item.cantidad);
              const esInvalido = num === null;
              const esSinEntrega = !esInvalido && num === 0;
              const esDiferente = !esInvalido && num !== pedida;

              const rowBg =
                esInvalido || esSinEntrega
                  ? 'bg-red-50'
                  : esDiferente
                  ? 'bg-amber-50'
                  : '';

              const inputBorder =
                esInvalido || esSinEntrega
                  ? 'border-red-400'
                  : esDiferente
                  ? 'border-amber-400'
                  : 'border-slate-300';

              return (
                <div
                  key={item.id ?? `${item.matricula}-${idx}`}
                  className={`grid grid-cols-12 gap-2 items-center px-5 py-2.5 text-xs transition-colors ${rowBg}`}
                >
                  <div className="col-span-6 sm:col-span-7 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-slate-500">
                        {item.matricula}
                      </span>
                      {esSinEntrega && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-red-100 text-red-700 border border-red-200">
                          Sin entrega
                        </span>
                      )}
                    </div>
                    <p className="text-slate-800 font-medium truncate mt-0.5">
                      {item.descripcion}
                    </p>
                  </div>

                  <div className="col-span-3 sm:col-span-2 text-right text-slate-600 font-medium whitespace-nowrap">
                    {item.cantidad}{' '}
                    <span className="text-slate-400">{item.um}</span>
                  </div>

                  <div className="col-span-3 flex items-center justify-end gap-1.5">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      required
                      value={valorStr}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => handleChangeValor(idx, e.target.value)}
                      aria-label={`Cantidad retirada de ${item.descripcion}`}
                      className={`w-20 sm:w-24 px-2 py-1.5 text-right font-semibold text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 ${inputBorder}`}
                    />
                    <span className="text-[11px] text-slate-500 w-7 shrink-0">
                      {item.um}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Pie: aviso de diferencias + acciones */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 space-y-3">
          {hayDiferencias && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" />
                <span>
                  Se registrará como <strong>retiro parcial / con diferencias</strong>.
                </span>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={handleIgualarAPedido}
                className="px-2.5 py-1 text-xs font-medium rounded-md border border-amber-200 bg-white hover:bg-amber-100 text-amber-800 flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3 h-3" />
                Igualar a lo pedido
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="font-medium whitespace-nowrap">
                Fecha de retiro
              </span>
              <input
                type="date"
                required
                disabled={loading}
                value={fechaRetiro}
                onChange={(e) => setFechaRetiro(e.target.value)}
                className="px-2 py-1 text-xs border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:opacity-50"
              />
            </label>

            <div className="flex items-center justify-end gap-2 ml-auto">
              <button
                type="button"
                disabled={loading}
                onClick={onCancel}
                className="px-4 py-2 text-sm font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={loading}
                className={`px-4 py-2 text-sm font-medium text-white rounded-lg flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 ${
                  modo === 'retirar'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-slate-900 hover:bg-slate-800'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                {loading
                  ? 'Guardando...'
                  : modo === 'retirar'
                  ? 'Confirmar retiro'
                  : 'Guardar cambios'}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>,
    document.body
  );
}
