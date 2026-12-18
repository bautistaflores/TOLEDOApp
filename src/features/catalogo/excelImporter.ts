import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import type { CategoriaMaterial } from '../../shared/types';

export interface MaterialImportado {
  matricula: string;
  descripcion: string;
  um: 'PZ' | 'MTS';
  categoria: CategoriaMaterial;
}

export interface ResultadoParseo {
  validos: MaterialImportado[];
  filasInvalidas: number[];
}

function normalizarTexto(texto: string): string {
  return texto
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function extraerTextoCelda(cell: ExcelJS.Cell): string {
  const val = cell.value;
  if (val === null || val === undefined) return '';
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return String(val).trim();
  }
  if (typeof val === 'object') {
    if ('result' in val && val.result !== undefined && val.result !== null) {
      return String(val.result).trim();
    }
    if ('text' in val && typeof val.text === 'string') {
      return val.text.trim();
    }
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((r) => r.text).join('').trim();
    }
  }
  return '';
}

function normalizarUM(valor: string): 'PZ' | 'MTS' {
  const norm = normalizarTexto(valor);
  if (norm === 'M' || norm === 'MT' || norm === 'MTS' || norm.startsWith('METRO')) {
    return 'MTS';
  }
  return 'PZ';
}

function normalizarCategoria(valor: string): CategoriaMaterial {
  const norm = normalizarTexto(valor);
  if (norm.includes('MEDIDOR') || norm.includes('MODEM')) return 'MEDIDOR';
  if (norm.includes('CABLE')) return 'CABLE';
  if (norm.includes('POSTE')) return 'POSTE';
  if (norm.includes('TAPA')) return 'TAPA';
  return 'VARIOS';
}

export async function descargarPlantillaMateriales() {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Materiales');

  sheet.columns = [
    { header: 'MATRICULA', key: 'matricula', width: 16 },
    { header: 'DESCRIPCION', key: 'descripcion', width: 48 },
    { header: 'U.M.', key: 'um', width: 10 },
    { header: 'CATEGORIA', key: 'categoria', width: 16 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true };

  sheet.addRow({
    matricula: '1027500',
    descripcion: 'POSTE EUCALIPTO 7,5M DIAM CIMA 14A16CM',
    um: 'PZ',
    categoria: 'POSTE',
  });
  sheet.addRow({
    matricula: '1091001',
    descripcion: 'MEDIDOR MONOFÁSICO ELECTRÓNICO',
    um: 'PZ',
    categoria: 'MEDIDOR',
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  saveAs(blob, 'Plantilla_Materiales_TOLEDO.xlsx');
}

export async function parsearExcelMateriales(file: File): Promise<ResultadoParseo> {
  const arrayBuffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(arrayBuffer);

  const sheet = workbook.worksheets[0];
  if (!sheet) {
    throw new Error('El archivo Excel no contiene hojas.');
  }

  // Detectar si la fila 1 es encabezado y en qué columna está cada campo
  const primeraFila = sheet.getRow(1);
  let colMatricula = 1;
  let colDescripcion = 2;
  let colUm = 3;
  let colCategoria = 4;
  let tieneEncabezado = false;

  primeraFila.eachCell((cell, colNumber) => {
    const h = normalizarTexto(extraerTextoCelda(cell));
    if (h.includes('MATRICULA')) {
      colMatricula = colNumber;
      tieneEncabezado = true;
    } else if (h.includes('DESCRIPCION') || h.includes('MATERIAL')) {
      colDescripcion = colNumber;
      tieneEncabezado = true;
    } else if (h === 'UM' || h === 'U.M.' || h === 'U.M' || h.includes('UNIDAD')) {
      colUm = colNumber;
      tieneEncabezado = true;
    } else if (h.includes('CATEGORIA')) {
      colCategoria = colNumber;
      tieneEncabezado = true;
    }
  });

  const filaInicio = tieneEncabezado ? 2 : 1;
  const validos: MaterialImportado[] = [];
  const filasInvalidas: number[] = [];

  for (let r = filaInicio; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const matricula = extraerTextoCelda(row.getCell(colMatricula));
    const descripcion = extraerTextoCelda(row.getCell(colDescripcion));
    const umRaw = extraerTextoCelda(row.getCell(colUm));
    const catRaw = extraerTextoCelda(row.getCell(colCategoria));

    // Ignorar filas completamente vacías
    if (!matricula && !descripcion && !umRaw && !catRaw) continue;

    if (!matricula || !descripcion) {
      filasInvalidas.push(r);
      continue;
    }

    validos.push({
      matricula: matricula.trim(),
      descripcion: descripcion.trim().toUpperCase(),
      um: normalizarUM(umRaw),
      categoria: normalizarCategoria(catRaw),
    });
  }

  return { validos, filasInvalidas };
}