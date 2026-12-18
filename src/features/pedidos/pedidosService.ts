import { supabase } from '../../shared/lib/supabase';
import type { NuevoPedidoInput, Pedido } from '../../shared/types';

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
      .order('created_at', { ascending: false });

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

  async marcarRetirado(pedidoId: string, userId: string): Promise<void> {
    const now = new Date().toISOString();
    const { error } = await supabase
      .from('pedidos')
      .update({
        estado: 'RETIRADO',
        retirado_at: now,
        actualizado_por: userId,
        updated_at: now,
      })
      .eq('id', pedidoId);

    if (error) throw error;
  },

  async volverADisponible(pedidoId: string, userId: string): Promise<void> {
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