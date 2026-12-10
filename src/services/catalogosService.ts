import { supabase } from '../lib/supabase';
import type { CategoriaMaterial, MaterialCatalogo, Responsable } from '../types';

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

  async actualizarResponsable(
    id: number,
    nombre: string,
    reserva_default: string
  ): Promise<void> {
    const { error } = await supabase
      .from('responsables')
      .update({ nombre: nombre.trim(), reserva_default: reserva_default.trim() })
      .eq('id', id);

    if (error) throw error;
  },

  async eliminarResponsable(id: number): Promise<void> {
    const { error } = await supabase.from('responsables').delete().eq('id', id);
    if (error) throw error;
  },

  async crearMaterial(
    matricula: string,
    descripcion: string,
    um: string,
    categoria: CategoriaMaterial
  ): Promise<MaterialCatalogo> {
    const { data, error } = await supabase
      .from('materiales')
      .insert({
        matricula: matricula.trim(),
        descripcion: descripcion.trim().toUpperCase(),
        um: um.trim().toUpperCase(),
        categoria,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async actualizarMaterial(
    id: number,
    matricula: string,
    descripcion: string,
    um: string,
    categoria: CategoriaMaterial
  ): Promise<void> {
    const { error } = await supabase
      .from('materiales')
      .update({
        matricula: matricula.trim(),
        descripcion: descripcion.trim().toUpperCase(),
        um: um.trim().toUpperCase(),
        categoria,
      })
      .eq('id', id);

    if (error) throw error;
  },

  async eliminarMaterial(id: number): Promise<void> {
    const { error } = await supabase.from('materiales').delete().eq('id', id);
    if (error) throw error;
  },
};