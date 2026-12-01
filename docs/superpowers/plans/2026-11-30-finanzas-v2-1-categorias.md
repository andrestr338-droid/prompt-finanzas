# FinanzasCOP v2.1 — Categorías libres, tarros y avisos — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sobre la rama `v2`, convertir las cuatro categorías fijas en categorías libres con presupuesto y porcentajes de aviso por categoría, migrar el almacén a la versión 3, rediseñar Inicio y Gastos con la gráfica de presupuestos (tarros de agua en oscuro, columnas planas en claro), añadir la pantalla Categorías, los avisos configurables y el tema claro.

**Architecture:** Igual que la v2: lógica pura y probada en `src/lib/` (tipos, categorías, migración v2→v3, acciones, selectores, avisos), un store zustand en `src/store/` que la aplica y persiste `fc_v2` (versión 3), UI en `src/features/<pantalla>/` sobre `src/components/ui/` y rutas react-router 7. Se construye de abajo hacia arriba: tipos → migración → acciones → selectores → store → import/export → tokens y tema → componentes base → gráfica → pantallas → limpieza → revisión final → publicación.

**Tech Stack:** Vite 8, React 19, TypeScript ~6.0 estricto, Tailwind 3, react-router 7, zustand 5, lucide-react, Recharts 3 (solo Reportes), vite-plugin-pwa, Vitest 5, ESLint 10 + typescript-eslint, Prettier. pnpm 11, Node 24.

**Spec:** `docs/superpowers/specs/2026-11-30-finanzas-v2-1-categorias-design.md` (y, para lo que no cambia, `docs/superpowers/specs/2026-11-27-finanzas-v2-design.md` y `DESIGN.md`). Referencia visual: `referencias/mockup-v2-1-categorias-tarros-2026-11-30.html`.

## Global Constraints

- Rama de trabajo **`v2-1`** (ya creada desde `v2`, HEAD `bdad4fb`). Cada tarea termina con `pnpm typecheck && pnpm lint && pnpm test && pnpm build` en verde; exit codes reales (`cmd > log 2>&1; echo "EXIT=$?"`).
- `git add` por ruta explícita, nunca `git add -A`. `test/fixtures/v1-real.json` jamás entra a git.
- Dinero `number` entero en pesos; fechas `'YYYY-MM-DD'` locales, meses `'YYYY-MM'`; **prohibido `toISOString()`** para fechas de calendario. Ids `crypto.randomUUID()`.
- Ids de categorías de sistema: `'varios'`, `'ahorro'`, `'deuda'` (constantes `CATEGORIA_VARIOS`, `CATEGORIA_AHORRO`, `CATEGORIA_DEUDA`). La categoría migrada `'casa'` es de usuario (borrable). Ahorro y Deuda van siempre al final del `orden`.
- `PORCENTAJES_AVISO = [50, 70, 80, 90, 100]`; `avisosPorDefecto` inicial `[80, 100]`. Rojo visual fijo a `pct >= 80`.
- Claves de localStorage: `fc_v2` (ahora versión 3), nueva `fc_v2_respaldo_v3`; las claves v1 `fc_*` **nunca se escriben ni se borran**.
- DESIGN.md manda: colores solo por tokens (`var(--…)` / clases Tailwind mapeadas), sin `#hex` ni `rgb()` en componentes, radios ≥ 12 px, `backdrop-filter` solo en `CabeceraMes.tsx` y `BarraInferior.tsx` (tras la Tarea 8), **cero emojis**, iconos lucide solo vía `src/lib/iconos.ts`, fuentes del sistema, textos en español de Colombia en segunda persona, sin signos de exclamación.
- Olas: solo CSS `transform`, sin JS por frame, apagadas con `prefers-reduced-motion: reduce`.
- Carga inicial objetivo ≤ 125 kB gzip (entry + modulepreload); Recharts sigue lazy.
- PC con poca RAM: un solo proceso de dev/test a la vez (`vitest run`, nunca `--watch`).
- Modelo por tarea (política de Andrés): **Opus** para 2, 3, 5, 9, 12; **Sonnet** para el resto. Revisión de cada tarea con Opus en 2, 3, 5, 9, 12 y Sonnet en el resto; revisión final de rama con Opus.
- Commits en español con prefijo convencional y las líneas de atribución de la sesión.

## Review Focus

1. **Borrar una categoría con fijos vigentes y movimientos de meses pasados.** Todo movimiento y fijo con ese `categoriaId` pasa a `'varios'`, la gráfica y los reportes de meses viejos siguen cuadrando, nada queda huérfano. → Tarea 3 (`eliminarCategoria` prueba con 3 movimientos en 2 meses y 1 fijo).
2. **Importar un respaldo v3 cuyo `categoriaId` no existe** (hecho a mano o de otra instalación). No falla: reasigna a Varios y avisa con el conteo. → Tarea 6.
3. **Un gasto que cruza 80 y 100 de un solo golpe**, y luego se edita hacia abajo y vuelve a subir. Un solo aviso ("al 100 %"), ambos marcados, y nada se repite ese mes. → Tarea 4 (`porcentajesCruzados`) y Tarea 5 (store).
4. **`fc_v2` con `version: 2` y `localStorage` lleno al migrar.** La app arranca con el v3 en memoria, sin copia, y avisa; no se queda vacía ni rompe. → Tarea 2 (`leerV2` con storage que lanza `QuotaExceededError` en `setItem`).
5. **Seis o más categorías con presupuesto en Inicio** y nombre de 24 caracteres. La gráfica hace scroll horizontal con columnas de 68 px; el nombre no rompe filas ni chips (se trunca con elipsis). → Tarea 9 (`datosGrafica` no agrupa presupuestadas; prueba con 7) y Tarea 12 (CSS `truncate` en Fila y Chip).

---

### Task 1: Tipos v3, `categorias.ts`, iconos de categoría y formato corto

**Modelo:** Sonnet.

**Files:**
- Modify: `src/lib/tipos.ts` (quitar `CategoriaGasto`, `CategoriaElegible`, `CategoriaPresupuesto`, `Presupuesto`; añadir `ColorCategoria`, `PorcentajeAviso`, `PORCENTAJES_AVISO`, `Categoria`; `Movimiento.categoria` → `categoriaId: string | null`; `Fijo.categoria` → `categoriaId: string`; `Almacen` con `categorias`, `avisosDisparados`, sin `presupuestos`; `Config` con `avisosPorDefecto`, `sonidoAvisos`, `tema`; `VERSION_ALMACEN = 3`; `almacenVacio()` con `categoriasIniciales()`)
- Modify: `src/lib/categorias.ts` (reescribir), `src/lib/iconos.ts` (`ICONOS_CATEGORIA`, quitar `ICONO_CATEGORIA`), `src/lib/dinero.ts` (`formatCorto`)
- Test: `src/lib/categorias.test.ts` (reescribir), `src/lib/dinero.test.ts`

**Interfaces:**
- Produces (`tipos.ts`): `Categoria`, `ColorCategoria`, `PorcentajeAviso`, `PORCENTAJES_AVISO`, `Almacen { version: 3; movimientos; fijos; deudas; metas; tarjetas; categorias: Categoria[]; avisosDisparados: Record<Mes, Record<string, PorcentajeAviso[]>>; config }`, `Config { …; avisosPorDefecto: PorcentajeAviso[]; sonidoAvisos: boolean; tema: 'oscuro' | 'claro' | 'auto' }`.
- Produces (`categorias.ts`): `CATEGORIA_VARIOS`, `CATEGORIA_AHORRO`, `CATEGORIA_DEUDA`, `COLORES_CATEGORIA: readonly ColorCategoria[]`, `categoriasIniciales(avisos?: PorcentajeAviso[]): Categoria[]`, `categoriaPorId(cs, id): Categoria | undefined`, `nombreCategoria(cs, id: string | null): string` ('Varios' si no existe; '' para null), `categoriasElegibles(cs): Categoria[]` (ordenadas por `orden`), `categoriasConPresupuesto(cs): Categoria[]`, `esColorCategoria(x): x is ColorCategoria`, `esPorcentajeAviso(x): x is PorcentajeAviso`, `normalizarAvisos(xs: unknown): PorcentajeAviso[]` (filtra, ordena asc, dedup), `validarCategoria(datos: DatosCategoria, cs, idActual?: string): string | null` (mensaje de error o null), `DatosCategoria { nombre; icono; color; presupuesto: number | null; avisos: PorcentajeAviso[] }`, `mapearCategoriaV1` se mantiene (lo usa la migración v1).
- Produces (`iconos.ts`): `ICONOS_CATEGORIA: Record<string, LucideIcon>` con las 20 claves de la spec §5.1 en ese orden, `iconoCategoria(clave: string): LucideIcon` (cae a `Receipt`), `ICONO_CATEGORIAS_PESTANA = Tags`.
- Produces (`dinero.ts`): `formatCorto(monto: number): string` — `< 1000` → `formatCOP` sin `$ `; `< 1_000_000` → `'812k'`; `≥ 1_000_000` → `'1,16M'` (una decimal, coma, sin `,0`). Si `formatCOPCorto` ya cumple exactamente esto, se renombra; si no, se ajusta y se actualizan sus usos.

- [ ] **Step 1: Pruebas** en `categorias.test.ts`: `categoriasIniciales()` devuelve 4 con ids `['varios','casa','ahorro','deuda']`, `orden` 0..3, `avisos [80,100]`, `sistema` null solo en casa; `validarCategoria` rechaza nombre `''`, de 25 caracteres, repetido `'  comida '` vs `'Comida'` (otra id), icono `'x'`, color `'rojo'`, presupuesto `0` y `12.5`, avisos `[80, 80]` → ok tras `normalizarAvisos`; acepta el mismo nombre para `idActual`; `nombreCategoria(cs,'zzz')` → `'Varios'`. En `dinero.test.ts`: `formatCorto(812000)==='812k'`, `(1160000)==='1,16M'`, `(1000000)==='1M'`, `(950)==='950'`, `(0)==='0'`.
- [ ] **Step 2: Correr** `pnpm test src/lib/categorias.test.ts src/lib/dinero.test.ts` → FAIL.
- [ ] **Step 3: Implementar** tipos, `categorias.ts`, `iconos.ts`, `dinero.ts`. El typecheck del resto del proyecto **va a fallar** hasta la Tarea 6; en esta tarea solo se exige que pasen las pruebas de estos dos archivos y `pnpm lint` sobre ellos (`npx eslint src/lib/categorias.ts src/lib/tipos.ts src/lib/iconos.ts src/lib/dinero.ts`).
- [ ] **Step 4: Correr** las dos pruebas → PASS.
- [ ] **Step 5: Commit** — `feat(tipos): categorías libres, almacén v3, iconos de categoría y formato corto`.

---

### Task 2: Migración v2 → v3, cadena v1 → v2 → v3 y persistencia

**Modelo:** Opus.

**Files:**
- Modify: `src/lib/migracion.ts` (tipo `AlmacenV2` congelado; `migrarDesdeV1` devuelve `AlmacenV2`; nueva `migrarV2aV3`; `migrarCompleto`), `src/store/persistencia.ts` (`leerV2` con rama `version === 2`, `tieneDatos`, `COLECCIONES`, `CLAVE_RESPALDO_V3`), `src/lib/exportar.ts` solo lo mínimo para que compile (`MIEMBROS_ARRAY` con `categorias`; el resto en Tarea 6)
- Test: `src/lib/migracion.test.ts`, `src/store/persistencia.test.ts` (crear si no existe)

**Interfaces:**
- Consumes: Tarea 1.
- Produces: `AlmacenV2` (export type), `migrarDesdeV1(datos, ahora, avisos): AlmacenV2`, `migrarV2aV3(a: AlmacenV2, avisos: string[]): Almacen`, `migrarCompleto(datos: DatosV1, ahora, avisos): Almacen` (= `migrarV2aV3(migrarDesdeV1(...))`), `CLAVE_RESPALDO_V3 = 'fc_v2_respaldo_v3'`, `esAlmacenV2(x: unknown): x is AlmacenV2` (forma mínima: `version === 2` y arrays), `cargarInicial` sin cambio de firma.

- [ ] **Step 1: Pruebas** en `migracion.test.ts`: `migrarV2aV3` sobre un `AlmacenV2` sintético con presupuestos `varios 700000`, `casa 2000000` y movimientos de cada categoría: 4 categorías con esos presupuestos, `deuda` null, `ahorro` null; cada movimiento con `categoriaId === categoria` anterior y sin propiedad `categoria`; fijo igual; `avisosDisparados {}`; `config.avisosPorDefecto [80,100]`, `sonidoAvisos true`, `tema 'oscuro'`; `version 3`; sin `presupuestos`; un movimiento con `categoria: 'comida'` → `'varios'` + un aviso. Prueba real (`describe.skipIf`) con `v1-real.json` vía `migrarCompleto`: `version 3`, 4 categorías, Varios `presupuesto 700000`, 752 movimientos todos con `categoriaId` existente, 0 avisos. Ajustar las pruebas existentes de v1 que lean `.presupuestos` o `.categoria`.
- [ ] **Step 2: Pruebas** en `persistencia.test.ts` con un `Storage` en memoria: (a) `fc_v2` con `version 2` → `cargarInicial` devuelve `origen 'v2'`, el almacén en `version 3`, `fc_v2_respaldo_v3` igual al JSON original, `fc_v2` reescrito ya en v3 (parsear y comprobar `version === 3`); (b) segunda carga no vuelve a escribir la copia (guardar un `fc_v2_respaldo_v3` distinto antes y comprobar que no cambia); (c) `setItem` que lanza `QuotaExceededError` → sigue `version 3` en memoria y `avisos` contiene `MENSAJE_SIN_COPIA`; (d) `version 4` → sigue el camino corrupto actual; (e) `tieneDatos` verdadero con solo `categorias` donde una tiene `presupuesto`, falso con `categoriasIniciales()` y todo vacío.
- [ ] **Step 3: Correr** → FAIL.
- [ ] **Step 4: Implementar.** `AlmacenV2` es copia literal de los tipos de la v2 (no reutiliza los nuevos). En `leerV2`, la rama `version === 2`: copia (`escribirSeguro(CLAVE_RESPALDO_V3)` solo si `getItem` es null) → `migrarV2aV3` → `escribirSeguro(CLAVE_V2, v3)`; cualquier fallo de escritura agrega `MENSAJE_SIN_COPIA` a `avisos` y continúa.
- [ ] **Step 5: Correr** `pnpm test src/lib/migracion.test.ts src/store/persistencia.test.ts` → PASS.
- [ ] **Step 6: Commit** — `feat(migracion): almacén v3, migración v2→v3 y cadena v1→v2→v3 con copia de seguridad`.

---

### Task 3: Acciones puras: categorías y `categoriaId`

**Modelo:** Opus.

**Files:**
- Modify: `src/lib/acciones.ts` (`normalizarMovimiento`, `agregarFijo`, `editarFijo`, `tildarFijo`, cuotas de deuda, `sincronizarFijosConDeudas`, `aportarAMeta`, `pagarTarjeta` → `categoriaId`; quitar `fijarPresupuesto`; añadir `agregarCategoria`, `editarCategoria`, `eliminarCategoria`, `reordenarCategorias`, `fijarAvisosPorDefecto`)
- Test: `src/lib/acciones.test.ts`

**Interfaces:**
- Consumes: Tareas 1 y 2.
- Produces: `agregarCategoria(a, datos: DatosCategoria): Almacen` (id UUID, `sistema null`, `orden` justo antes de ahorro/deuda, reordena), `editarCategoria(a, id, datos): Almacen` (sistema e id intactos; `presupuesto !== null` en ahorro → `ErrorAccion('El ahorro no lleva presupuesto')`; al pasar a `null` borra `avisosDisparados[*][id]`), `eliminarCategoria(a, id): { almacen: Almacen; movidos: { movimientos: number; fijos: number } }` (rechaza sistema y `'varios'` con `ErrorAccion`), `contarUsoCategoria(a, id): { movimientos: number; fijos: number }` (para la confirmación), `reordenarCategorias(a, ids: string[]): Almacen`, `fijarAvisosPorDefecto(a, avisos: PorcentajeAviso[]): Almacen`, `DatosMovimiento.categoriaId: string | null`, `DatosFijo.categoriaId: string`.

- [ ] **Step 1: Pruebas**: `agregarCategoria` con nombre `'Comida'`, icono `'utensils'`, color `'durazno'`, presupuesto `700000`, avisos `[80,100]` → aparece con `orden 2` y ahorro/deuda pasan a 3 y 4; nombre repetido → `ErrorAccion`; `editarCategoria('ahorro', {presupuesto: 100})` → error; `editarCategoria('comida', {presupuesto: null})` limpia `avisosDisparados['2026-11']['comida']`; `eliminarCategoria` sobre una con 3 movimientos en `2026-10` y `2026-11` y 1 fijo → `movidos {3,1}`, todos con `categoriaId 'varios'`, la categoría ya no está, sus avisosDisparados tampoco; `eliminarCategoria('deuda')` y `('varios')` → error; `normalizarMovimiento` con `categoriaId 'zzz'` → `ErrorAccion('Elige una categoría válida')`; `pagarTarjeta` y cuota de deuda producen `categoriaId 'deuda'`; `aportarAMeta` → `'ahorro'`. Las pruebas existentes se adaptan de `categoria` a `categoriaId` y las de `fijarPresupuesto` se borran.
- [ ] **Step 2: Correr** `pnpm test src/lib/acciones.test.ts` → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr** → PASS.
- [ ] **Step 5: Commit** — `feat(acciones): crear, editar y eliminar categorías; movimientos y fijos por categoriaId`.

---

### Task 4: Selectores de categoría y lógica de avisos

**Modelo:** Sonnet.

**Files:**
- Modify: `src/lib/selectores.ts`, `src/lib/presupuestos.ts` (reescribir), `src/lib/reporte.ts` (por `categorias`)
- Test: `src/lib/selectores.test.ts`, `src/lib/presupuestos.test.ts`, `src/lib/reporte.test.ts`

**Interfaces:**
- Consumes: Tarea 1.
- Produces (`selectores.ts`): `gastadoPorCategoria(movs, mes, categorias): Record<string, number>` (una clave por categoría, 0 por defecto; ids desconocidos se ignoran), `estadoCategoria(cat: Categoria, gastado: number): { pct; alerta; excedido; sobre }`, `resumenSobrePresupuesto(categorias, gastado): { total: number; excedidas: Categoria[] }`, `ColumnaGrafica { categoria: Categoria | null; etiqueta: string; icono: string; gastado; presupuesto: number | null; pct; alturaTarro: number; alturaAgua: number; alerta; excedido; tocable: boolean }` y `datosGrafica(categorias, gastado, opciones: { incluirSinPresupuesto: boolean; maxColumnas?: number /* 8 */ }): ColumnaGrafica[]` según spec §5.3 (escala, mínimos 0.4 / 0.25, orden, "Otras" solo para no presupuestadas).
- Produces (`presupuestos.ts`): `porcentajesCruzados(antes, despues, presupuesto, avisos, yaDisparados): PorcentajeAviso[]`, `mensajeAviso(cat: Categoria, p: PorcentajeAviso, gastado: number, mes: Mes): { titulo: string; cuerpo: string }` con los textos exactos de §5.3, `podarAvisosDisparados(x, mesActual): Record<…>` (borra meses `< sumarMeses(mesActual, -3)`).
- Produces (`reporte.ts`): `Reporte.gastosPorCategoria: Record<string, number>`; `presupuestoVsReal(categorias, gastado)` sobre `categoriasConPresupuesto`; `servicioDeuda` por `CATEGORIA_DEUDA`; `textoReporte` usa `nombreCategoria`.

- [ ] **Step 1: Pruebas**: `estadoCategoria` con presupuesto 700000 y gastado 812000 → `{pct 116, alerta true, excedido true, sobre 112000}`; 560000 → `{80, true, false, 0}`; sin presupuesto → ceros/falsos. `resumenSobrePresupuesto` con dos excedidas suma. `datosGrafica` con presupuestos 700k/2M/200k/300k y gastos 812k/1,16M/184k/105k → alturas de tarro `[0.4→0.35 se eleva a 0.4, 1, 0.4, 0.4]` (200k/2M = 0.1 → 0.4) y aguas `[1, 0.58, 0.92, 0.35]`; con `incluirSinPresupuesto` y 6 no presupuestadas de gastos distintos → 8 columnas y la última `etiqueta 'Otras'`, `tocable false`, `gastado` = suma de las agrupadas; con 7 presupuestadas → 7 columnas, ninguna agrupada. `porcentajesCruzados(500000, 720000, 700000, [80,100], [])` → `[80,100]`; con `yaDisparados [80]` → `[100]`; `(720000, 600000, …)` → `[]`. `mensajeAviso` → `titulo 'Comida al 80 %'`, `cuerpo 'Llevas $ 562.000 de $ 700.000 en noviembre'`. `podarAvisosDisparados` borra `'2026-07'` con mesActual `'2026-11'` y conserva `'2026-08'`.
- [ ] **Step 2: Correr** → FAIL. **Step 3: Implementar.** **Step 4: Correr** → PASS.
- [ ] **Step 5: Commit** — `feat(lib): selectores por categoría, datos de la gráfica y cruce de porcentajes de aviso`.

---

### Task 5: Store: categorías, avisos flotantes y notificaciones

**Modelo:** Opus.

**Files:**
- Modify: `src/store/almacen.ts` (acciones nuevas; `avisarUmbral` → `evaluarAvisos` tras `agregarMovimiento`, `editarMovimiento`, `tildarFijo`, `pagarTarjeta`; quitar `fijarPresupuesto`; `probarAviso()`; `CAMPOS_DATOS` con `categorias` y `avisosDisparados`), `src/lib/notificaciones.ts` (`notificarPresupuesto(titulo, cuerpo, opciones: { tag: string; silent: boolean })`)
- Create: `src/store/avisos.ts` (como `toasts.ts`: `useAvisos { actual: Aviso | null; mostrar(aviso); cerrar() }`, `Aviso { id; titulo; cuerpo; categoriaId; icono }`, `DURACION_AVISO_MS = 4000`, `configurarTemporizador`)
- Test: `src/store/almacen.test.ts`, `src/store/avisos.test.ts`

**Interfaces:**
- Consumes: Tareas 3 y 4.
- Produces (store): `agregarCategoria(datos): boolean`, `editarCategoria(id, datos): boolean`, `eliminarCategoria(id): { movimientos; fijos } | undefined`, `contarUsoCategoria(id)`, `fijarAvisosPorDefecto(avisos)`, `probarAviso(): void` (primera categoría con presupuesto al 80 %, o Varios con `700000`/`560000` de ejemplo; no marca `avisosDisparados`), `registrarOnAviso(fn: (titulo, cuerpo, opciones) => void)` reemplaza `registrarOnUmbral`. `evaluarAvisos(antes: Almacen, despues: Almacen, mes: Mes, categoriaId: string | null)` interno: calcula gastado antes/después de **esa** categoría y mes, llama `porcentajesCruzados`, marca todos, muestra `useAvisos.mostrar` con el mayor y llama `onAviso` si `config.notificacionesPresupuesto` (la función de notificaciones decide por permiso). Al editar, se evalúa sobre la categoría y mes **de destino**. `avisosDisparados` se poda con `podarAvisosDisparados` en cada evaluación.

- [ ] **Step 1: Pruebas** (`almacen.test.ts`, con `iniciarAlmacen(storageEnMemoria)` como las existentes): agregar gasto de 720000 en Comida (presupuesto 700000, avisos [80,100]) → `useAvisos.actual.titulo === 'Comida al 100 %'` y `avisosDisparados['2026-11']['comida']` deep-equal `[80,100]`; editarlo a 300000 y de nuevo a 720000 → `useAvisos.actual` no cambia de id (no repite); `tildarFijo` que cruza el 80 → aviso; `pagarTarjeta` con Deuda presupuestada → aviso; con `config.notificacionesPresupuesto false` el aviso flotante sale igual y `onAviso` no se llama; `probarAviso` muestra y no marca; `eliminarCategoria` devuelve el conteo y la categoría desaparece del estado; persistencia: tras `agregarCategoria`, `fc_v2` contiene la nueva. `avisos.test.ts`: `mostrar` reemplaza al actual y cierra a los 4000 ms con el temporizador inyectado.
- [ ] **Step 2: Correr** → FAIL. **Step 3: Implementar.** **Step 4: Correr** `pnpm test src/store` → PASS.
- [ ] **Step 5: Commit** — `feat(store): categorías, avisos flotantes por porcentaje y notificación del sistema`.

---

### Task 6: Exportar / importar v3 y compilación completa de `src/lib` + `src/store`

**Modelo:** Sonnet.

**Files:**
- Modify: `src/lib/exportar.ts` (`validarAlmacenV3`, `interpretarImportacion` con v1 / v2 / v3, CSV con nombre de categoría, `MIEMBROS_ARRAY`), y cualquier resto de `src/lib` / `src/store` que aún no compile
- Test: `src/lib/exportar.test.ts`

**Interfaces:**
- Consumes: Tareas 1–5.
- Produces: `interpretarImportacion(texto, ahora): { ok: true; almacen: Almacen; origen: 'v1' | 'v2' | 'v3'; avisos: string[] } | { ok: false; error: string }`; `exportarCSV(almacen)` columna `categoria` = `nombreCategoria`.

- [ ] **Step 1: Pruebas**: importar `{"version":2, …}` válido → `ok`, `origen 'v2'`, `almacen.version 3`; `{"version":4}` → error "versión más nueva" (reemplaza la prueba de `version 3`); v3 con un movimiento `categoriaId 'zzz'` → `ok`, el movimiento en `'varios'`, `avisos` contiene `'1 movimiento sin categoría pasó a Varios'` (plural `'N movimientos … pasaron'`); CSV de un movimiento en Comida escribe `Comida` en la columna.
- [ ] **Step 2: Correr** → FAIL. **Step 3: Implementar.**
- [ ] **Step 4: Verificar** `pnpm test` (todo `src/lib` y `src/store` en verde) y `npx tsc --noEmit -p tsconfig.json 2>&1 | grep -v "src/features\|src/routes\|src/components" ` sin errores fuera de la UI (la UI se arregla en 8–13).
- [ ] **Step 5: Commit** — `feat(datos): importar respaldos v1, v2 y v3; CSV con nombre de categoría`.

---

### Task 7: Tokens, tema claro, DESIGN.md y test de diseño

**Modelo:** Sonnet.

**Files:**
- Modify: `src/styles/tokens.css`, `tailwind.config.ts`, `src/index.css` (aurora con `--o` 0 en claro), `index.html` (sin cambios de meta salvo id), `test/diseno.test.ts` (`PERMITE_VIDRIO = ['CabeceraMes.tsx', 'BarraInferior.tsx']` — `CabeceraMes` llega en la Tarea 8; hasta entonces la prueba solo se ajusta), `DESIGN.md`
- Create: `src/lib/tema.ts`, `src/lib/tema.test.ts`

**Interfaces:**
- Produces (tokens, ambos temas): `--ok`, `--pill`, `--agua`, `--agua-2`, `--agua-alert`, `--agua-alert-2`, `--glow-agua`, `--vidrio-reflejo`, `--cat-{gris|amarillo|durazno|rosa|menta|azul|cian}-bg` y `-ink` con los valores exactos de la spec §5.7; `:root[data-tema="claro"]` con los overrides de §5.7. Tailwind: colores `ok`, `pill`, `agua`, `agua-2`, `agua-alert`, `agua-alert-2`, `cat-<color>` y `cat-<color>-ink`, sombra `glow-agua`.
- Produces (`tema.ts`): `type Tema = 'oscuro' | 'claro' | 'auto'`, `temaEfectivo(tema: Tema, prefiereClaro: boolean): 'oscuro' | 'claro'`, `aplicarTema(tema: 'oscuro' | 'claro', doc: Document)` (pone `data-tema` en `documentElement` y `content` del `meta[name=theme-color]` a `#0E0F13` / `#FAFAFC`), `useTema(): 'oscuro' | 'claro'` hook (lee `config.tema`, escucha `matchMedia('(prefers-color-scheme: light)')` si `'auto'`, aplica con efecto).
- DESIGN.md: §1 pasa a "oscuro por defecto, claro opcional" con la tabla de tokens claros y de colores de categoría; §5 añade `ICONOS_CATEGORIA`; §7 añade `CabeceraMes`, `GraficaPresupuestos`, `Tarro`, `ColumnaPlana`, `AvisoFlotante`, `ChipFecha`, `BotonRedondo`, `PildoraResumen`; §8 añade la excepción única de las olas; §2 cambia la lista de superficies de vidrio (cabecera con mes y barra inferior; el tarro usa `--glass` sin `backdrop-filter`).

- [ ] **Step 1: Pruebas** `tema.test.ts`: `temaEfectivo('auto', true) === 'claro'`, `('auto', false) === 'oscuro'`, `('claro', false) === 'claro'`; `aplicarTema('claro', doc)` con un `Document` mínimo de jsdom o un doble: `documentElement.dataset.tema === 'claro'` y el meta en `#FAFAFC`. (Si vitest corre en `environment: node`, usar `// @vitest-environment jsdom` solo en este archivo y añadir `jsdom` como devDependency.)
- [ ] **Step 2–4:** FAIL → implementar → PASS; `pnpm test test/diseno.test.ts` sigue en verde (los hex nuevos viven solo en `tokens.css`).
- [ ] **Step 5: Commit** — `feat(diseño): tokens del tema claro, colores de categoría, agua y tema en DESIGN.md`.

---

### Task 8: Componentes base nuevos: `CabeceraMes`, `HojaMes`, `BotonRedondo`, `ChipFecha`, `PildoraResumen`, `AvisoFlotante`

**Modelo:** Sonnet.

**Files:**
- Create: `src/components/ui/CabeceraMes.tsx`, `src/components/ui/HojaMes.tsx`, `src/components/ui/BotonRedondo.tsx`, `src/components/ui/ChipFecha.tsx`, `src/components/ui/PildoraResumen.tsx`, `src/components/ui/AvisoFlotante.tsx`
- Modify: `src/components/ui/index.ts`, `src/routes/router.tsx` (`hojasComunes` + `mes` → `HojaMes`; quitar `presupuestos/:categoria`), `src/routes/Layout.tsx` (montar `<AvisoFlotante/>`), `src/features/fijos/Fijos.tsx` y `src/features/reportes/Reportes.tsx` (usar `CabeceraMes` en vez de `SelectorMes`)
- Delete: `src/components/ui/SelectorMes.tsx`, `src/components/ui/TarjetaVidrio.tsx` (si tras la Tarea 10 nadie la usa; marcar aquí y borrar en la 13 si Inicio aún la usa)
- Test: `src/lib/fechas.test.ts` (`rangoMesesSelector`)

**Interfaces:**
- Produces: `CabeceraMes { acciones?: ReactNode }` (lee `useMes`; píldora `.vidrio` con `nombreMes` — año solo si ≠ actual — y `ChevronDown`; navega a `${rutaActual}/mes` conservando consulta), `HojaMes` (hoja con `rangoMesesSelector(mesActual, meses: Mes[])` de `fechas.ts`: `{ desde: Mes; hasta: Mes }` = min(`mesActual−12`, menor con datos) … max(`mesActual+2`, mayor con datos); fila "Hoy" arriba; marca el actual; tocar → `irA(mes)` y cierra), `BotonRedondo { icono: LucideIcon; etiqueta: string; to?: string; onClick? }` (40 px, `bg-pill`), `ChipFecha { fecha: Fecha }` (`'30/11/26'`), `PildoraResumen { tono: 'alerta' | 'ok'; etiqueta: string; monto: number }` (12 px), `AvisoFlotante` (lee `useAvisos`; tarjeta arriba; tocar navega a `/gastos?cat=<categoriaId>` con `conMes` y cierra; se cierra sola; entra con `animate-slide-down` nueva en Tailwind).

- [ ] **Step 1: Prueba** `rangoMesesSelector(mesActual: Mes, meses: Mes[]): { desde: Mes; hasta: Mes }` en `fechas.test.ts`, regla: `desde = min(sumarMeses(mesActual, -12), min(meses))`, `hasta = max(sumarMeses(mesActual, 2), max(meses))`. Casos: `('2026-11', [])` → `{ desde: '2025-11', hasta: '2027-01' }`; `('2026-11', ['2027-03'])` → `hasta '2027-03'`; `('2026-11', ['2025-02', '2026-04'])` → `desde '2025-02'`, `hasta '2027-01'`. Correr → FAIL; implementar en `fechas.ts`; correr → PASS.
- [ ] **Step 2: Implementar** los seis componentes y el cambio de rutas; `Fijos` y `Reportes` compilan con `CabeceraMes`.
- [ ] **Step 3: Verificar** `pnpm test` (fechas, diseño) en verde; `pnpm build` todavía puede fallar por Inicio/Gastos (se arregla en 10–11); si falla solo por ellos, anotarlo en el commit.
- [ ] **Step 4: Commit** — `feat(ui): cabecera con píldora de mes, hoja de meses, aviso flotante y píldoras de resumen`.

---

### Task 9: `GraficaPresupuestos`, `Tarro` y `ColumnaPlana`

**Modelo:** Opus.

**Files:**
- Create: `src/features/presupuestos/GraficaPresupuestos.tsx`, `src/features/presupuestos/Tarro.tsx`, `src/features/presupuestos/ColumnaPlana.tsx`, `src/features/presupuestos/Ola.tsx` (el `<symbol id="ola">` como componente SVG inline), `src/features/presupuestos/grafica.css` (keyframes `ola`, clases del tarro; importado desde `GraficaPresupuestos.tsx`)
- Delete: `src/features/presupuestos/HojaPresupuesto.tsx`, `src/features/gastos/PanelPresupuestos.tsx`, y `rutaPresupuesto` de `filtro.ts` (con su prueba)

**Interfaces:**
- Consumes: `datosGrafica` (Tarea 4), `useTema` (Tarea 7), `formatCorto`, `iconoCategoria`.
- Produces: `GraficaPresupuestos { columnas: ColumnaGrafica[]; compacta?: boolean; onTocar?: (categoriaId: string) => void; className? }` — alto 300 px (compacta 190), rejilla `grid-auto-flow: column`, columnas `1fr` hasta 5, desde 6 ancho fijo 68 px con scroll horizontal y `scroll-snap-type: x proximity` (sin barra: `scrollbar-width: none`), separación 12 px; cada columna `<button type="button" aria-label=…>` (deshabilitado si `!tocable`); caption: círculo 30 px `bg-card-2` con icono 16 px, `formatCorto(gastado)` 13 px / 700, porcentaje 11 px (no en compacta; `text-alert` si `alerta`). Elige `Tarro` si `useTema() === 'oscuro'`, `ColumnaPlana` si `'claro'`.
- `Tarro { alturaTarro; alturaAgua; excedido; alerta; sinPresupuesto }`: según spec §5.6 (fondo `bg-glass`, borde `border-glass-line`, radio 22 px → clase `rounded-[22px]` **no** permitida: usar `rounded-lg2` (24 px) para cumplir "sin radios literales"; reflejo con `--vidrio-reflejo`; `.agua` con `transition: height 400ms`; dos `<Ola/>` con clases `.ola` y `.ola-b`; `.derrame` cuando `excedido`). Sin `backdrop-filter`.
- `ColumnaPlana { color: ColorCategoria; alturaTarro; alturaAgua; excedido; alerta; sinPresupuesto; icono; monto; pct? }`: contorno punteado `border-dashed border-text-3`; relleno `bg-cat-<color>` con `text-cat-<color>-ink`; si `excedido`, altura `min(1.15, gastado/presupuesto) · alturaTarro` (recibe `factorExceso` ya calculado por la gráfica: `Math.min(1.15, gastado / presupuesto)`).

- [ ] **Step 1: Prueba** en `src/lib/selectores.test.ts` (ya cubre `datosGrafica`); esta tarea no añade pruebas unitarias de UI: la verificación es visual.
- [ ] **Step 2: Implementar** los componentes y borrar `HojaPresupuesto` / `PanelPresupuestos` (Inicio y Gastos dejan de compilar hasta 10–11; aceptable en esta tarea si se anota).
- [ ] **Step 3: Verificar visualmente** con `pnpm dev` y el navegador headless del orquestador (o Playwright del repo si existe): montar `GraficaPresupuestos` en una ruta temporal `/_grafica` **solo en `import.meta.env.DEV`** con los datos del ejemplo de la spec; captura en oscuro (tarros, olas moviéndose, Comida roja con derrame) y en claro (`document.documentElement.dataset.tema='claro'`); comprobar que con `prefers-reduced-motion` (emular) las olas no se mueven. Quitar la ruta temporal antes del commit.
- [ ] **Step 4: Commit** — `feat(presupuestos): gráfica de tarros de agua (oscuro) y columnas planas (claro)`.

---

### Task 10: Inicio rediseñado

**Modelo:** Sonnet.

**Files:**
- Modify: `src/features/inicio/Inicio.tsx` (reescribir la parte superior), `src/features/inicio/TarjetaSaldo.tsx` → renombrar a `BloqueSaldo.tsx` (sin vidrio; contador por `ref` se conserva)
- Delete: `src/components/ui/TarjetaVidrio.tsx` si ya nadie la usa (y quitarla de `index.ts`)

**Interfaces:**
- Consumes: `CabeceraMes`, `BotonRedondo`, `PildoraResumen`, `GraficaPresupuestos`, `datosGrafica`, `resumenSobrePresupuesto`, `EstadoVacio`.
- Produces: `BloqueSaldo { saldo: number; gastos: number; ingresos: number }` con micro `TE QUEDA ESTE MES` / `TE PASASTE ESTE MES`, número 42 px (`text-neon glow-texto` en oscuro, `text-text` en claro, `text-alert` si negativo), `$` 20 px `text-text-2`, píldoras. Orden de secciones exacto de la spec §5.5. Al tocar una columna: `navigate(conMes('/gastos') + '&cat=' + id)` (usar `URLSearchParams`). Sin rejilla de accesos.

- [ ] **Step 1: Implementar** y borrar lo que sobra.
- [ ] **Step 2: Verificar** `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` → EXIT 0 (si Gastos aún no compila, terminar Gastos en la 11 antes de exigir build; si es así, commit de esta tarea con nota).
- [ ] **Step 3: Smoke** headless en 390 px: Inicio con el fixture mezclado sembrado en localStorage (claves v1) → migra a v3, muestra 4 tarros/columnas, línea roja si hay excedida, 5 últimos movimientos, sin errores de consola; capturas oscuro y claro.
- [ ] **Step 4: Commit** — `feat(inicio): cabecera con mes, saldo sin tarjeta, gráfica de presupuestos a todo el ancho`.

---

### Task 11: Gastos rediseñado y filtro por categoría

**Modelo:** Sonnet.

**Files:**
- Modify: `src/features/gastos/Gastos.tsx`, `src/features/gastos/filtro.ts` (añadir `cat`), `src/features/gastos/FilaMovimiento.tsx` (icono por `iconoCategoria`, subtítulo con `nombreCategoria`), `src/routes/useCerrarHoja.ts` (conservar `cat` además de `mes` y `filtro`)
- Test: `src/features/gastos/filtro.test.ts`

**Interfaces:**
- Produces (`filtro.ts`): `FiltroGastos { filtro: Filtro; cat: string | null }`, `parsearFiltros(params: URLSearchParams): FiltroGastos` (`cat` solo válido si existe en `categorias` — la pantalla lo valida; `cat` presente → `filtro 'gastos'`), `conFiltros(to: string, f: FiltroGastos): string` (escribe `filtro` ≠ todo y `cat` si no es null; nunca ambos salvo `filtro 'gastos'` implícito).
- Pantalla según spec §5.5: `CabeceraMes` con `BotonRedondo` Tarjetas (`to` = `conFiltros(conMes('/gastos'), {filtro:'tarjetas', cat:null})`); bloque total 34 px; `GraficaPresupuestos compacta` con `incluirSinPresupuesto` y `onTocar` → `cat`; chips en fila con scroll (`Todos`, `Ingresos`, categorías con gasto > 0 en `orden`); lista con `ChipFecha` por día.

- [ ] **Step 1: Pruebas** `filtro.test.ts`: `parsearFiltros(new URLSearchParams('cat=comida'))` → `{filtro:'gastos', cat:'comida'}`; `conFiltros('/gastos?mes=2026-10', {filtro:'todo', cat:'comida'})` → `'/gastos?mes=2026-10&cat=comida'`; `conFiltros('/gastos', {filtro:'ingresos', cat:null})` → `'/gastos?filtro=ingresos'`; `cat` y `filtro: 'tarjetas'` juntos → `cat` se descarta.
- [ ] **Step 2–3:** FAIL → implementar → PASS.
- [ ] **Step 4: Verificar** los 4 comandos → EXIT 0 (desde aquí el proyecto compila completo). Smoke headless: `/gastos?mes=2026-10&cat=varios` muestra solo Varios, chip activa, gráfica compacta con grises para las sin presupuesto; `?filtro=tarjetas` oculta la gráfica; abrir y cerrar una hoja conserva `cat`.
- [ ] **Step 5: Commit** — `feat(gastos): gráfica compacta, filtro por categoría y lista con chips de fecha`.

---

### Task 12: Pantalla Categorías, `HojaCategoria`, Más y Ajustes (categorías, notificaciones, apariencia)

**Modelo:** Opus.

**Files:**
- Create: `src/features/categorias/Categorias.tsx`, `src/features/categorias/HojaCategoria.tsx`, `src/features/categorias/useFormularioCategoria.ts`, `src/features/categorias/useFormularioCategoria.test.ts`, `src/features/categorias/SelectorIcono.tsx`, `src/features/categorias/SelectorColor.tsx`, `src/features/categorias/ChipsPorcentaje.tsx`
- Modify: `src/routes/router.tsx` (`/categorias` lazy con hijas `nueva` y `:id`; `/ajustes/categorias` → `Navigate` a `/categorias`; quitar `/ajustes/presupuestos/:c`), `src/features/mas/Mas.tsx`, `src/features/ajustes/Ajustes.tsx` (sección Categorías; Notificaciones con `ChipsPorcentaje` de `avisosPorDefecto`, `Toggle` Sonido, `Fila` "Probar un aviso"; sección Apariencia con `Chip`s Oscuro / Claro / Automático), `src/components/ui/Fila.tsx` y `Chip.tsx` (`truncate` en título/etiqueta)

**Interfaces:**
- Produces: `useFormularioCategoria(modo: 'nueva' | 'editar', id?: string)` → `{ form, set, error: string | null, puedeGuardar: boolean, guardar(): boolean, eliminar(): { movimientos; fijos } | undefined, uso: { movimientos; fijos } }` (usa `validarCategoria` para `error`; `puedeGuardar = error === null && (presupuesto desactivado || monto > 0)`; nueva arranca con `avisos = config.avisosPorDefecto`, icono `'receipt'`, color `'gris'`). `ChipsPorcentaje { valor: PorcentajeAviso[]; onCambiar }` (multi-selección sobre `PORCENTAJES_AVISO`). `SelectorIcono { valor; onCambiar }` (cuadrícula 6 por fila con `ICONOS_CATEGORIA`). `SelectorColor { valor; onCambiar }` (7 círculos `bg-cat-<color>`; se muestra solo si `useTema() === 'claro'`).
- Pantallas y textos exactos de la spec §5.5 (Categorías, HojaCategoria, Ajustes, Más). Confirmación de borrado: `¿Eliminar '${nombre}'? ${frase}` donde `frase` = `'Sus 48 gastos y 1 fijo pasarán a Varios.'` / `'Sus 3 gastos pasarán a Varios.'` / `'Su fijo pasará a Varios.'` / `'No tiene gastos.'` — función `fraseUso(uso)` en el hook, probada.

- [ ] **Step 1: Pruebas** `useFormularioCategoria.test.ts` (la parte pura: `fraseUso`, `formInicial`, `puedeGuardar` con nombre vacío / presupuesto activo en 0 / nombre repetido).
- [ ] **Step 2–3:** FAIL → implementar → PASS.
- [ ] **Step 4: Verificar** los 4 comandos → EXIT 0. Smoke headless: crear "Comida" con 700000 y avisos [50,80,100] desde `/categorias/nueva`; aparece en "Con presupuesto"; editar icono; eliminar con 2 gastos → confirmación con la frase y los gastos en Varios; `ajustes`: cambiar avisos por defecto a [90] y crear otra → nace con [90]; Apariencia → Claro cambia `data-tema` y el meta; "Probar un aviso" muestra el flotante.
- [ ] **Step 5: Commit** — `feat(categorias): pantalla y hoja de categoría; ajustes de avisos, sonido y apariencia`.

---

### Task 13: Formularios de movimiento y fijo, Reportes, limpieza y versión

**Modelo:** Sonnet.

**Files:**
- Modify: `src/features/movimientos/FormularioMovimiento.tsx`, `src/features/movimientos/useFormularioMovimiento.ts` (+ test), `src/features/fijos/HojaFijo.tsx`, `src/features/fijos/FilaFijo.tsx`, `src/features/reportes/Reportes.tsx`, `src/features/reportes/Graficas.tsx` (colores de categoría en claro vía `useTema`), `src/features/reportes/EstadoFinanciero.tsx`, `package.json` (`"version": "2.1.0"`), `README.md`, `src/lib/iconos.ts` (quitar re-exports sin uso)
- Delete: lo que `knip`/grep muestre sin uso tras el cambio (`SelectorMes`, `TarjetaVidrio`, `rutaPresupuesto`, tipos viejos).

- [ ] **Step 1: Pruebas** en `useFormularioMovimiento.test.ts`: `formInicial` preselecciona `categoriaId 'varios'`; `aDatos` rechaza un id que no está en `categorias`.
- [ ] **Step 2: Implementar**: chips desde `categoriasElegibles(categorias)` con `iconoCategoria(c.icono)`; Reportes por nombre; `grep -rn "CategoriaGasto\|CategoriaPresupuesto\|ETIQUETA_CATEGORIA\|ICONO_CATEGORIA\|presupuestos\b" src` sin resultados (salvo `AlmacenV2` en `migracion.ts`).
- [ ] **Step 3: Verificar** los 4 comandos → EXIT 0; `pnpm lint` con 0 warnings; tamaño: anotar `entry + modulepreload` gzip del build (meta ≤ 125 kB); si se pasa, mover `ICONOS_CATEGORIA` a un chunk cargado con `React.lazy` desde `SelectorIcono` y `GraficaPresupuestos`.
- [ ] **Step 4: Commit** — `feat: categorías en formularios y reportes; limpieza de tipos viejos; versión 2.1.0`.

---

### Task 14: Revisión final de rama y ola de fixes (orquestador)

- [ ] **Step 1:** `git diff bdad4fb..HEAD --stat`; despachar revisión final (Opus) con la spec, DESIGN.md y el Review Focus de este plan; reporte en `.superpowers/sdd/<ws>/final-review-report.md`.
- [ ] **Step 2:** Ola única de fixes (Critical e Important); re-review; `pnpm typecheck && lint && test && build` EXIT 0 ×4.
- [ ] **Step 3:** Smoke completo headless con `v1-real.json` sembrado como claves v1: migración v1→v2→v3 sin avisos, Inicio con tarros (Varios 700k en rojo), Gastos octubre con filtro, Categorías, crear/eliminar, Ajustes. Capturas en el workspace.
- [ ] **Step 4:** `git checkout v2 && git merge --no-ff v2-1 && git push origin v2` → preview de Vercel; **comprobar el estado real del deployment** (`gh api repos/andrestr338-droid/prompt-finanzas/deployments?sha=<sha>` → statuses `success`) antes de anunciar la URL.

---

### Task 15: Publicación (gate; seguir `entrega-segura`)

- [ ] Andrés prueba el preview (`https://prompt-finanzas-git-v2-andrestr338-droids-projects.vercel.app`, pide login de Vercel) o confirma mezclar directo como autorizó el 2026-11-30.
- [ ] `git tag -a v2.0.0 ea4b54d -m "v2 construida (no publicada sola)"` **[opcional, solo historia]**; `git tag -a v2.1.0 <merge> -m "..."`; `git checkout master && git merge --no-ff v2 && git push origin master --tags`; verificar deployment de producción `success` y que `https://prompt-finanzas.vercel.app` sirve el bundle nuevo (`index-*.js` distinto a `index-C2ENNxtP.js`).
- [ ] Actualizar Jarvis (README, notas, conversaciones) y el ledger; recordar los pendientes de Andrés (tag `v1-final`, repo privado, renombrar carpeta).

## Self-review (hecho al escribir)

- **Cobertura:** §5.1 → T1; §5.2 → T2, T6; §5.3 categorías → T3, selectores y avisos → T4, store → T5; §5.4 rutas → T8 (`mes`), T11 (`cat`), T12 (`/categorias`); §5.5 Inicio → T10, Gastos → T11, Categorías/Hoja/Ajustes/Más → T12, Movimiento/Fijo/Reportes → T13, CabeceraMes → T8; §5.6 componentes → T8, T9; §5.7 tema → T7 (+ Apariencia en T12); §5.8 → T13 (tamaño), T14 (smoke); §5.9 → T14, T15.
- **Tipos:** `ColumnaGrafica` se define en T4 y lo consumen T9–T11; `DatosCategoria` en T1 lo usan T3, T5, T12; `FiltroGastos` en T11 lo usa `useCerrarHoja`; `useAvisos` (T5) lo usa `AvisoFlotante` (T8).
- **Pasos vacíos:** ninguno "TBD"; la verificación visual de T9 y los smokes de T10–T12 nombran qué mirar.
- **Proporción:** firmas y pruebas, sin cuerpos salvo textos fijos.
