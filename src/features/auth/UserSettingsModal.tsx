import { useState, type FormEvent } from 'react';
import { X, User, Lock, Check, LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../shared/lib/supabase';

interface Props {
  open: boolean;
  userId: string;
  email: string;
  nombreActual: string;
  onClose: () => void;
  onNombreActualizado: (nuevoNombre: string) => void;
  onSignOut: () => void | Promise<void>;
}

export function UserSettingsModal({
  open,
  userId,
  email,
  nombreActual,
  onClose,
  onNombreActualizado,
  onSignOut,
}: Props) {
  const [nombre, setNombre] = useState(nombreActual);
  const [guardandoNombre, setGuardandoNombre] = useState(false);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [guardandoPassword, setGuardandoPassword] = useState(false);

  if (!open) return null;

  async function handleGuardarNombre(e: FormEvent) {
    e.preventDefault();
    const limpio = nombre.trim();
    if (!limpio) {
      toast.error('El nombre no puede estar vacío');
      return;
    }

    setGuardandoNombre(true);
    try {
      const { error } = await supabase
        .from('perfiles')
        .update({ nombre: limpio })
        .eq('id', userId);

      if (error) throw error;

      onNombreActualizado(limpio);
      toast.success('Nombre actualizado');
    } catch (err) {
      console.error(err);
      toast.error('No se pudo actualizar el nombre');
    } finally {
      setGuardandoNombre(false);
    }
  }

  async function handleCambiarPassword(e: FormEvent) {
    e.preventDefault();

    if (password.length < 6) {
      toast.error('La contraseña debe tener al menos 6 caracteres');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Las contraseñas no coinciden');
      return;
    }

    setGuardandoPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;

      setPassword('');
      setConfirmPassword('');
      toast.success('Contraseña actualizada correctamente');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'No se pudo cambiar la contraseña'
      );
    } finally {
      setGuardandoPassword(false);
    }
  }

  async function handleSignOut() {
    onClose();
    await onSignOut();
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl w-full max-w-md shadow-xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h3 className="font-bold text-slate-900">Configuración de usuario</h3>
            <p className="text-xs text-slate-500">{email}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {/* Sección Nombre */}
          <form onSubmit={handleGuardarNombre} className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <User className="w-4 h-4" />
              Nombre visible
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Tu nombre"
                className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <button
                type="submit"
                disabled={guardandoNombre}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-sm font-medium rounded-lg flex items-center gap-1.5 transition cursor-pointer"
              >
                <Check className="w-4 h-4" />
                {guardandoNombre ? '...' : 'Guardar'}
              </button>
            </div>
          </form>

          {/* Sección Contraseña */}
          <form
            onSubmit={handleCambiarPassword}
            className="space-y-3 border-t border-slate-200 pt-5"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Lock className="w-4 h-4" />
              Cambiar contraseña
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Nueva contraseña
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Confirmar contraseña
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repetí la nueva contraseña"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={guardandoPassword}
              className="w-full py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition cursor-pointer"
            >
              {guardandoPassword ? 'Actualizando...' : 'Actualizar contraseña'}
            </button>
          </form>
        </div>

        <div className="px-5 py-3.5 bg-slate-50/50 border-t border-slate-200">
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full py-2 px-3 text-sm font-medium text-red-600 border border-red-200 hover:bg-red-50 rounded-lg flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Cerrar sesión
          </button>
        </div>
      </div>
    </div>
  );
}