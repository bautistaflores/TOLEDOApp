import { saveAs } from 'file-saver';
import { esValeriaVazquez, type DatosExcel } from './excelGenerator';

function formatearFechaAR(fechaISO: string): string {
  const [anio, mes, dia] = fechaISO.split('-');
  if (!anio || !mes || !dia) return fechaISO;
  return `${Number(dia)}/${Number(mes)}/${anio}`;
}

function cargarImagen(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function truncarTexto(
  ctx: CanvasRenderingContext2D,
  texto: string,
  maxWidth: number
): string {
  if (ctx.measureText(texto).width <= maxWidth) return texto;
  let recortado = texto;
  while (recortado.length > 0 && ctx.measureText(`${recortado}...`).width > maxWidth) {
    recortado = recortado.slice(0, -1);
  }
  return `${recortado}...`;
}

async function generarBlobImagenPedido(pedido: DatosExcel): Promise<Blob> {
  const colWidths = [260, 420, 75, 135]; // A, B, C, D
  const totalWidth = colWidths.reduce((a, b) => a + b, 0);
  const pad = 12;

  const incluirGrafo = esValeriaVazquez(pedido.responsable_nombre);
  const metadata: [string, string][] = [
    ['Sector solicitante - Reserva :', pedido.reserva],
    ['Pedido por (responsable del sector):', pedido.responsable_nombre],
    ...(incluirGrafo
      ? ([['Numero de Grafo:', pedido.numero_grafo ?? '']] as [string, string][])
      : []),
    ['Almacén de Origen (central / rural)', pedido.almacen],
    ['Contratista:', pedido.contratista],
    ['Fecha del pedido:', formatearFechaAR(pedido.fecha_pedido)],
  ];

  const totalFilasItems = Math.max(pedido.items.length, 3);

  const hTitulo = 58;
  const hMeta = 30;
  const hId = 44;
  const hSub = 32;
  const hHeader = 32;
  const hItem = 28;

  const totalHeight =
    hTitulo +
    metadata.length * hMeta +
    hId +
    hSub +
    hHeader +
    totalFilasItems * hItem;

  const scale = 2; // Alta nitidez para celular y WhatsApp Web
  const canvas = document.createElement('canvas');
  canvas.width = (totalWidth + pad * 2) * scale;
  canvas.height = (totalHeight + pad * 2) * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el canvas');

  ctx.scale(scale, scale);

  // Fondo blanco general
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, totalWidth + pad * 2, totalHeight + pad * 2);

  const gris = '#BFBFBF';
  const colX = [
    pad,
    pad + colWidths[0],
    pad + colWidths[0] + colWidths[1],
    pad + colWidths[0] + colWidths[1] + colWidths[2],
  ];

  function dibujarCelda(
    x: number,
    y: number,
    w: number,
    h: number,
    opts?: {
      fill?: string;
      texto?: string;
      bold?: boolean;
      size?: number;
      align?: 'left' | 'center';
      underline?: boolean;
    }
  ) {
    if (opts?.fill) {
      ctx!.fillStyle = opts.fill;
      ctx!.fillRect(x, y, w, h);
    }

    ctx!.strokeStyle = '#000000';
    ctx!.lineWidth = 1;
    ctx!.strokeRect(x, y, w, h);

    if (opts?.texto) {
      const size = opts.size ?? 13;
      ctx!.font = `${opts.bold ? 'bold ' : ''}${size}px Arial, sans-serif`;
      ctx!.fillStyle = '#000000';
      ctx!.textBaseline = 'middle';

      const textoFinal = truncarTexto(ctx!, opts.texto, w - 16);
      const align = opts.align ?? 'left';
      ctx!.textAlign = align;

      const textX = align === 'center' ? x + w / 2 : x + 8;
      const textY = y + h / 2 + 1;
      ctx!.fillText(textoFinal, textX, textY);

      if (opts.underline) {
        const textWidth = ctx!.measureText(textoFinal).width;
        const startX = align === 'center' ? textX - textWidth / 2 : textX;
        ctx!.beginPath();
        ctx!.lineWidth = 1.5;
        ctx!.moveTo(startX, textY + size * 0.52);
        ctx!.lineTo(startX + textWidth, textY + size * 0.52);
        ctx!.stroke();
      }
    }
  }

  let y = pad;

  // Fila 1: Título + Logo
  dibujarCelda(colX[0], y, colWidths[0] + colWidths[1] + colWidths[2], hTitulo, {
    fill: gris,
    texto: 'PEDIDO DE TRANSFERENCIA DE MATERIALES PARA CONTRATISTAS',
    bold: true,
    size: 14,
    align: 'center',
  });
  dibujarCelda(colX[3], y, colWidths[3], hTitulo, { fill: '#FFFFFF' });

  const logo = await cargarImagen('/logo.jpg');
  if (logo) {
    const maxW = colWidths[3] - 12;
    const maxH = hTitulo - 10;
    const ratio = Math.min(maxW / logo.width, maxH / logo.height);
    const drawW = logo.width * ratio;
    const drawH = logo.height * ratio;
    const drawX = colX[3] + (colWidths[3] - drawW) / 2;
    const drawY = y + (hTitulo - drawH) / 2;
    ctx.drawImage(logo, drawX, drawY, drawW, drawH);
  }
  y += hTitulo;

  // Filas de cabecera
  const valorWidth = colWidths[1] + colWidths[2] + colWidths[3];
  for (const [label, valor] of metadata) {
    dibujarCelda(colX[0], y, colWidths[0], hMeta, {
      fill: gris,
      texto: label,
      size: 13,
      align: 'left',
    });
    dibujarCelda(colX[1], y, valorWidth, hMeta, {
      fill: '#FFFFFF',
      texto: valor,
      size: 13,
      align: 'left',
    });
    y += hMeta;
  }

  // Fila ID
  const textoId = pedido.codigo_id ? `ID:${pedido.codigo_id}` : '';
  dibujarCelda(colX[0], y, totalWidth, hId, {
    fill: '#FFFFFF',
    texto: textoId,
    bold: true,
    size: 22,
    align: 'center',
    underline: Boolean(pedido.codigo_id),
  });
  y += hId;

  // Subtítulo
  dibujarCelda(colX[0], y, totalWidth, hSub, {
    fill: gris,
    texto: 'DETALLE DE LOS MATERIALES SOLICITADOS PARA TRANSFERIR',
    bold: true,
    size: 13,
    align: 'center',
  });
  y += hSub;

  // Encabezados de tabla
  const headers = ['MATRICULA', 'DESCRIPCION', 'U.M.', 'CANTIDAD'];
  headers.forEach((h, i) => {
    dibujarCelda(colX[i], y, colWidths[i], hHeader, {
      fill: i === 1 || i === 2 ? gris : '#FFFFFF',
      texto: h,
      bold: true,
      size: 13,
      align: 'center',
    });
  });
  y += hHeader;

  // Ítems
  for (let i = 0; i < totalFilasItems; i++) {
    const item = pedido.items[i];
    const valores = item
      ? [item.matricula, item.descripcion, item.um, String(item.cantidad)]
      : ['', '', '', ''];

    valores.forEach((val, colIdx) => {
      dibujarCelda(colX[colIdx], y, colWidths[colIdx], hItem, {
        fill: colIdx === 1 || colIdx === 2 ? gris : '#FFFFFF',
        texto: val,
        bold: colIdx === 3,
        size: 12,
        align: 'center',
      });
    });
    y += hItem;
  }

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('No se pudo generar la imagen'));
    }, 'image/png');
  });
}

export async function descargarImagenPedido(pedido: DatosExcel) {
  const blob = await generarBlobImagenPedido(pedido);
  const sufijo = pedido.codigo_id ? `ID-${pedido.codigo_id}` : pedido.reserva;
  saveAs(blob, `Pedido_${sufijo}.png`);
}

export async function copiarImagenPedido(pedido: DatosExcel): Promise<'copiado' | 'descargado'> {
  const blob = await generarBlobImagenPedido(pedido);

  if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      return 'copiado';
    } catch {
      // Si el navegador bloquea el portapapeles, descarga el archivo como respaldo
    }
  }

  const sufijo = pedido.codigo_id ? `ID-${pedido.codigo_id}` : pedido.reserva;
  saveAs(blob, `Pedido_${sufijo}.png`);
  return 'descargado';
}

export async function imprimirPedido(pedido: DatosExcel) {
  const blob = await generarBlobImagenPedido(pedido);
  const url = URL.createObjectURL(blob);

  // Limpia cualquier iframe de impresión anterior
  const prevIframe = document.getElementById('toledo-print-frame');
  if (prevIframe) prevIframe.remove();

  const iframe = document.createElement('iframe');
  iframe.id = 'toledo-print-frame';
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    URL.revokeObjectURL(url);
    iframe.remove();
    throw new Error('No se pudo abrir la vista de impresión');
  }

  doc.open();
  doc.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Pedido ${pedido.codigo_id ? `ID ${pedido.codigo_id}` : pedido.reserva}</title>
        <style>
          @page { size: landscape; margin: 8mm; }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          html, body {
            width: 100%;
            height: 100%;
            overflow: hidden;
            background: #fff;
          }
          .print-container {
            width: 100%;
            height: 100%;
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
            page-break-inside: avoid;
            break-inside: avoid;
          }
          img {
            display: block;
            width: 100%;
            height: 100%;
            max-width: 100%;
            max-height: 100%;
            object-fit: contain;
          }
        </style>
      </head>
      <body>
        <div class="print-container">
          <img id="sheet-img" src="${url}" />
        </div>
      </body>
    </html>
  `);
  doc.close();

  const img = doc.getElementById('sheet-img') as HTMLImageElement | null;
  if (!img) return;

  img.onload = () => {
    const win = iframe.contentWindow;
    if (!win) return;

    const limpiar = () => {
      URL.revokeObjectURL(url);
      iframe.remove();
    };

    win.onafterprint = limpiar;
    win.focus();
    win.print();
  };
}