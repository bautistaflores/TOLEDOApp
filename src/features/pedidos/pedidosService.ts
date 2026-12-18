import { supabase } from '../../shared/lib/supabase';
import type { NuevoPedidoInput, Pedido } from '../../shared/types';

export interface CantidadRetiradaInput {
  id?: number;
  matricula: string;
  cantidad_retirada: number;
}

async function persistirCantidadesRetiradas(
  pedidoId: string,
  items: CantidadRetiradaInput[]
): Promise<void> {
  for (const item of items) {
    if (!Number.isFinite(item.cantidad_retirada) || item.cantidad_retirada < 0) {
      throw new Error('Las cantidades retiradas deben ser mayores o iguales a 0');
    }
  }

  await Promise.all(
    items.map(async (item) => {
      const baseQuery = supabase
        .from('pedido_items')
        .update({ cantidad_retirada: item.cantidad_retirada })
        .eq('pedido_id', pedidoId);

      const { error } =
        item.id !== undefined
          ? await baseQuery.eq('id', item.id)
          : await baseQuery.eq('matricula', item.matricula);

      if (error) throw error;
    })
  );
}

export const pedidosService = {
  async getAll(): Promise<Pedido[]> {
    const { data, error } = await supabase
      .from('pedidos')
      .select(`
        *,
        pedido_items (*),
        creador:perfiles!creado_por (nombre),
        actualizador:perfiles!actualizado_por (nombre)
      `)
      .order('created_at', { ascending: false })
      .order('id', { referencedTable: 'pedido_items', ascending: true });

    if (error) throw error;
    return (data as unknown as Pedido[]) ?? [];
  },

  async crear(input: NuevoPedidoInput, userId: string): Promise<Pedido> {
    const { data: pedido, error: pedidoError } = await supabase
      .from('pedidos')
      .insert({
        reserva: input.reserva.trim(),
        responsable_nombre: input.responsable_nombre,
        numero_grafo: input.numero_grafo?.trim() || null,
        almacen: input.almacen,
        contratista: input.contratista.trim(),
        fecha_pedido: input.fecha_pedido,
        estado: 'PENDIENTE',
        creado_por: userId,
        actualizado_por: userId,
      })
      .select()
      .single();

    if (pedidoError) throw pedidoError;

    const itemsToInsert = input.items.map((item) => ({
      pedido_id: pedido.id,
      matricula: item.matricula,
      descripcion: item.descripcion,
      um: item.um,
      cantidad: item.cantidad,
      categoria: item.categoria ?? 'VARIOS',
    }));

    const { error: itemsError } = await supabase
      .from('pedido_items')
      .insert(itemsToInsert);

    if (itemsError) {
      // Si fallan los ítems, limpiamos la cabecera para no dejar un pedido vacío
      await supabase.from('pedidos').delete().eq('id', pedido.id);
      throw itemsError;
    }

    return {
      ...pedido,
      pedido_items: input.items,
    } as Pedido;
  },

  async asignarId(pedidoId: string, codigoId: string, userId: string): Promise<void> {
    const codigoLimpio = codigoId.trim();
    if (!codigoLimpio) throw new Error('Ingresá un ID válido');

    const { error } = await supabase
      .from('pedidos')
      .update({
        codigo_id: codigoLimpio,
        estado: 'DISPONIBLE',
        actualizado_por: userId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', pedidoId);

    if (error) {
      if (error.code === '23505') {
        throw new Error(`El ID "${codigoLimpio}" ya existe en otro pedido`);
      }
      throw error;
    }
  },

  async actualizarId(
    pedidoId: string,
    nuevoCodigoId: string,
    userId: string
  ): Promise<void> {
    const codigoLimpio = nuevoCodigoId.trim();
    if (!codigoLimpio) {
      throw new Error('El ID no puede estar vacío');
    }

    const { error } = await supabase
      .from('pedidos')
      .update({
        codigo_id: codigoLimpio,
        actualizado_por: userId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', pedidoId);

    if (error) {
      if (error.code === '23505') {
        throw new Error(`Ya existe otro pedido con el ID ${codigoLimpio}`);
      }
      throw error;
    }
  },

  async marcarRetirado(
    pedidoId: string,
    itemsRetirados: CantidadRetiradaInput[],
    userId: string,
    retiradoAtIso?: string
  ): Promise<void> {
    await persistirCantidadesRetiradas(pedidoId, itemsRetirados);

    const now = new Date().toISOString();
    const { error } = await supabase
      .from('pedidos')
      .update({
        estado: 'RETIRADO',
        retirado_at: retiradoAtIso ?? now,
        actualizado_por: userId,
        updated_at: now,
      })
      .eq('id', pedidoId);

    if (error) throw error;
  },

  async actualizarCantidadesRetiradas(
    pedidoId: string,
    itemsActualizados: CantidadRetiradaInput[],
    userId: string,
    retiradoAtIso?: string
  ): Promise<void> {
    await persistirCantidadesRetiradas(pedidoId, itemsActualizados);

    const updateData: {
      actualizado_por: string;
      updated_at: string;
      retirado_at?: string;
    } = {
      actualizado_por: userId,
      updated_at: new Date().toISOString(),
    };

    if (retiradoAtIso) {
      updateData.retirado_at = retiradoAtIso;
    }

    const { error } = await supabase
      .from('pedidos')
      .update(updateData)
      .eq('id', pedidoId);

    if (error) throw error;
  },

  async volverADisponible(pedidoId: string, userId: string): Promise<void> {
    const { error: itemsError } = await supabase
      .from('pedido_items')
      .update({ cantidad_retirada: null })
      .eq('pedido_id', pedidoId);

    if (itemsError) throw itemsError;

    const { error } = await supabase
      .from('pedidos')
      .update({
        estado: 'DISPONIBLE',
        retirado_at: null,
        actualizado_por: userId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', pedidoId);

    if (error) throw error;
  },

  async eliminar(pedidoId: string): Promise<void> {
    const { error } = await supabase.from('pedidos').delete().eq('id', pedidoId);
    if (error) throw error;
  },
};