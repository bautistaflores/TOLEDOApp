import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { pedidosService } from '../services/pedidosService';
import { catalogosService } from '../services/catalogosService';
import type { MaterialCatalogo, Pedido, Responsable } from '../types';
import { toast } from 'sonner';

export function usePedidos(enabled: boolean) {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [responsables, setResponsables] = useState<Responsable[]>([]);
  const [materiales, setMateriales] = useState<MaterialCatalogo[]>([]);
  const [loading, setLoading] = useState(true);

  const timeoutRef = useRef<number | null>(null);

  const recargarPedidos = useCallback(async () => {
    try {
      const data = await pedidosService.getAll();
      setPedidos(data);
    } catch (err) {
      console.error(err);
      toast.error('Error al cargar los pedidos');
    }
  }, []);

  const recargarCatalogos = useCallback(async () => {
    try {
      const [resp, mat] = await Promise.all([
        catalogosService.getResponsables(),
        catalogosService.getMateriales(),
      ]);
      setResponsables(resp);
      setMateriales(mat);
    } catch (err) {
      console.error(err);
      toast.error('Error al cargar catálogos');
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;

    let activo = true;
    setLoading(true);

    Promise.all([recargarPedidos(), recargarCatalogos()]).finally(() => {
      if (activo) setLoading(false);
    });

    const channel = supabase
      .channel('pedidos-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'pedidos' },
        () => {
          if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
          timeoutRef.current = window.setTimeout(() => {
            recargarPedidos();
          }, 300);
        }
      )
      .subscribe();

    return () => {
      activo = false;
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
      supabase.removeChannel(channel);
    };
  }, [enabled, recargarPedidos, recargarCatalogos]);

  return {
    pedidos,
    responsables,
    materiales,
    loading,
    recargarPedidos,
    recargarCatalogos,
  };
}