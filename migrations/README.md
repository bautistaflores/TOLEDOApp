# Migraciones SQL — TOLEDO App

Esta carpeta contiene los scripts SQL incrementales para cambios en la base de datos de Supabase (tablas, columnas, constraints, índices, funciones, triggers y políticas RLS).

## Convención de nombres

Usar el formato:

```text
YYYYMMDD_descripcion_corta.sql
```

Ejemplos:
- `20261217_agregar_reserva_default_materiales.sql`
- `20261220_indice_pedidos_estado.sql`

> Si hay más de una migración en el mismo día, agregar un sufijo numérico (`YYYYMMDD_02_descripcion_corta.sql`) o asegurarse de que el orden alfabético respete el orden de ejecución.

## Flujo obligatorio (DEV -> PROD)

1. Escribir el script SQL en esta carpeta procurando que sea claro y, en lo posible, idempotente (`IF NOT EXISTS`, `CREATE OR REPLACE`, etc.).
2. Ejecutar primero el script en **Supabase DEV** y verificar que la app funcione correctamente en el entorno local.
3. Replicar manualmente el mismo script en **Supabase PROD** **antes de mergear el código a `main`**.
