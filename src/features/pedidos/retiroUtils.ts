import type { PedidoItem } from '../../shared/types';

export type TipoDiferenciaItem =
  | 'igual'
  | 'parcial'
  | 'sin_entrega'
  | 'excedente';

export type BadgeDiferenciaPedido = 'PARCIAL' | 'DIFERENCIA' | null;

export function getTipoDiferenciaItem(item: PedidoItem): TipoDiferenciaItem {
  if (
    item.cantidad_retirada === null ||
    item.cantidad_retirada === undefined
  ) {
    return 'igual';
  }

  const pedida = Number(item.cantidad);
  const retirada = Number(item.cantidad_retirada);

  if (retirada === pedida) return 'igual';
  if (retirada === 0) return 'sin_entrega';
  if (retirada < pedida) return 'parcial';
  return 'excedente';
}

export function esPedidoConDiferencias(items: PedidoItem[]): boolean {
  return items.some((item) => getTipoDiferenciaItem(item) !== 'igual');
}

export function getBadgeDiferenciaPedido(
  items: PedidoItem[]
): BadgeDiferenciaPedido {
  if (!esPedidoConDiferencias(items)) return null;

  const tieneFaltante = items.some((item) => {
    const tipo = getTipoDiferenciaItem(item);
    return tipo === 'parcial' || tipo === 'sin_entrega';
  });

  return tieneFaltante ? 'PARCIAL' : 'DIFERENCIA';
}

export function getHoyLocalISO(): string {
  const hoy = new Date();
  const y = hoy.getFullYear();
  const m = String(hoy.getMonth() + 1).padStart(2, '0');
  const d = String(hoy.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isoToLocalDateInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return getHoyLocalISO();
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function construirRetiradoAtIso(params: {
  modo: 'retirar' | 'editar';
  fechaInput: string;
  retiradoAtActual?: string | null;
}): string {
  const { modo, fechaInput, retiradoAtActual } = params;
  const [y, m, d] = fechaInput.split('-').map(Number);

  if (modo === 'retirar') {
    if (fechaInput === getHoyLocalISO()) {
      return new Date().toISOString();
    }
    const now = new Date();
    return new Date(
      y,
      m - 1,
      d,
      now.getHours(),
      now.getMinutes(),
      now.getSeconds()
    ).toISOString();
  }

  if (retiradoAtActual && isoToLocalDateInput(retiradoAtActual) === fechaInput) {
    return retiradoAtActual;
  }

  if (retiradoAtActual) {
    const orig = new Date(retiradoAtActual);
    if (!Number.isNaN(orig.getTime())) {
      return new Date(
        y,
        m - 1,
        d,
        orig.getHours(),
        orig.getMinutes(),
        orig.getSeconds()
      ).toISOString();
    }
  }

  return new Date(y, m - 1, d, 12, 0, 0).toISOString();
}
