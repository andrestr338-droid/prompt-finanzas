# FinanzasCOP

App de finanzas personales en pesos colombianos, instalable como PWA y pensada para el celular. Registra gastos e ingresos, gastos fijos, deudas, metas de ahorro, presupuestos y reportes mensuales. Todo vive en el dispositivo (localStorage, con un almacén Zustand): no hay servidor ni cuentas. La v2 es la reescritura en TypeScript de la v1.

## Stack

React 19, TypeScript (strict), Vite 8, Tailwind CSS 3, Zustand, React Router 7, Recharts (carga diferida), lucide-react, vite-plugin-pwa, Vitest, ESLint (typescript-eslint, type-checked) y Prettier.

## Scripts

```
pnpm dev         # servidor de desarrollo
pnpm build       # build de producción (dist/) + service worker
pnpm preview     # sirve dist/ localmente
pnpm typecheck   # tsc --noEmit
pnpm lint        # eslint . (cero warnings; sin excepciones por carpeta)
pnpm test        # vitest run
pnpm format      # prettier --write .
```

## Estructura

```
src/lib            lógica pura (dinero, fechas, migración, planes, selectores, reportes); sin React
src/store          estado (Zustand) y persistencia
src/routes         router, layout y rutas
src/components/ui  componentes de UI reutilizables (Boton, Hoja, Fila, Chip, Toast...)
src/features/*     una carpeta por pantalla (inicio, gastos, fijos, deudas, metas, reportes, ajustes, mas, ...)
src/styles         tokens.css (único lugar con colores en hex)
test/fixtures      datos de prueba, incluido el respaldo real de la v1 (gitignored)
```

`src/lib/iconos.ts` es el único módulo que importa `lucide-react`; el resto importa los iconos desde ahí.

## Migración v1 a v2

Al importar un respaldo, `src/lib/migracion.ts` convierte el JSON de la v1 al esquema de la v2 (ids, montos en pesos enteros, categorías, deudas, metas, fijos y tarjetas) y valida el resultado. Para probarla con datos reales:

1. En la v1.1 usa el botón "Exportar respaldo" y guarda el archivo como `test/fixtures/v1-real.json` (está en `.gitignore`: contiene datos personales y no se sube).
2. Ejecuta `pnpm test`; los tests de migración usan ese archivo cuando existe.
3. Para probarlo en la app: en la v2 ve a Ajustes, "Importar JSON", y elige el mismo archivo.

## v2.1

- **Categorías libres**: el usuario crea, edita y borra sus categorías (nombre, icono lucide, color, presupuesto opcional). Varios, Ahorro y Deuda son de sistema; al borrar una categoría, sus gastos y fijos pasan a Varios.
- **Tarros**: la gráfica de presupuestos muestra cada categoría como un tarro de agua (tema oscuro) o una columna plana con su color (tema claro), en Inicio y en Gastos.
- **Avisos**: cada categoría con presupuesto avisa al llegar a los porcentajes elegidos (50 a 100 %), una vez por mes y porcentaje.
- **Tema claro**: oscuro, claro o automático (según el sistema), en Ajustes.
- **Migración v3**: un almacén v2 guardado se copia íntegro en `fc_v2_respaldo_v3` y se migra al esquema v3 (categorías por id) al abrir la app; los respaldos v1 y v2 se pueden seguir importando.
- v2.1.1: el pago de tarjeta no cuenta en presupuestos; las compras pendientes se ven como franja clara en el tarro.
- v2.2.0: cada categoría muestra Efectivo y Tarjeta; pagar la tarjeta solo marca las compras (meses desde el corte); lo anterior al corte queda como estaba, con etiqueta Antiguo.

## Sistema de diseño

Ver `DESIGN.md`: tokens, tipografía, espaciado, componentes y lo que está prohibido en los componentes (colores hex, emojis como iconos, valores mágicos). Los colores salen solo de `src/styles/tokens.css` y se usan mediante las clases de Tailwind definidas en `tailwind.config.ts`.

## Despliegue

- Vercel, con `vercel.json` (rewrite de SPA a `index.html`).
- La rama `v2` genera un preview; se valida allí (instalación como PWA, importación de un respaldo real) y después se hace merge a `master`.
- La PWA usa `registerType: 'autoUpdate'`: el service worker precachea js, css, html e imágenes y se actualiza solo en la siguiente carga.
- El código de la pantalla de Reportes (Recharts) está en un chunk aparte que se carga solo al abrirla.
