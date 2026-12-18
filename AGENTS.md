# AGENTS.md — Guía del proyecto TOLEDO App

Guía permanente para agentes y asistentes de desarrollo que trabajen en **TOLEDO App** (`toledoapp`).

---

## 1. Resumen y Stack

Aplicación web SPA para la gestión de pedidos de transferencia de materiales para contratistas (creación de pedidos, seguimiento de estados, administración de catálogos de materiales/responsables, importación masiva desde Excel y exportación a `.xlsx`, imagen o impresión).

- **Gestor de paquetes:** `pnpm` (`pnpm-lock.yaml` es el lockfile activo; evitar mezclar con `npm` aunque exista un `package-lock.json` heredado).
- **Frontend:**
  - React `^19.3.1` (`react`, `react-dom`)
  - Vite `^8.4.0` (`@vitejs/plugin-react` `^6.3.0`)
  - TypeScript `~6.0.3`
  - Tailwind CSS v4 (`tailwindcss` `^4.3.5`, `@tailwindcss/vite` `^4.3.5`)
- **Backend as a Service:**
  - Supabase (`@supabase/supabase-js` `^2.120.0`) — PostgreSQL, Auth, Row Level Security (RLS) y Realtime.
- **Utilidades y UI:**
  - ExcelJS (`exceljs` `^4.4.0`) + FileSaver (`file-saver` `^2.0.5`)
  - Lucide React (`lucide-react` `^1.89.0`)
  - Sonner (`sonner` `^2.0.8`)
- **Linting:** ESLint `^10.15.0` con `typescript-eslint` `^8.73.0`, `eslint-plugin-react-hooks` y `eslint-plugin-react-refresh`.

### Scripts (`package.json`)
- `pnpm dev` — levanta el servidor de desarrollo (`vite`).
- `pnpm build` — valida tipos y compila producción (`tsc -b && vite build`).
- `pnpm lint` — ejecuta ESLint sobre el proyecto (`eslint .`).
- `pnpm preview` — previsualiza el build de producción (`vite preview`).

### Estructura principal
- `src/components/` — vistas y modales (`Login`, `NuevoPedidoForm`, `PedidoCard`, `CatalogoView`, `ImportarMaterialesBar`, `UserSettingsModal`, `ConfirmModal`, `ToledoLogo`).
- `src/hooks/` — `useAuth`, `usePedidos` (carga + suscripción Realtime), `useTheme`.
- `src/services/` — acceso a datos en Supabase (`pedidosService`, `catalogosService`).
- `src/lib/` — cliente de Supabase (`supabase.ts`), generación/importación/nombrado de Excel (`excelGenerator.ts`, `excelImporter.ts`, `excelNaming.ts`), generación de imagen (`imageGenerator.ts`) y normalización de texto (`textUtils.ts`).
- `src/types/index.ts` — tipos e interfaces del dominio.
- `public/` — estáticos (`favicon.svg`, `icons.svg`, `logo.jpg`).
- `supabase/schema.sql` — esquema base inicial de la base de datos.
- `migrations/` — scripts SQL incrementales para DEV y PROD.

---

## 2. Arquitectura y Entornos (CRÍTICO)

- **Secretos y variables de entorno:** NUNCA leer, imprimir, modificar ni commitear `.env.development.local`, `.env.production.local` ni ningún archivo `.env*`.
- **Flujo de base de datos (DEV -> PROD):** El entorno local apunta a **Supabase DEV**. Todo cambio de esquema, políticas RLS, triggers o datos estructurales debe entregarse como archivo SQL en `migrations/` para ejecutarse primero en **DEV** y luego replicarse manualmente en **PROD** antes de mergear el código a `main`.
- **Sin backend propio:** No crear un servidor/backend Node separado; la aplicación opera directamente desde el frontend contra Supabase (Auth, PostgREST, RLS y Realtime).

---

## 3. Reglas de Negocio que NO se deben romper

- **Ciclo de estados de pedidos:** `PENDIENTE` -> `DISPONIBLE` -> `RETIRADO` (con posibilidad de volver de `RETIRADO` a `DISPONIBLE` limpiando `retirado_at`, y asignación de `codigo_id` único al pasar de `PENDIENTE` a `DISPONIBLE`).
- **Exclusividad de medidores y módems:** Los ítems de categoría `MEDIDOR` y las matrículas exclusivas definidas en `src/lib/excelNaming.ts` (`ETIQUETAS_POR_MATRICULA`, `esMaterialExclusivo`, `tieneMezclaInvalida`) **no se pueden mezclar** con otros materiales ni entre distintos modelos en un mismo pedido.
- **Reserva por defecto en medidores/módems:**
  - Los medidores/módems pueden tener `reserva_default` propia en la tabla `materiales`.
  - En `src/components/CatalogoView.tsx`, el campo de reserva por defecto de material solo se muestra para la categoría `MEDIDOR`.
  - En `src/components/NuevoPedidoForm.tsx`, si se cambia de un medidor con reserva propia a otro material sin reserva propia, se debe restaurar la `reserva_default` del responsable seleccionado.
- **Campo `numero_grafo`:** Se habilita exclusivamente para la responsable **Valeria Vazquez** (`esValeriaVazquez` en `src/lib/excelGenerator.ts`, reflejado en formulario, Excel e imagen).
- **Logo en `public/`:** El archivo de logo es `public/logo.jpg` (formato `.jpg`). Respetar su nombre y extensión exacta (`/logo.jpg`).

---

## 4. UI, Estilos e Idioma

- **Idioma:** Toda la interfaz, mensajes de error, validaciones, botones, placeholders y toasts (`sonner`) deben escribirse en **español rioplatense** usando voseo (ej.: *"elegí"*, *"escribí"*, *"guardá"*, *"ingresá"*, *"verificá"*).
- **Paridad Claro / Oscuro:** Mantener consistencia visual en ambos temas (`useTheme` + overrides globales en `src/index.css`). Al agregar o editar estilos con Tailwind CSS v4, verificar su comportamiento en `html.dark` y respetar las reglas de divisores (`.dark .divide-slate-200 > *`, `.dark .divide-slate-100 > *`).

---

## 5. Reglas de Trabajo del Agente

- **Alcance estricto:** Realizar cambios acotados exclusivamente a los archivos y objetivos pedidos en cada prompt. No refactorizar código fuera de alcance ni introducir dependencias innecesarias.
- **Verificación de compilación:** Al finalizar cambios de código en tareas futuras, verificar que TypeScript y el build de Vite compilen sin errores ejecutando `pnpm build` (y `pnpm lint` cuando aplique).
- **Control de versiones y deploy:** NUNCA ejecutar `git commit`, `git push` ni comandos de deploy en Vercel; la revisión final, commits y despliegues quedan siempre a cargo del desarrollador.
