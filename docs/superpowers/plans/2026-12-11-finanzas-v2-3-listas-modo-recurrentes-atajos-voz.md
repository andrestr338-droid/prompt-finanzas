# finanzas-cop v2.3 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Listas múltiples, modo Simple/Avanzada, fijos que se registran solos, enlace de atajos de iOS (Apple Pay y dictado) y registro por voz, sobre el almacén v4 de la v2.2, más la deuda diferida (§12 del spec).

**Architecture:** El almacén pasa a v5 en disco (`listas`, `listaActiva`, `datos[listaId]`, `config`) pero el store sigue exponiendo la **vista** de la lista activa con la forma `Almacen` de siempre + `listas` + `listaActiva`, así las acciones y selectores existentes no cambian. Las reglas nuevas viven en `src/lib` puro (`recurrentes.ts`, `voz.ts`, `sugerencias.ts`, `atajo.ts`) con tests; la UI solo pinta y confirma.

**Tech Stack:** Vite 8, React 19, react-router 7, zustand, Tailwind 3, Vitest, TS estricto. Comandos: `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` (exit codes reales: `cmd > log 2>&1; echo EXIT=$?`).

**Spec:** `docs/superpowers/specs/2026-12-11-finanzas-v2-3-listas-modo-recurrentes-atajos-voz-design.md`

**Rama:** `v2-3` (apilada sobre `v2-2`). Commits con `git add` explícito por ruta; NUNCA `git add -A`.

## Global Constraints

- `DESIGN.md` manda: tokens en `src/styles/tokens.css`, componentes de `src/components/ui/`, iconos lucide vía `src/lib/iconos.ts` (nunca emoji), tocable ≥ 44 px, español de Colombia, sin `#hex` en componentes.
- Carga inicial ≤ 135 kB gzip (medir con `npm run build`; hoy 127). `lib/voz.ts` se importa lazy (`import()`) desde el formulario si el bundle pasa de 135.
- Dinero en pesos enteros. Todo cálculo en `src/lib`, puro, con tests.
- Migración v4→v5 idempotente y con copia `fc_v2_respaldo_v5` (no se pisa si existe). Importar acepta v3, v4 y v5. Nada destructivo.
- Un gasto nunca se registra dos veces: el enlace del atajo se consume una sola vez (se quita de la URL al abrir); `registrarAutomaticos` es idempotente.
- La voz y el atajo **siempre** piden confirmación (botón Aceptar/Guardar). Nunca guardan solos.
- Cambiar de modo o de lista no toca un solo peso.
- Nombres de pruebas y mensajes en español; respetar `MENSAJES_*` existentes.

## Review Focus

1. **Cambio de lista con una hoja abierta y un mes seleccionado:** la hoja se cierra, el `?mes=` se conserva, y el movimiento siguiente cae en la lista nueva (Task 2 smoke; Task 1 test de store).
2. **Fijo automático con día 31 en febrero y con `hasta` cumplido:** se registra el 28/29 y no se registra después de `hasta` (Task 4 tests).
3. **Enlace del atajo recargado o con "atrás":** no crea un segundo gasto; `monto=8.700` y `monto=8700,00` dan 8700 (Task 6 tests de `atajo.ts` y smoke).
4. **Frase de voz sin monto o con dos montos:** `monto: null` abre el formulario pidiendo el monto; con dos, gana el primero (Task 5 tests).
5. **Importar un v5 con marcas de tarjeta duplicadas o huérfanas:** se descartan con aviso contado y los ítems vuelven a pendientes (Task 1 tests).

---

### Task 1: Almacén v5 (tipos, migración, persistencia, store, exportar/importar)

**Files:**
- Modify: `src/lib/tipos.ts`, `src/lib/migracion.ts`, `src/store/persistencia.ts`, `src/store/almacen.ts`, `src/lib/exportar.ts`, `src/lib/acciones.ts` (solo `DatosFijo` y validación de campos nuevos del fijo; la lógica automática es Task 4)
- Test: `src/lib/migracion.test.ts`, `src/store/persistencia.test.ts`, `src/store/almacen.test.ts`, `src/lib/exportar.test.ts`, `src/lib/migracion-real.test.ts`

**Interfaces (produce):**
```ts
// tipos.ts
export interface Lista { id: string; nombre: string; icono: string; creadaEn: string }
export interface DatosLista { movimientos: Movimiento[]; fijos: Fijo[]; deudas: Deuda[]; metas: Meta[]; tarjetas: Tarjeta[]; categorias: Categoria[]; avisosDisparados: Record<Mes, Record<string, PorcentajeAviso[]>>; pagosTarjeta: PagoTarjeta[]; corteTarjeta: Mes }
export interface Pago { mes: Mes; movimientoId: string | null; fecha: Fecha; automatico: boolean }
export interface Fijo { /* v4 */ automatico: boolean; dia: number | null; automaticoDesde: Mes | null; omitidos: Mes[] }
export interface Config { /* v4 */ modo: 'simple' | 'avanzada' }
export const VERSION_ALMACEN = 5 as const
export interface Almacen extends DatosLista { version: 5; listas: Lista[]; listaActiva: string; config: Config } // vista
export interface AlmacenArchivo { version: 5; listas: Lista[]; listaActiva: string; datos: Record<string, DatosLista>; config: Config }
export const LISTA_PERSONAL = 'personal'
export function almacenVacio(ahora?: Date): Almacen // una lista 'personal' ("Personal", icono 'user'), modo 'simple'
export function datosListaVacios(ahora?: Date): DatosLista
export function datosDeVista(a: Almacen): DatosLista
export function vistaDesdeArchivo(archivo: AlmacenArchivo, listaId?: string): Almacen // listaId por defecto = archivo.listaActiva
export function archivoDesdeVista(a: Almacen, otras: Record<string, DatosLista>): AlmacenArchivo // datos = { ...otras, [a.listaActiva]: datosDeVista(a) }
// migracion.ts
export type AlmacenV4 = /* el Almacen de la v2.2 tal cual */
export function esAlmacenV4(x: unknown): x is AlmacenV4
export function migrarV4aV5(a: AlmacenV4): AlmacenArchivo // lista 'personal', modo 'avanzada', Pago.automatico=false, Fijo.{automatico:false,dia:null,automaticoDesde:null,omitidos:[]}
export function esAlmacenArchivoV5(x: unknown): x is AlmacenArchivo // valida las 9 colecciones por lista, pagosTarjeta (esPagoTarjeta) y corteTarjeta (esMesValido)
// persistencia.ts
export const CLAVE_RESPALDO_V5 = 'fc_v2_respaldo_v5'
export type ResultadoCarga = { almacen: Almacen; otras: Record<string, DatosLista>; origen: 'v2' | 'migrado' | 'vacio'; avisos: string[]; copiaFallida?: true }
export function guardar(storage: Storage, a: Almacen, otras: Record<string, DatosLista>): boolean
// store/almacen.ts
export interface EstadoAlmacen extends Almacen, AccionesAlmacen {
  otrasListas: Record<string, DatosLista> // datos de las listas NO activas
  cambiarLista(id: string): boolean
  crearLista(datos: { nombre: string; icono: string }): string | undefined // id creado; activa la nueva
  editarLista(id: string, datos: { nombre: string; icono: string }): boolean
  eliminarLista(id: string): boolean // falla si es la última o la activa
  /* existentes */ }
export function almacenActual(estado: Almacen): Almacen // incluye listas y listaActiva
// exportar.ts
export function exportarJSON(a: Almacen, otras: Record<string, DatosLista>, ahora: Date): Archivo // AlmacenArchivo + exportadoEn
export function exportarCSV(a: Almacen): Archivo // columna 'lista' primero
export type Importacion = { tipo: 'ok'; archivo: AlmacenArchivo; avisos: string[]; resumen: ResumenImportacion; origen: 'v3' | 'v4' | 'v5' } | { tipo: 'error'; mensaje: string }
export const MENSAJE_LISTA_ULTIMA = 'No puedes eliminar la única lista'
export const MENSAJE_LISTA_ACTIVA = 'Cambia a otra lista antes de eliminar esta'
```

- [ ] **Step 1: Tipos v5.** Escribir los tipos de arriba en `tipos.ts`. `almacenVacio()` devuelve la vista con `listas: [{ id: 'personal', nombre: 'Personal', icono: 'user', creadaEn }]`, `listaActiva: 'personal'`, `config.modo: 'simple'`. Verificar que `'user'` existe en `ICONOS_CATEGORIA` (`src/lib/iconos.ts`); si no, usar `'wallet'` y anotarlo en el reporte.
- [ ] **Step 2: Tests de migración (fallan).** En `migracion.test.ts`: `migrarV4aV5` sobre un v4 con 2 movimientos, 1 fijo con 1 pago, 1 marca de tarjeta → `listas.length === 1`, `datos.personal.movimientos.length === 2`, `datos.personal.fijos[0].automatico === false`, `omitidos` `[]`, `pagos[0].automatico === false`, `config.modo === 'avanzada'`, `version === 5`; `esAlmacenArchivoV5` rechaza `datos.personal.corteTarjeta = undefined`, `pagosTarjeta = [{ id: 1 }]`, lista sin `categorias`; acepta el resultado de `migrarV4aV5`. Idempotencia: `migrarV4aV5` dos veces sobre el mismo objeto da el mismo JSON.
- [ ] **Step 3: Implementar `migrarV4aV5`, `esAlmacenV4`, `esAlmacenArchivoV5`.** Reusar `esPagoTarjeta`/`esMesValido` (mover `esPagoTarjeta` a `migracion.ts` y exportarla si vive en `exportar.ts`).
- [ ] **Step 4: Tests de persistencia (fallan).** `cargarInicial` con un `fc_v2` v4 → copia en `fc_v2_respaldo_v5` (no se pisa si existe), `fc_v2` reescrito en v5, `origen: 'v2'`, `almacen.listaActiva === 'personal'`; con v3 → copia v4 y v5 y migra hasta v5; con v5 válido → `otras` contiene las listas no activas; con v5 inválido (`corteTarjeta` undefined) → `fc_v2_corrupto` + `AVISO_CORRUPTO`; `guardar(storage, vista, otras)` escribe `AlmacenArchivo` con `datos[listaActiva] = datosDeVista(vista)` y conserva `otras`; usuario nuevo → `modo 'simple'`.
- [ ] **Step 5: Implementar `leerV2` → v5** (cadena v2→v3→v4→v5), `guardar`, `cargarInicial`, `rehacerMigracion`, `borrarTodo` con `otras`.
- [ ] **Step 6: Tests del store (fallan).** `crearLista({ nombre: 'Empresa', icono: 'briefcase' })` → activa nueva, `movimientos` vacíos, `categorias` = `categoriasIniciales()`, `otrasListas.personal` conserva los datos; `cambiarLista('personal')` → vuelve todo; nombre duplicado sin mayúsculas ("empresa") → false + toast `'Ya existe una lista con ese nombre'`; `eliminarLista` de la activa → false + `MENSAJE_LISTA_ACTIVA`; de la última → `MENSAJE_LISTA_ULTIMA`; de otra → desaparece de `listas` y de `otrasListas`; `agregarMovimiento` tras cambiar de lista cae en la nueva; `avisosDisparados` viajan con su lista.
- [ ] **Step 7: Implementar el store.** `otrasListas` en el estado; `cambiarLista` guarda `datosDeVista(get())` en `otrasListas[activa]`, carga `otrasListas[id]` en la vista y lo quita de `otrasListas`; el persistor guarda con `guardar(storage, almacenActual(s), s.otrasListas)`. `reemplazarAlmacen(archivo: AlmacenArchivo)` (importar) reemplaza vista + otras.
- [ ] **Step 8: Tests de exportar/importar (fallan).** `exportarJSON` produce `AlmacenArchivo` con todas las listas; `interpretarImportacion` de v3 y v4 → `origen` y una lista "Personal"; de v5 → `origen 'v5'`, todas las listas; v5 con dos marcas de la misma tarjeta y mes → una se descarta y el aviso dice `'1 pago de tarjeta repetido se descartó'`; marca con `tarjetaId` inexistente → `'1 pago de tarjeta sin tarjeta se descartó'` y sus ítems `pagadoCon: null` (`'1 compra con tarjeta volvió a pendiente'`); `exportarCSV` con cabecera `lista,...` y el nombre de la lista activa en cada fila.
- [ ] **Step 9: Implementar exportar/importar v5** reusando `validarAlmacenV3oV4` por lista (renombrar a `validarDatosLista`) y `migrarV4aV5` para v3/v4.
- [ ] **Step 10: `migracion-real.test.ts`:** añadir el caso "v4 real → v5: los totales por mes (`totalesMes`) de la lista Personal son idénticos a los del v4"; se salta si no hay archivo en `test/fixtures/real/`.
- [ ] **Step 11: Gate.** `npm run typecheck`, `npm run lint`, `npm run test` con EXIT=0. Arreglar los tests existentes que construyan `Almacen` a mano (añadir `listas`, `listaActiva`, campos nuevos de fijo/pago/config); crear un helper `almacenDePrueba(parcial)` en `src/lib/pruebas.ts` si no existe.
- [ ] **Step 12: Commit.** `git add src/lib/tipos.ts src/lib/migracion.ts src/lib/migracion.test.ts src/store/persistencia.ts src/store/persistencia.test.ts src/store/almacen.ts src/store/almacen.test.ts src/lib/exportar.ts src/lib/exportar.test.ts src/lib/migracion-real.test.ts src/lib/acciones.ts src/lib/pruebas.ts` (+ tests tocados) → `feat(v2.3): almacén v5 con listas múltiples, migración y respaldo`

---

### Task 2: UI de listas (píldora en Inicio, HojaListas, HojaLista) y lista en Reportes

**Files:**
- Create: `src/features/listas/HojaListas.tsx`, `src/features/listas/HojaLista.tsx`, `src/features/listas/PildoraLista.tsx`
- Modify: `src/features/inicio/Inicio.tsx`, `src/components/ui/CabeceraMes.tsx` (prop `izquierda?: ReactNode`), `src/routes/router.tsx` (rutas `listas`, `listas/nueva`, `listas/:id` como hojas comunes), `src/features/reportes/Reportes.tsx` (título con nombre de lista si `listas.length > 1`), `src/routes/useCerrarHoja.ts` si hace falta
- Test: `src/features/listas/listas.test.ts` (funciones puras de validación de nombre que vivan en `src/lib/listas.ts` si se crean)

**Interfaces:** consume `useAlmacen` (`listas`, `listaActiva`, `cambiarLista`, `crearLista`, `editarLista`, `eliminarLista`, `otrasListas`), `ICONOS_CATEGORIA`, `Hoja`, `Fila`, `CampoTexto`, `Confirmar`, `BotonRedondo`, `Chip`.

- [ ] **Step 1: `PildoraLista`.** Píldora de vidrio (`--pill`, mismas clases que la píldora de mes de `CabeceraMes`) con icono de la lista (20 px), nombre (máx. 14 caracteres + "…") y `chevron-down`; `aria-label="Lista: Personal"`; `to={conMes('/listas')}`; alto 44 px. Se pinta solo si `listas.length > 1 || config.modo === 'avanzada'`.
- [ ] **Step 2: `CabeceraMes`** acepta `izquierda?: ReactNode` y lo pinta antes de la píldora de mes (fila con `gap-2`, la píldora de mes conserva su sitio; si no cabe, la píldora de lista se trunca, nunca envuelve).
- [ ] **Step 3: `HojaListas`** (ruta `/listas`): título "Tus listas", a la derecha `BotonRedondo` `+` (→ `/listas/nueva`) y lápiz (alterna modo edición). Filas: icono en círculo, nombre, subtítulo "N movimientos" (`otrasListas[id].movimientos.length` o `movimientos.length` si es la activa), `check` en la activa. Tocar fila = `cambiarLista(id)` → toast `Lista: ${nombre}` → cerrar hoja (conservar `?mes=`). En modo edición, tocar fila → `/listas/:id`.
- [ ] **Step 4: `HojaLista`** (`/listas/nueva` y `/listas/:id`): `CampoTexto` nombre (1–24, autofocus), selector de icono = rejilla de `Chip` con `ICONOS_CATEGORIA` (mismo componente que usa `HojaCategoria`; extraerlo a `src/components/ui/SelectorIcono.tsx` si está inline), Guardar (`BotonPrimario`, deshabilitado sin nombre), Eliminar (`BotonPeligro`, solo en editar y si `listas.length > 1` y no es la activa; tooltip/subtítulo con el motivo si está deshabilitado) con `Confirmar` título `¿Eliminar '${nombre}'?` y texto `Se borran sus N movimientos, M fijos, D deudas y K metas.`
- [ ] **Step 5: Inicio y Reportes.** Inicio pasa `izquierda={<PildoraLista />}` a `CabeceraMes`. Reportes: título `Reportes · ${nombre}` cuando hay más de una lista.
- [ ] **Step 6: Rutas** en `hojasComunes()`: `{ path: 'listas', handle: HOJA, element: <HojaListas /> }`, `'listas/nueva'` y `'listas/:id'` → `<HojaLista modo=… />`.
- [ ] **Step 7: Gate** (`typecheck`, `lint`, `test`, `build` EXIT=0; anotar kB gzip del chunk inicial en el reporte).
- [ ] **Step 8: Commit.** `git add src/features/listas src/features/inicio/Inicio.tsx src/components/ui/CabeceraMes.tsx src/components/ui/SelectorIcono.tsx src/components/ui/index.ts src/routes/router.tsx src/features/reportes/Reportes.tsx src/features/categorias/HojaCategoria.tsx` → `feat(listas): píldora en Inicio, Tus listas y nueva/editar lista`

---

### Task 3: Modo Simple / Avanzada

**Files:**
- Create: `src/lib/modo.ts`, `src/lib/modo.test.ts`, `src/components/ui/Segmentado.tsx`
- Modify: `src/features/inicio/Inicio.tsx`, `src/features/gastos/Gastos.tsx`, `src/features/movimientos/FormularioMovimiento.tsx`, `src/features/reportes/Reportes.tsx`, `src/features/categorias/HojaCategoria.tsx`, `src/features/ajustes/Ajustes.tsx`, `src/features/mas/Mas.tsx`, `src/features/onboarding/Onboarding.tsx`, `src/store/almacen.ts` (avisos no disparan en simple), `src/features/presupuestos/GraficaPresupuestos.tsx` (variante sin presupuesto)
- Test: `src/lib/modo.test.ts`, `src/store/avisos.test.ts` o `almacen.test.ts`

**Interfaces:**
```ts
// lib/modo.ts
export type Modo = 'simple' | 'avanzada'
export const MODOS: { id: Modo; nombre: string; descripcion: string }[] // 'Simple' → 'Solo te muestra lo que necesitas'; 'Avanzada' → 'Presupuestos, avisos, tarjetas y reportes completos'
export function muestraPresupuestos(modo: Modo): boolean // false en simple
export function muestraAvisos(modo: Modo): boolean
export function muestraNotificaciones(modo: Modo): boolean
export function columnasSinPresupuesto(categorias: Categoria[], gastado: Record<string, number>): ColumnaGrafica[] // altura proporcional al mayor; sin % ni aviso (reusa el tipo de datosGrafica)
// components/ui/Segmentado.tsx
export function Segmentado<T extends string>(props: { opciones: { id: T; nombre: string }[]; valor: T; onCambiar: (v: T) => void; etiqueta: string }): JSX.Element // ≥ 44 px, borde --neon en la activa
```

- [ ] **Step 1: Tests (fallan)**: `muestraPresupuestos('simple') === false`, `columnasSinPresupuesto` con gastos 100/50/0 → alturas 1, 0.5, 0 y `porcentaje: null`; el store con `modo: 'simple'` y una categoría al 100 % no llama `onAviso` ni escribe `avisosDisparados`; al pasar a `'avanzada'` el mismo gasto sí dispara.
- [ ] **Step 2: `lib/modo.ts` + store.** En `almacen.ts`, donde se evalúan avisos tras una acción, cortar con `if (!muestraAvisos(config.modo)) return`.
- [ ] **Step 3: `Segmentado`** y la fila "Modo" en Ajustes → Apariencia y arriba de Más (misma fila; subtítulo = descripción del modo activo). Cambiar llama `actualizarConfig({ modo })`.
- [ ] **Step 4: Inicio y Gastos en Simple.** Inicio: `GraficaPresupuestos` recibe `columnas = columnasSinPresupuesto(...)` y no pinta `resumenSobrePresupuesto`, `AvisoTarjetas` ni atrasados; `PildoraLista` según Task 2. Gastos: gráfica compacta sin presupuesto, chips iguales.
- [ ] **Step 5: Formulario en Simple.** `FormularioMovimiento` gana prop `modo`; en simple, método de pago/tarjeta, mes y tipo de ingreso/fuente van dentro de un `<details>` estilizado "Más opciones" (cerrado por defecto; abierto si el movimiento editado tiene método `tc`, `mesManual` o `tipoIngreso 'fijo'`). En avanzada todo visible como hoy.
- [ ] **Step 6: Reportes, HojaCategoria, Ajustes.** Reportes simple: solo "Gastado por categoría" y "Frente al mes anterior". HojaCategoria simple: bloque presupuesto+avisos dentro de `<details>` "Presupuesto (modo Avanzada)". Ajustes simple: sin sección Notificaciones.
- [ ] **Step 7: Onboarding.** Paso final "¿Cómo quieres verla?" con `Segmentado` (Simple preseleccionado) → `actualizarConfig({ modo })` al terminar.
- [ ] **Step 8: Gate + commit.** `git add src/lib/modo.ts src/lib/modo.test.ts src/components/ui/Segmentado.tsx src/components/ui/index.ts src/features/inicio/Inicio.tsx src/features/gastos/Gastos.tsx src/features/movimientos/FormularioMovimiento.tsx src/features/movimientos/HojaMovimiento.tsx src/features/reportes/Reportes.tsx src/features/categorias/HojaCategoria.tsx src/features/ajustes/Ajustes.tsx src/features/mas/Mas.tsx src/features/onboarding/Onboarding.tsx src/store/almacen.ts src/store/almacen.test.ts src/features/presupuestos/GraficaPresupuestos.tsx` → `feat(modo): Simple / Avanzada`

---

### Task 4: Fijos que se registran solos

**Files:**
- Create: `src/lib/recurrentes.ts`, `src/lib/recurrentes.test.ts`
- Modify: `src/lib/acciones.ts` (`DatosFijo` + `automatico`/`dia`; `editarFijo`; `destildarFijo` → `omitidos`; `tildarFijo` quita el mes de `omitidos`), `src/lib/acciones.test.ts`, `src/store/almacen.ts` (acción `registrarAutomaticos(hoy?)`), `src/main.tsx` o `src/routes/Layout.tsx` (arranque + `visibilitychange`), `src/features/fijos/HojaFijo.tsx`, `src/features/fijos/FilaFijo.tsx`, `src/lib/fechas.ts` (`ultimoDiaDelMes(mes): number`, `fechaDe(mes, dia): Fecha`)

**Interfaces:**
```ts
// lib/recurrentes.ts
export function registrarAutomaticos(a: Almacen, hoy: Fecha, ctx?: Ctx): { almacen: Almacen; registrados: { fijo: Fijo; mes: Mes; fecha: Fecha }[] }
export function textoRegistrados(registrados: { fijo: Fijo }[]): string // 'Se registró 1 fijo: Arriendo' / 'Se registraron 2 fijos: Arriendo, Netflix' (máx. 3 nombres + ' y N más')
// acciones.ts
export type DatosFijo = Pick<Fijo, 'nombre' | 'monto' | 'categoriaId' | 'desde' | 'automatico' | 'dia'>
// validación: automatico ⇒ dia entre 1 y 31 ('Elige el día del mes'); al activar automatico se fija automaticoDesde = mes de ctx.ahora si era null; al desactivar queda como está
// store
registrarAutomaticos(hoy?: Fecha): number // cuántos registró; muestra el toast con acción 'Ver' → '/fijos'
```

- [ ] **Step 1: Tests (fallan)** en `recurrentes.test.ts` con `hoy = '2026-12-11'`:
  - fijo `{ automatico: true, dia: 5, desde: '2026-10', automaticoDesde: '2026-11' }` sin pagos → registra `2026-11` (fecha `2026-11-05`) y `2026-12` (fecha `2026-12-05`); no `2026-10`.
  - `dia: 20` → registra `2026-11` y NO `2026-12` (el día no llegó).
  - `dia: 31, automaticoDesde: '2026-02'`, hoy `'2026-03-05'` → fecha `2026-02-28`.
  - `hasta: '2026-11'` → no registra diciembre.
  - `omitidos: ['2026-11']` → salta noviembre, registra diciembre.
  - ya con pago en diciembre → no duplica; correr dos veces → segunda devuelve `registrados: []` y el almacén es igual (`toEqual`).
  - fijo de deuda (`origen: 'deuda'`) automático → registra con `deudaId` y `abonoCapital` como `tildarFijo`.
  - `automatico: false` → nada. El `Pago` creado tiene `automatico: true`.
- [ ] **Step 2: Implementar `registrarAutomaticos`** sobre `tildarFijo` (reusar; añadir parámetro `opciones?: { automatico?: boolean; fecha?: Fecha }` a `tildarFijo` o una variante interna).
- [ ] **Step 3: Acciones.** Tests en `acciones.test.ts`: `destildarFijo` de un pago `automatico: true` añade el mes a `omitidos` (ordenado, sin repetidos); de uno manual no; `tildarFijo` a mano en un mes omitido lo quita de `omitidos`; `editarFijo({ automatico: true, dia: 40 })` falla con `'Elige un día entre 1 y 31'`; activar automático fija `automaticoDesde`.
- [ ] **Step 4: Store + arranque.** Acción `registrarAutomaticos` en el store (usa `hoy()`); llamada en `iniciarAlmacen` tras cargar, en `visibilitychange` (`document.visibilityState === 'visible'`) y al final de `agregarFijo`/`editarFijo` cuando `automatico`. Toast con acción "Ver" (extender `useToasts.mostrar` con `accion?: { texto: string; to: string }` si no existe).
- [ ] **Step 5: UI.** `HojaFijo`: `Toggle` "Registrar solo cada mes" + campo "Día" (`inputMode="numeric"`, 1–31, visible solo con el toggle) + subtítulo "El día N la app lo registra como pagado; puedes deshacerlo". `FilaFijo`: si `pagoDe(fijo, mes)?.automatico` → subtítulo "Registrado solo el 5 dic" (usar `diaYMes` de `HojaMovimiento`, moverla a `lib/fechas.ts` como `formatDiaMes`).
- [ ] **Step 6: Gate + commit.** `git add src/lib/recurrentes.ts src/lib/recurrentes.test.ts src/lib/acciones.ts src/lib/acciones.test.ts src/lib/fechas.ts src/lib/fechas.test.ts src/store/almacen.ts src/store/almacen.test.ts src/store/toasts.ts src/components/ui/Toast.tsx src/main.tsx src/routes/Layout.tsx src/features/fijos/HojaFijo.tsx src/features/fijos/FilaFijo.tsx src/features/movimientos/HojaMovimiento.tsx` → `feat(fijos): fijos que se registran solos con día del mes, aviso y deshacer`

---

### Task 5: Intérprete de voz y categoría sugerida (lib pura)

**Files:**
- Create: `src/lib/voz.ts`, `src/lib/voz.test.ts`, `src/lib/sugerencias.ts`, `src/lib/sugerencias.test.ts`, `src/lib/numerales.ts`, `src/lib/numerales.test.ts`

**Interfaces:**
```ts
// numerales.ts
export function normalizar(texto: string): string // minúsculas, sin tildes (NFD), colapsa espacios, quita signos salvo . , $ dentro de números
export function extraerMonto(texto: string): { monto: number; desde: number; hasta: number } | null // primer monto; cifras o palabras; 'k', 'mil', 'lucas', 'millon(es)', 'y medio'
export function palabrasANumero(palabras: string[]): number | null // 'cuarenta y cinco mil quinientos' → 45500; hasta 999.999.999
// sugerencias.ts
export function sugerirCategoria(texto: string, movimientos: Movimiento[]): string | null
// voz.ts
export type Interpretacion = { tipo: 'gasto' | 'ingreso'; monto: number | null; descripcion: string; categoriaId: string | null; metodoPago: MetodoPago; tarjetaId: string | null; fecha: Fecha; entendido: { monto: boolean; categoria: 'nombre' | 'aprendida' | 'ninguna' } }
export function interpretarFrase(frase: string, ctx: { categorias: Categoria[]; tarjetas: Tarjeta[]; movimientos: Movimiento[]; hoy: Fecha }): Interpretacion
export function resumenInterpretacion(i: Interpretacion, categorias: Categoria[]): string // 'Gasto de $ 40.000 en Comida · Almuerzo · Tarjeta' para la franja
```

- [ ] **Step 1: Tests de numerales (fallan)**: `extraerMonto('40.000')`=40000, `'40,000'`=40000, `'$ 40.000'`=40000, `'40k'`=40000, `'40 mil'`=40000, `'cuarenta mil'`=40000, `'cuarenta y cinco mil quinientos'`=45500, `'un millon doscientos mil'`=1200000, `'dos millones y medio'`=2500000, `'mil quinientos'`=1500, `'15 lucas'`=15000, `'1.5 millones'`=1500000, `'8700,00'`=8700, `'almuerzo'`=null, `'20 mil y 30 mil'`→20000 (gana el primero), `'doscientos'`=200, `'ciento veinte mil'`=120000.
- [ ] **Step 2: Implementar `numerales.ts`.**
- [ ] **Step 3: Tests de sugerencias (fallan)**: movimientos con `descripcion 'Starbucks'` → categoría `'cafe'` 3 veces y `'varios'` 1 → `'cafe'`; `'starbucks centro'` (contiene) → `'cafe'`; sin coincidencias → `null`; empate → la más reciente (`creadoEn`); solo mira los 20 más recientes que coinciden; ingresos no cuentan.
- [ ] **Step 4: Implementar `sugerencias.ts`.**
- [ ] **Step 5: Tests de voz (fallan)**, con categorías `Comida`, `Transporte`, `Varios`, tarjetas `Visa`, `Master`, hoy `'2026-12-11'` (jueves):
  1. `'cuarenta mil en almuerzo con tarjeta'` → gasto, 40000, 'Almuerzo', metodo tc, tarjetaId null, categoria aprendida/ninguna según movimientos, fecha hoy.
  2. `'gaste 25 mil en comida'` → categoriaId Comida (`'nombre'`), descripcion ''.
  3. `'taxi 15 lucas con la visa'` → tc + Visa, 'Taxi'.
  4. `'me pagaron dos millones de nomina'` → ingreso 2000000, 'Nomina'→'Nómina'? (no: sin tildes en entrada; descripcion 'Nomina'), metodo efectivo.
  5. `'ayer 12.500 de transporte en efectivo'` → fecha `'2026-12-10'`, Transporte, efectivo.
  6. `'el lunes pague 80 mil del gimnasio'` → fecha `'2026-12-07'`, 'Gimnasio'.
  7. `'almuerzo'` → monto null, `entendido.monto false`, descripcion 'Almuerzo'.
  8. `'20 mil y 30 mil'` → 20000.
  9. `'mercado 230.000 nequi'` → efectivo, 'Mercado'.
  10. `'cafe con la master 8 mil'` → tc Master, 'Cafe'.
  11. `'ingreso 500 mil freelance'` → ingreso, 'Freelance'.
  12. `'antier 10 mil parqueadero'` → `'2026-12-09'`.
  13. `'CUARENTA MIL EN ALMUERZO'` (mayúsculas) → igual que 1 sin tarjeta.
  14. `'un millón doscientos mil arriendo'` (con tilde) → 1200000, 'Arriendo'.
  15. `'gasto de 5 mil pesos en chicles'` → 5000, 'Chicles'.
  … hasta 25 frases (añadir variantes con `'transferencia'`, `'debito'`, `'credito'`, `'hoy'`, `'el domingo'`, `'un millon'`, `'mil pesos'`, `'3 mil quinientos'`, frase vacía → monto null y descripción '', solo número `'40000'`).
- [ ] **Step 6: Implementar `voz.ts`** siguiendo las 7 reglas del spec §10 en ese orden; `resumenInterpretacion` con `formatCOP`.
- [ ] **Step 7: Gate + commit.** `git add src/lib/numerales.ts src/lib/numerales.test.ts src/lib/sugerencias.ts src/lib/sugerencias.test.ts src/lib/voz.ts src/lib/voz.test.ts` → `feat(voz): intérprete de frases y categoría sugerida`

---

### Task 6: Atajos de iOS (enlace prellenado), Dictar y pantalla de Atajos

**Files:**
- Create: `src/lib/atajo.ts`, `src/lib/atajo.test.ts`, `src/features/ajustes/Atajos.tsx`, `src/features/movimientos/BotonDictar.tsx`, `src/features/movimientos/FranjaOrigen.tsx`
- Modify: `src/routes/RedireccionAtajo.tsx`, `src/features/movimientos/HojaMovimiento.tsx`, `src/features/movimientos/FormularioMovimiento.tsx`, `src/features/movimientos/useFormularioMovimiento.ts` (`formDesdeInterpretacion`), `src/routes/router.tsx` (`ajustes/atajos` página), `src/features/ajustes/Ajustes.tsx` (fila "Atajos de iOS"), `src/vite-env.d.ts` (tipos de `webkitSpeechRecognition` si faltan)

**Interfaces:**
```ts
// lib/atajo.ts
export type ParametrosAtajo = { add: 'gasto' | 'ingreso' | null; voz: string | null; monto: number | null; desc: string; metodo: MetodoPago | null; tarjeta: string | null; fecha: Fecha | null; cat: string | null; lista: string | null; auto: boolean }
export function leerParametros(params: URLSearchParams): ParametrosAtajo // monto acepta '8.700', '8700,00', '8,700.50'→8700 (trunca decimales), negativo o NaN → null
export function aplicarParametros(p: ParametrosAtajo, ctx: { categorias: Categoria[]; tarjetas: Tarjeta[]; movimientos: Movimiento[]; hoy: Fecha }): { interpretacion: Interpretacion; avisos: string[] } // si p.voz → interpretarFrase; si no, prellenado del §9; tarjeta no encontrada → aviso 'No encontré la tarjeta "Amex": elige una'
export const CLAVES_ATAJO = ['add','voz','monto','desc','metodo','tarjeta','fecha','cat','lista','auto'] as const
// useFormularioMovimiento.ts
export function formDesdeInterpretacion(i: Interpretacion, mesSeleccionado: Mes): Form
```

- [ ] **Step 1: Tests de `atajo.ts` (fallan)**: `leerParametros(new URLSearchParams('add=gasto&monto=8.700&desc=Starbucks&metodo=tc&tarjeta=visa&auto=1'))` → monto 8700, auto true; `monto=8700,00` → 8700; `monto=abc` → null; `metodo=x` → null; `fecha=2026-13-01` → null; `aplicarParametros` con `tarjeta 'visa'` y tarjetas `[Visa]` → `tarjetaId` de Visa, `metodoPago 'tc'`; `tarjeta 'amex'` → `tarjetaId null` + aviso; `cat 'comida'` → categoría por nombre; sin `cat` y con historial de 'Starbucks' → sugerida; `voz='cuarenta mil en almuerzo'` → interpretación de Task 5.
- [ ] **Step 2: Implementar `atajo.ts`.**
- [ ] **Step 3: `RedireccionAtajo`**: si hay `add` o `voz` → `<Navigate to={'/nuevo?' + params}>` conservando todas las `CLAVES_ATAJO` y `mes`. Si `lista` → `cambiarLista` por nombre (normalizado) antes de navegar; si no existe → toast `'No existe la lista "X"'` y sigue.
- [ ] **Step 4: `HojaMovimiento`**: al montar en modo `nuevo`, si la URL trae alguna `CLAVES_ATAJO`: calcular `aplicarParametros`, `setSearchParams` quitando esas claves (`replace: true`) **antes** de pintar el formulario (one-shot; un `useRef` evita doble aplicación en StrictMode), formulario inicial = `formDesdeInterpretacion`, `origen = { tipo: 'atajo' | 'voz'; texto: string }` → `FranjaOrigen` arriba del formulario ("Llegó del atajo" / "Entendí: «…»" / "No entendí el monto") y el botón primario dice **Aceptar** cuando `auto` o `voz`. Avisos → toast.
- [ ] **Step 5: `BotonDictar`**: visible solo si `'SpeechRecognition' in window || 'webkitSpeechRecognition' in window`; `BotonRedondo` icono `mic` (44 px) junto al título de la hoja; al tocar → `lang 'es-CO'`, `interimResults true`, `continuous false`; texto en vivo en `FranjaOrigen` ("Escuchando… «cuarenta mil…»"); `onresult` final → `interpretarFrase` → `onInterpretar(i)` (el formulario se rellena, el usuario confirma); `onerror`/`not-allowed` → toast `'No se pudo escuchar. Usa el atajo Dictar de Ajustes'` y el botón se oculta (estado de sesión en `useRef` de módulo). Importar `lib/voz` lazy si el gate de kB lo exige.
- [ ] **Step 6: `Atajos.tsx`** (`/ajustes/atajos`, `Pantalla` con título "Atajos de iOS"): tres `Tarjeta` con pasos numerados (texto del spec §9, con `window.location.origin` en los enlaces) y botón "Copiar enlace" (`navigator.clipboard.writeText`, toast `'Enlace copiado'`). Fila en Ajustes → Datos: "Atajos de iOS · Apple Pay, dictado y gasto rápido".
- [ ] **Step 7: Gate + commit.** `git add src/lib/atajo.ts src/lib/atajo.test.ts src/routes/RedireccionAtajo.tsx src/features/movimientos/HojaMovimiento.tsx src/features/movimientos/FormularioMovimiento.tsx src/features/movimientos/useFormularioMovimiento.ts src/features/movimientos/useFormularioMovimiento.test.ts src/features/movimientos/BotonDictar.tsx src/features/movimientos/FranjaOrigen.tsx src/features/ajustes/Atajos.tsx src/features/ajustes/Ajustes.tsx src/routes/router.tsx src/vite-env.d.ts` → `feat(atajos): enlace prellenado (Apple Pay), dictado por voz y guía de atajos`

---

### Task 7: Limpieza diferida, versión 2.3.0 y gate final

**Files:**
- Modify: `src/features/categorias/Categorias.tsx` (▲ ▼ en edición → `reordenarCategorias`), `src/components/BarraInferior.tsx` (`+` conserva `?cat` y `?filtro`), `src/features/inicio/Inicio.tsx` (una sola categoría), `src/lib/iconos.ts` (`ETIQUETA_ICONO` en español + uso en `aria-label`), `src/lib/dinero.ts` (`formatConSigno(n): string` → `'+ $ 1.000'` / `'− $ 1.000'`) y sus usos, `src/features/presupuestos/PanelTarjetas.tsx` ("Pagada el…" en mes nuevo con pago antiguo; Deshacer con conteo), `package.json` (`2.3.0`), `src/features/ajustes/Ajustes.tsx` (versión en Acerca de si la lee de `package.json`)
- Test: `src/lib/dinero.test.ts`, `src/lib/acciones.test.ts` (reordenar: subir la primera no hace nada; bajar la última no hace nada)

- [ ] **Step 1:** Tests de `formatConSigno` y de reorden (fallan) → implementar.
- [ ] **Step 2:** Los 6 ajustes de UI de la lista de arriba (uno a uno, sin refactors).
- [ ] **Step 3:** `package.json` → `"version": "2.3.0"`.
- [ ] **Step 4: Gate completo** con exit codes reales: `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`; anotar kB gzip del chunk inicial (meta ≤ 135).
- [ ] **Step 5: Commit.** `git add` de los archivos listados → `chore(v2.3): limpieza diferida, reordenar categorías, versión 2.3.0`

---

### Task 8: "Pegar del atajo" (camino por portapapeles para la app instalada)

> Añadida el 2026-12-11 por ruling del controlador tras la revisión final: en iOS, la acción "Abrir URL" de un atajo abre Safari, y la app instalada en la pantalla de inicio tiene su propio almacén. El enlace solo sirve si se usa la app desde Safari. Para la app instalada, el atajo copia el enlace al portapapeles y el usuario toca "Pegar" en la app.

**Files:**
- Modify: `src/lib/atajo.ts`, `src/lib/atajo.test.ts`, `src/features/movimientos/HojaMovimiento.tsx`, `src/features/inicio/Inicio.tsx` (o `CabeceraMes` vía `BotonRedondo` a la derecha), `src/features/ajustes/Atajos.tsx`, `src/lib/iconos.ts` (re-export `ClipboardPaste`)
- Create: `src/components/BotonPegar.tsx`

**Interfaces:**
```ts
// lib/atajo.ts
export function leerDesdeTexto(texto: string): ParametrosAtajo | null
// (a) URL completa o relativa con alguna CLAVES_ATAJO → leerParametros(sus search params); (b) una frase cruda (sin add= ni voz=) con monto detectable por extraerMonto → { ...vacío, voz: texto, auto: true }; (c) lo demás → null. Recorta espacios; acepta texto con saltos de línea (toma la primera línea no vacía).
// components/BotonPegar.tsx
export default function BotonPegar(props: { className?: string }): JSX.Element // BotonRedondo icono ClipboardPaste, aria-label "Pegar del atajo"; al tocar: navigator.clipboard.readText() → leerDesdeTexto → navigate('/nuevo?' + params (+ mes actual)) ; null → toast 'El portapapeles no trae un gasto'; readText falla → toast 'No pude leer el portapapeles. Pégalo en la descripción'. Sin navigator.clipboard.readText → el botón no se pinta.
```

- [ ] **Step 1: Tests de `leerDesdeTexto` (fallan):** `'https://dominio/?add=gasto&monto=8700&desc=Starbucks&metodo=tc&tarjeta=Visa&auto=1'` → `add 'gasto'`, `monto 8700`, `desc 'Starbucks'`, `metodo 'tc'`, `tarjeta 'Visa'`, `auto true`; `'?add=gasto&monto=8.700'` → `monto 8700`; `'/nuevo?voz=cuarenta%20mil%20en%20almuerzo'` → `voz 'cuarenta mil en almuerzo'`; `'cuarenta mil en almuerzo con tarjeta'` → `voz` igual al texto, `auto true`; `'hola que tal'` → null; `''` → null; `'  https://dominio/?add=ingreso&monto=500000 \n'` → `add 'ingreso'`.
- [ ] **Step 2: Implementar `leerDesdeTexto`** reusando `leerParametros` y `extraerMonto` (import desde `numerales.ts`; `atajo.ts` ya es lazy).
- [ ] **Step 3: `BotonPegar`** y su uso: en `HojaMovimiento` (modo nuevo, junto al título, al lado de Dictar) y en la cabecera de Inicio (a la derecha, `BotonRedondo` 44 px). El flujo posterior es exactamente el del enlace (`FranjaOrigen` "Llegó del atajo"/"Entendí…", botón Aceptar, consumo único).
- [ ] **Step 4: `Atajos.tsx`:** en los bloques de Apple Pay y Dictar, añadir el paso "Copiar al portapapeles" (acción de Atajos "Copiar al portapapeles" con el mismo texto) ANTES de "Abrir URL", y la nota: "Si usas la app instalada, abre la app y toca Pegar: el gasto llega listo para aceptar." Conservar el aviso sobre Safari.
- [ ] **Step 5: Gate** (`typecheck`, `lint`, `npx vitest run --maxWorkers=2`, `build`; gzip: `BotonPegar` en el chunk inicial debe pesar < 0,5 kB; `leerDesdeTexto` va en `atajo.ts` lazy) y **commit**: `git add src/lib/atajo.ts src/lib/atajo.test.ts src/components/BotonPegar.tsx src/features/movimientos/HojaMovimiento.tsx src/features/inicio/Inicio.tsx src/components/ui/CabeceraMes.tsx src/features/ajustes/Atajos.tsx src/lib/iconos.ts` → `feat(atajos): Pegar del atajo para la app instalada`

---

## Después de las tareas (orquestador)

1. Revisión final de rama (modelo más capaz) + ola única de fixes + re-review.
2. Smoke en navegador (Vite local, 390 px) con los pasos del spec §14; capturas en `.superpowers/sdd/<plan>/smoke-*.png`.
3. `git push -u origin v2-3`; PR con base `v2-2` (cuerpo: qué cambia, datos/migración, verificación, lo que Andrés debe probar en el iPhone: automatización de Apple Pay y dictado).
4. Jarvis: `Proyectos/personal-brain/finanzas-cop/{README,conversaciones}.md` y `PENDIENTES.md`.
