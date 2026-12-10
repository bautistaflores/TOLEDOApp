import type { PedidoItem } from '../types';

/**
 * Mapa de matrícula -> segmento [sector/tipo de material] para el nombre del Excel.
 * Todos los materiales listados acá son EXCLUSIVOS (van en un Excel por separado).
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

export function esMaterialExclusivo(matricula: string | number): boolean {
  return String(matricula).trim() in ETIQUETAS_POR_MATRICULA;
}

export function tieneMezclaInvalida(items: PedidoItem[]): boolean {
  if (items.length <= 1) return false;
  const matriculasUnicas = new Set(items.map((i) => String(i.matricula).trim()));
  if (matriculasUnicas.size <= 1) return false;

  return items.some((i) => esMaterialExclusivo(i.matricula));
}

function formatearFechaGuiones(fechaISO: string): string {
  const [anio, mes, dia] = fechaISO.split('-');
  if (!anio || !mes || !dia) return fechaISO;
  return `${Number(dia)}-${Number(mes)}-${anio}`;
}

function capitalizar(texto: string): string {
  const limpio = texto.trim().toLowerCase();
  if (!limpio) return '';
  return limpio.charAt(0).toUpperCase() + limpio.slice(1);
}

function extraerApellido(responsableNombre: string): string {
    const limpio = responsableNombre.trim();
    if (!limpio) return '';
  
    // Si tiene coma ("Cristian, Sarena") -> toma lo que está después de la coma ("Sarena")
    if (limpio.includes(',')) {
      const partes = limpio.split(',').map((p) => p.trim()).filter(Boolean);
      return capitalizar(partes[partes.length - 1] ?? '');
    }
  
    // Si no tiene coma ("Cristian Sarena") -> toma la última palabra
    const palabras = limpio.split(/\s+/).filter(Boolean);
    return capitalizar(palabras[palabras.length - 1] ?? '');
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

  const itemMapeado = params.items.find((item) =>
    esMaterialExclusivo(item.matricula)
  );

  const tipoMaterial = itemMapeado
    ? ETIQUETAS_POR_MATRICULA[String(itemMapeado.matricula).trim()]
    : 'VARIOS';

  const nombreBase = `PEDIDO MATERIALES-${reserva}-${tipoMaterial}-${fecha} - ${apellido}`;
  return `${limpiarCaracteresArchivo(nombreBase)}.xlsx`;
}