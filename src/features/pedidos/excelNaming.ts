import type { CategoriaMaterial, PedidoItem } from '../../shared/types';

/**
 * Mapa de matrícula -> segmento [sector/tipo de material] para medidores/módems.
 */
export const ETIQUETAS_POR_MATRICULA: Record<string, string> = {
  '1091001': 'CS-MEDIDORES MONOFASICOS',
  '1091003': 'CS-MEDIDORES TRIFASICOS',
  '1081513': 'MI-MEDIDOR DDZ',
  '1080001': 'CS-MODEM DDZ GPRS',
  '1080003': 'CS-MODEM DDZ PLC',
  '1083310': 'MI-MEDIDORES I310',
  '1080002': 'MI-MODEM GPRS I310',
  '1080004': 'MI-MODEM PLC I310',
};

/**
 * Prefijo de sector para pedidos compuestos únicamente por POSTES, según apellido.
 */
const SECTOR_POSTE_POR_APELLIDO: Record<string, string> = {
  casali: 'CCR-POSTE',
  vazquez: 'MANTENIMIENTO-POSTE',
};

export function esMaterialExclusivo(
  matricula: string | number,
  categoria?: CategoriaMaterial
): boolean {
  return (
    categoria === 'MEDIDOR' ||
    String(matricula).trim() in ETIQUETAS_POR_MATRICULA
  );
}

export function tieneMezclaInvalida(items: PedidoItem[]): boolean {
  if (items.length <= 1) return false;
  const matriculasUnicas = new Set(items.map((i) => String(i.matricula).trim()));
  if (matriculasUnicas.size <= 1) return false;

  return items.some((i) => esMaterialExclusivo(i.matricula, i.categoria));
}

function formatearFechaGuiones(fechaISO: string): string {
  const [anio, mes, dia] = fechaISO.split('-');
  if (!anio || !mes || !dia) return fechaISO;
  return `${dia.padStart(2, '0')}-${mes.padStart(2, '0')}-${anio}`;
}

function capitalizar(texto: string): string {
  const limpio = texto.trim().toLowerCase();
  if (!limpio) return '';
  return limpio.charAt(0).toUpperCase() + limpio.slice(1);
}

function extraerApellido(responsableNombre: string): string {
  const limpio = responsableNombre.trim();
  if (!limpio) return '';

  if (limpio.includes(',')) {
    const partes = limpio.split(',').map((p) => p.trim()).filter(Boolean);
    return capitalizar(partes[partes.length - 1] ?? '');
  }

  const palabras = limpio.split(/\s+/).filter(Boolean);
  return capitalizar(palabras[palabras.length - 1] ?? '');
}

function resolverEtiquetaMaterial(items: PedidoItem[], apellido: string): string {
  if (items.length === 0) return 'VARIOS';

  // 1. Si hay un medidor/módem mapeado por matrícula
  const itemMapeado = items.find(
    (item) => String(item.matricula).trim() in ETIQUETAS_POR_MATRICULA
  );
  if (itemMapeado) {
    return ETIQUETAS_POR_MATRICULA[String(itemMapeado.matricula).trim()];
  }

  // 2. Si todos los ítems pertenecen a la misma categoría específica
  const categorias = new Set<CategoriaMaterial>(
    items.map((i) => i.categoria ?? 'VARIOS')
  );

  if (categorias.size === 1) {
    const unica = [...categorias][0];
    if (unica === 'POSTE') {
      const claveApellido = apellido.toLowerCase();
      return SECTOR_POSTE_POR_APELLIDO[claveApellido] ?? 'POSTE';
    }
    if (unica === 'TAPA') return 'TAPAS';
    if (unica === 'CABLE') return 'CABLE';
    if (unica === 'MEDIDOR') return 'MEDIDORES';
  }

  // 3. Cualquier mezcla (o categoría VARIOS)
  return 'VARIOS';
}

function limpiarCaracteresArchivo(nombre: string): string {
  return nombre.replace(/[<>:"/\\|?*]/g, '').trim();
}

export function generarNombreArchivoExcel(params: {
  reserva: string;
  responsable_nombre: string;
  fecha_pedido: string;
  items: PedidoItem[];
}): string {
  const reserva = params.reserva.trim().toUpperCase();
  const fecha = formatearFechaGuiones(params.fecha_pedido);
  const apellido = extraerApellido(params.responsable_nombre);
  const tipoMaterial = resolverEtiquetaMaterial(params.items, apellido);

  const nombreBase = `PEDIDO MATERIALES-${reserva}-${tipoMaterial}-${fecha} - ${apellido}`;
  return `${limpiarCaracteresArchivo(nombreBase)}.xlsx`;
}