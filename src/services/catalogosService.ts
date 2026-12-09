import { supabase } from '../lib/supabase';
import type { MaterialCatalogo, Responsable } from '../types';

export const catalogosService = {
  async getResponsables(): Promise<Responsable[]> {
    const { data, error } = await supabase
      .from('responsables')
      .select('*')
      .order('nombre', { ascending: true });

    if (error) throw error;
    return data ?? [];
  },

  async getMateriales(): Promise<MaterialCatalogo[]> {
    const { data, error } = await supabase
      .from('materiales')
      .select('*')
      .order('descripcion', { ascending: true });

    if (error) throw error;
    return data ?? [];
  },

  async crearResponsable(nombre: string, reserva_default: string): Promise<Responsable> {
    const { data, error } = await supabase
      .from('responsables')
      .insert({ nombre: nombre.trim(), reserva_default: reserva_default.trim() })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async crearMaterial(matricula: string, descripcion: string, um: string): Promise<MaterialCatalogo> {
    const { data, error } = await supabase
      .from('materiales')
      .insert({
        matricula: matricula.trim(),
        descripcion: descripcion.trim().toUpperCase(),
        um: um.trim().toUpperCase(),
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },
};