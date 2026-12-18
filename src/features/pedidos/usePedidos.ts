import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../shared/lib/supabase';
import { pedidosService } from './pedidosService';
import { catalogosService } from '../catalogo/catalogosService';
import type { MaterialCatalogo, Pedido, Responsable } from '../../shared/types';
import { toast } from 'sonner';

export function usePedidos(enabled: boolean) {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [responsables, setResponsables] = useState<Responsable[]>([]);
  const [materiales, setMateriales] = useState<MaterialCatalogo[]>([]);
  const [loading, setLoading] = useState(true);
  const [prevEnabled, setPrevEnabled] = useState(enabled);

  if (enabled !== prevEnabled) {
    setPrevEnabled(enabled);
    if (enabled) {
      setLoading(true);
    }
  }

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

    async function cargarInicial() {
      await Promise.all([
        pedidosService
          .getAll()
          .then((data) => {
            if (activo) setPedidos(data);
          })
          .catch((err) => {
            console.error(err);
            toast.error('Error al cargar los pedidos');
          }),
        Promise.all([
          catalogosService.getResponsables(),
          catalogosService.getMateriales(),
        ])
          .then(([resp, mat]) => {
            if (activo) {
              setResponsables(resp);
              setMateriales(mat);
            }
          })
          .catch((err) => {
            console.error(err);
            toast.error('Error al cargar catálogos');
          }),
      ]);

      if (activo) setLoading(false);
    }

    void cargarInicial();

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
  }, [enabled, recargarPedidos]);

  return {
    pedidos,
    responsables,
    materiales,
    loading: enabled && loading,
    recargarPedidos,
    recargarCatalogos,
  };
}