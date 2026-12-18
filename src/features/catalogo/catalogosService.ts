import { supabase } from '../../shared/lib/supabase';
import type { CategoriaMaterial, MaterialCatalogo, Responsable } from '../../shared/types';
import type { MaterialImportado } from './excelImporter';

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

  async crearResponsable(
    nombre: string,
    reserva_default: string
  ): Promise<Responsable> {
    const { data, error } = await supabase
      .from('responsables')
      .insert({
        nombre: nombre.trim(),
        reserva_default: reserva_default.trim(),
      })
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
      .update({
        nombre: nombre.trim(),
        reserva_default: reserva_default.trim(),
      })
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
    categoria: CategoriaMaterial,
    reserva_default?: string | null
  ): Promise<MaterialCatalogo> {
    const reservaLimpia = reserva_default?.trim() || null;

    const { data, error } = await supabase
      .from('materiales')
      .insert({
        matricula: matricula.trim(),
        descripcion: descripcion.trim().toUpperCase(),
        um: um.trim().toUpperCase(),
        categoria,
        reserva_default: reservaLimpia,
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
    categoria: CategoriaMaterial,
    reserva_default?: string | null
  ): Promise<void> {
    const reservaLimpia = reserva_default?.trim() || null;

    const { error } = await supabase
      .from('materiales')
      .update({
        matricula: matricula.trim(),
        descripcion: descripcion.trim().toUpperCase(),
        um: um.trim().toUpperCase(),
        categoria,
        reserva_default: reservaLimpia,
      })
      .eq('id', id);

    if (error) throw error;
  },

  async eliminarMaterial(id: number): Promise<void> {
    const { error } = await supabase.from('materiales').delete().eq('id', id);
    if (error) throw error;
  },

  async importarMaterialesMasivo(items: MaterialImportado[]): Promise<{
    agregados: number;
    repetidos: string[];
  }> {
    // 1. Traer matrículas ya existentes en la base
    const { data: existentes, error: errSelect } = await supabase
      .from('materiales')
      .select('matricula');

    if (errSelect) throw errSelect;

    const existentesSet = new Set(
      (existentes ?? []).map((m) => String(m.matricula).trim().toLowerCase())
    );
    const vistosEnArchivo = new Set<string>();

    const paraInsertar: MaterialImportado[] = [];
    const repetidos: string[] = [];

    for (const item of items) {
      const clave = item.matricula.trim().toLowerCase();
      if (existentesSet.has(clave) || vistosEnArchivo.has(clave)) {
        repetidos.push(item.matricula);
      } else {
        vistosEnArchivo.add(clave);
        paraInsertar.push(item);
      }
    }

    // 2. Insertar en bloques de 500 filas
    const CHUNK_SIZE = 500;
    for (let i = 0; i < paraInsertar.length; i += CHUNK_SIZE) {
      const bloque = paraInsertar.slice(i, i + CHUNK_SIZE);
      const { error: errInsert } = await supabase
        .from('materiales')
        .insert(bloque);
      if (errInsert) throw errInsert;
    }

    return {
      agregados: paraInsertar.length,
      repetidos,
    };
  },
};