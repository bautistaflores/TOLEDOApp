import { useRef, useState, type ChangeEvent } from 'react';
import { Upload, FileSpreadsheet, X, AlertCircle, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  descargarPlantillaMateriales,
  parsearExcelMateriales,
} from '../lib/excelImporter';
import { catalogosService } from '../services/catalogosService';

interface Props {
  onImported: () => void;
}

interface ResumenImportacion {
  agregados: number;
  repetidos: string[];
  filasInvalidas: number[];
}

export function ImportarMaterialesBar({ onImported }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [importando, setImportando] = useState(false);
  const [resumen, setResumen] = useState<ResumenImportacion | null>(null);

  async function handleArchivoSeleccionado(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // Permite volver a subir el mismo archivo si hace falta
    if (!file) return;

    setImportando(true);
    setResumen(null);

    try {
      const { validos, filasInvalidas } = await parsearExcelMateriales(file);

      if (validos.length === 0) {
        toast.error(
          'No se encontraron filas válidas. Verificá las columnas Matrícula y Descripción.'
        );
        return;
      }

      const { agregados, repetidos } =
        await catalogosService.importarMaterialesMasivo(validos);

      setResumen({ agregados, repetidos, filasInvalidas });

      if (agregados > 0 && repetidos.length === 0) {
        toast.success(`Se importaron ${agregados} materiales correctamente.`);
      } else if (agregados > 0 && repetidos.length > 0) {
        toast.warning(
          `Se importaron ${agregados} materiales y se omitieron ${repetidos.length} repetidos.`
        );
      } else {
        toast.info(
          `No se agregó ningún material: los ${repetidos.length} del archivo ya existían.`
        );
      }

      if (agregados > 0) {
        onImported();
      }
    } catch (err) {
      console.error(err);
      toast.error(
        err instanceof Error
          ? err.message
          : 'Error al leer el Excel. Asegurate de que sea un archivo .xlsx válido.'
      );
    } finally {
      setImportando(false);
    }
  }

  return (
    <div className="border-t border-slate-200 pt-4 mt-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-slate-800">
            Importación masiva desde Excel (.xlsx)
          </p>
          <p className="text-xs text-slate-500">
            Columnas: Matrícula, Descripción, U.M. (PZ / MTS) y Categoría (Medidor,
            Cable, Poste, Tapa o Varios).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={descargarPlantillaMateriales}
            className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Descargar plantilla
          </button>

          <button
            type="button"
            disabled={importando}
            onClick={() => inputRef.current?.click()}
            className="px-3 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg flex items-center gap-1.5 transition cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            {importando ? 'Importando...' : 'Importar Excel'}
          </button>

          <input
            ref={inputRef}
            type="file"
            accept=".xlsx"
            onChange={handleArchivoSeleccionado}
            className="hidden"
          />
        </div>
      </div>

      {/* Resumen detallado post-importación */}
      {resumen && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-2 relative">
          <button
            type="button"
            onClick={() => setResumen(null)}
            className="absolute top-2.5 right-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
            title="Cerrar aviso"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 font-semibold text-slate-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Importación finalizada: {resumen.agregados} agregados ·{' '}
              {resumen.repetidos.length} repetidos omitidos
            </span>
          </div>

          {resumen.repetidos.length > 0 && (
            <div className="space-y-1 pt-1">
              <p className="flex items-center gap-1 font-medium text-amber-700">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                Matrículas repetidas (no se volvieron a cargar):
              </p>
              <div className="max-h-24 overflow-y-auto font-mono text-[11px] text-slate-600 bg-white border border-slate-200 rounded p-2">
                {resumen.repetidos.join(', ')}
              </div>
            </div>
          )}

          {resumen.filasInvalidas.length > 0 && (
            <p className="text-red-600">
              Filas omitidas por falta de matrícula o descripción:{' '}
              {resumen.filasInvalidas.join(', ')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}