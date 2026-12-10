import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import type { PedidoItem, Almacen } from '../types';
import { generarNombreArchivoExcel } from './excelNaming';

export interface DatosExcel {
  codigo_id?: string | null;
  reserva: string;
  responsable_nombre: string;
  almacen: Almacen;
  contratista: string;
  fecha_pedido: string; // YYYY-MM-DD
  items: PedidoItem[];
}

function formatearFechaAR(fechaISO: string): string {
  const [anio, mes, dia] = fechaISO.split('-');
  if (!anio || !mes || !dia) return fechaISO;
  return `${Number(dia)}/${Number(mes)}/${anio}`;
}

async function cargarImagenBase64(ruta: string): Promise<string | null> {
  try {
    const res = await fetch(ruta);
    if (!res.ok) return null;
    const blob = await res.blob();

    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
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

  // Insertar logo en D1
  const logoBase64 = await cargarImagenBase64('/logo.jpg');
  if (logoBase64) {
    const logoId = workbook.addImage({
      base64: logoBase64,
      extension: 'jpeg',
    });
    sheet.addImage(logoId, 'D1:D1');
  }

  // Filas 2 a 6: Cabecera
  const fechaFormateada = formatearFechaAR(pedido.fecha_pedido);
  const metadata: [string, string][] = [
    ['Sector solicitante - Reserva :', pedido.reserva],
    ['Pedido por (responsable del sector):', pedido.responsable_nombre],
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
    cellValor.font = { name: 'Arial', size: 11 };
    cellValor.alignment = { vertical: 'middle', horizontal: 'left' };

    ['B', 'C', 'D'].forEach((col) => {
      sheet.getCell(`${col}${rowNum}`).border = bordeFino;
    });
    sheet.getRow(rowNum).height = 22;
  });

  // Fila 7: En blanco si es PENDIENTE, o "ID:XXXXXXX" si ya tiene codigo_id
  sheet.mergeCells('A7:D7');
  const cellId = sheet.getCell('A7');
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
    sheet.getCell(`${col}7`).border = bordeFino;
  });
  sheet.getRow(7).height = 32;

  // Fila 8: Subtítulo
  sheet.mergeCells('A8:D8');
  const subtitulo = sheet.getCell('A8');
  subtitulo.value = 'DETALLE DE LOS MATERIALES SOLICITADOS PARA TRANSFERIR';
  subtitulo.font = { name: 'Arial', size: 11, bold: true };
  subtitulo.alignment = { vertical: 'middle', horizontal: 'center' };
  subtitulo.fill = grisFill;
  ['A', 'B', 'C', 'D'].forEach((col) => {
    sheet.getCell(`${col}8`).border = bordeFino;
  });
  sheet.getRow(8).height = 24;

  // Fila 9: Encabezados de tabla
  const headers = ['MATRICULA', 'DESCRIPCION', 'U.M.', 'CANTIDAD'];
  const headerRow = sheet.getRow(9);
  headerRow.height = 24;
  headers.forEach((texto, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = texto;
    cell.font = { name: 'Arial', size: 11, bold: true };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = bordeFino;
    if (i === 1 || i === 2) cell.fill = grisFill;
  });

  // Filas 10+: Materiales (mínimo 3 filas para mantener estética)
  const totalFilas = Math.max(pedido.items.length, 3);
  for (let i = 0; i < totalFilas; i++) {
    const item = pedido.items[i];
    const row = sheet.getRow(10 + i);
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