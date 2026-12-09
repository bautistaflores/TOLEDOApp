import { useState, type FormEvent } from 'react';
import { X, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { catalogosService } from '../services/catalogosService';

interface Props {
  onClose: () => void;
  onSaved: () => void;
}

export function CatalogoModal({ onClose, onSaved }: Props) {
  const [tab, setTab] = useState<'material' | 'responsable'>('material');

  // Material
  const [matricula, setMatricula] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [um, setUm] = useState('PZ');

  // Responsable
  const [nombre, setNombre] = useState('');
  const [reservaDefault, setReservaDefault] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleGuardarMaterial(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await catalogosService.crearMaterial(matricula, descripcion, um);
      toast.success('Material agregado al catálogo');
      setMatricula('');
      setDescripcion('');
      onSaved();
    } catch {
      toast.error('Error: verificá que la matrícula no esté repetida');
    } finally {
      setLoading(false);
    }
  }

  async function handleGuardarResponsable(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await catalogosService.crearResponsable(nombre, reservaDefault);
      toast.success('Responsable agregado');
      setNombre('');
      setReservaDefault('');
      onSaved();
    } catch {
      toast.error('Error: verificá que el responsable no exista ya');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl w-full max-w-md shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h3 className="font-bold text-slate-900">Administrar Catálogo</h3>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 text-sm font-medium">
          <button
            onClick={() => setTab('material')}
            className={`flex-1 py-2.5 cursor-pointer ${
              tab === 'material'
                ? 'border-b-2 border-slate-900 text-slate-900'
                : 'text-slate-500'
            }`}
          >
            Nuevo Material
          </button>
          <button
            onClick={() => setTab('responsable')}
            className={`flex-1 py-2.5 cursor-pointer ${
              tab === 'responsable'
                ? 'border-b-2 border-slate-900 text-slate-900'
                : 'text-slate-500'
            }`}
          >
            Nuevo Responsable
          </button>
        </div>

        <div className="p-5">
          {tab === 'material' ? (
            <form onSubmit={handleGuardarMaterial} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Matrícula
                </label>
                <input
                  required
                  value={matricula}
                  onChange={(e) => setMatricula(e.target.value)}
                  placeholder="Ej: 1027500"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Descripción
                </label>
                <input
                  required
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="Ej: POSTE EUCALIPTO 7,5M..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Unidad de Medida (U.M.)
                </label>
                <input
                  required
                  value={um}
                  onChange={(e) => setUm(e.target.value)}
                  placeholder="Ej: PZ, M, KG, UN"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Guardar Material
              </button>
            </form>
          ) : (
            <form onSubmit={handleGuardarResponsable} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Apellido y Nombre
                </label>
                <input
                  required
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej: Casali, Christian"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Reserva predeterminada
                </label>
                <input
                  required
                  value={reservaDefault}
                  onChange={(e) => setReservaDefault(e.target.value)}
                  placeholder="Ej: 74831"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Guardar Responsable
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}