import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import type { PedidoItem, Almacen } from '../../shared/types';
import { generarNombreArchivoExcel } from './excelNaming';

export interface DatosExcel {
  codigo_id?: string | null;
  reserva: string;
  responsable_nombre: string;
  numero_grafo?: string | null;
  almacen: Almacen;
  contratista: string;
  fecha_pedido: string; // YYYY-MM-DD
  items: PedidoItem[];
}

export function esValeriaVazquez(nombre: string): boolean {
  const normalizado = nombre
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return normalizado.includes('valeria') && normalizado.includes('vazquez');
}

function formatearFechaAR(fechaISO: string): string {
  const soloFecha = fechaISO.trim().slice(0, 10);
  const [anio, mes, dia] = soloFecha.split('-');
  if (!anio || !mes || !dia) return fechaISO;
  return `${dia.padStart(2, '0')}/${mes.padStart(2, '0')}/${anio}`;
}

async function cargarImagenBase64(
  ruta: string
): Promise<{ base64: string; extension: 'png' | 'jpeg' } | null> {
  try {
    const res = await fetch(ruta);
    if (!res.ok) return null;

    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.startsWith('image/')) {
      console.warn('No se encontró una imagen válida en', ruta);
      return null;
    }

    const blob = await res.blob();
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

    const extension: 'png' | 'jpeg' =
      contentType.includes('jpeg') || contentType.includes('jpg')
        ? 'jpeg'
        : 'png';

    return { base64, extension };
  } catch (err) {
    console.warn('No se pudo cargar el logo:', err);
    return null;
  }
}

export async function generarExcelTransferencia(pedido: DatosExcel) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Transferencia');

  sheet.columns = [
    { width: 36 }, // A: Labels / Matrícula
    { width: 54 }, // B: Descripción
    { width: 10 }, // C: U.M.
    { width: 18 }, // D: Cantidad / Logo
  ];

  const grisFill: ExcelJS.Fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFBFBFBF' },
  };

  const bordeFino: Partial<ExcelJS.Borders> = {
    top: { style: 'thin' },
    left: { style: 'thin' },
    bottom: { style: 'thin' },
    right: { style: 'thin' },
  };

  // Fila 1: Título (A1:C1) + Logo (D1)
  sheet.mergeCells('A1:C1');
  const titulo = sheet.getCell('A1');
  titulo.value = 'PEDIDO DE TRANSFERENCIA DE MATERIALES PARA CONTRATISTAS';
  titulo.font = { name: 'Arial', size: 12, bold: true };
  titulo.alignment = { vertical: 'middle', horizontal: 'center' };
  titulo.fill = grisFill;
  ['A1', 'B1', 'C1', 'D1'].forEach((ref) => {
    sheet.getCell(ref).border = bordeFino;
  });
  sheet.getRow(1).height = 44;

  // Insertar logo en D1 con tamaño explícito
  const logoData = await cargarImagenBase64('/logo.jpg');
  if (logoData) {
    const logoId = workbook.addImage({
      base64: logoData.base64,
      extension: logoData.extension,
    });
    sheet.addImage(logoId, {
      tl: { col: 3.05, row: 0.1 },
      ext: { width: 120, height: 48 },
    });
  }

  // Cabecera dinámica (agrega "Numero de Grafo:" solo para Valeria, Vazquez)
  const fechaFormateada = formatearFechaAR(pedido.fecha_pedido);
  const incluirGrafo = esValeriaVazquez(pedido.responsable_nombre);

  const metadata: [string, string][] = [
    ['Sector solicitante - Reserva :', pedido.reserva],
    ['Pedido por (responsable del sector):', pedido.responsable_nombre],
    ...(incluirGrafo
      ? ([['Numero de Grafo:', pedido.numero_grafo ?? '']] as [string, string][])
      : []),
    ['Almacén de Origen (central / rural)', pedido.almacen],
    ['Contratista:', pedido.contratista],
    ['Fecha del pedido:', fechaFormateada],
  ];

  metadata.forEach(([label, valor], idx) => {
    const rowNum = idx + 2;
    const cellLabel = sheet.getCell(`A${rowNum}`);
    cellLabel.value = label;
    cellLabel.font = { name: 'Arial', size: 11 };
    cellLabel.fill = grisFill;
    cellLabel.alignment = { vertical: 'middle', horizontal: 'left' };
    cellLabel.border = bordeFino;

    sheet.mergeCells(`B${rowNum}:D${rowNum}`);
    const cellValor = sheet.getCell(`B${rowNum}`);
    cellValor.value = valor;
    if (label === 'Fecha del pedido:') {
      cellValor.numFmt = '@';
    }
    cellValor.font = { name: 'Arial', size: 11 };
    cellValor.alignment = { vertical: 'middle', horizontal: 'left' };

    ['B', 'C', 'D'].forEach((col) => {
      sheet.getCell(`${col}${rowNum}`).border = bordeFino;
    });
    sheet.getRow(rowNum).height = 22;
  });

  // Filas calculadas dinámicamente (7/8/9/10 normal, o 8/9/10/11 con Grafo)
  const filaId = 2 + metadata.length;
  const filaSubtitulo = filaId + 1;
  const filaHeaders = filaId + 2;
  const filaInicioItems = filaId + 3;

  // Fila ID: En blanco si es PENDIENTE, o "ID:XXXXXXX" si ya tiene codigo_id
  sheet.mergeCells(`A${filaId}:D${filaId}`);
  const cellId = sheet.getCell(`A${filaId}`);
  const tieneId = Boolean(pedido.codigo_id);
  cellId.value = tieneId ? `ID:${pedido.codigo_id}` : '';
  cellId.font = {
    name: 'Arial',
    size: 18,
    bold: true,
    underline: tieneId,
  };
  cellId.alignment = { vertical: 'middle', horizontal: 'center' };
  ['A', 'B', 'C', 'D'].forEach((col) => {
    sheet.getCell(`${col}${filaId}`).border = bordeFino;
  });
  sheet.getRow(filaId).height = 32;

  // Fila Subtítulo
  sheet.mergeCells(`A${filaSubtitulo}:D${filaSubtitulo}`);
  const subtitulo = sheet.getCell(`A${filaSubtitulo}`);
  subtitulo.value = 'DETALLE DE LOS MATERIALES SOLICITADOS PARA TRANSFERIR';
  subtitulo.font = { name: 'Arial', size: 11, bold: true };
  subtitulo.alignment = { vertical: 'middle', horizontal: 'center' };
  subtitulo.fill = grisFill;
  ['A', 'B', 'C', 'D'].forEach((col) => {
    sheet.getCell(`${col}${filaSubtitulo}`).border = bordeFino;
  });
  sheet.getRow(filaSubtitulo).height = 24;

  // Fila Encabezados de tabla
  const headers = ['MATRICULA', 'DESCRIPCION', 'U.M.', 'CANTIDAD'];
  const headerRow = sheet.getRow(filaHeaders);
  headerRow.height = 24;
  headers.forEach((texto, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = texto;
    cell.font = { name: 'Arial', size: 11, bold: true };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = bordeFino;
    if (i === 1 || i === 2) cell.fill = grisFill;
  });

  // Filas Materiales (mínimo 3 filas para mantener estética)
  const totalFilas = Math.max(pedido.items.length, 3);
  for (let i = 0; i < totalFilas; i++) {
    const item = pedido.items[i];
    const row = sheet.getRow(filaInicioItems + i);
    row.height = 21;

    const valores = item
      ? [item.matricula, item.descripcion, item.um, item.cantidad]
      : ['', '', '', ''];

    valores.forEach((val, colIdx) => {
      const cell = row.getCell(colIdx + 1);
      cell.value = val;
      cell.font = { name: 'Arial', size: 10, bold: colIdx === 3 };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = bordeFino;
      if (colIdx === 1 || colIdx === 2) cell.fill = grisFill;
    });
  }

  // Descarga
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const nombreArchivo = generarNombreArchivoExcel({
    reserva: pedido.reserva,
    responsable_nombre: pedido.responsable_nombre,
    fecha_pedido: pedido.fecha_pedido,
    items: pedido.items,
  });
  saveAs(blob, nombreArchivo);
}