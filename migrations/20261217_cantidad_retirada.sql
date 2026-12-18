-- Migración: Registrar cantidades reales retiradas en pedido_items
-- Fecha: 2026-12-17
-- Flujo: Ejecutar primero en Supabase DEV, verificar en local y luego replicar en Supabase PROD antes de mergear a main.

-- 1. Agregar columna cantidad_retirada en pedido_items (idempotente)
ALTER TABLE public.pedido_items
  ADD COLUMN IF NOT EXISTS cantidad_retirada NUMERIC;

-- 2. Agregar constraint CHECK (cantidad_retirada >= 0) de forma idempotente
--    (permite NULL en pedidos PENDIENTE/DISPONIBLE y 0 cuando no hubo entrega)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'pedido_items_cantidad_retirada_check'
      AND conrelid = 'public.pedido_items'::regclass
  ) THEN
    ALTER TABLE public.pedido_items
      ADD CONSTRAINT pedido_items_cantidad_retirada_check
      CHECK (cantidad_retirada >= 0);
  END IF;
END $$;

-- 3. Backfill idempotente para pedidos que ya están en estado RETIRADO
UPDATE public.pedido_items AS pi
SET cantidad_retirada = pi.cantidad
FROM public.pedidos AS p
WHERE pi.pedido_id = p.id
  AND p.estado = 'RETIRADO'
  AND pi.cantidad_retirada IS NULL;
