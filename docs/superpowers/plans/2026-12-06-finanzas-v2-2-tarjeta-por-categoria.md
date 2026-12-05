# FinanzasCOP v2.2 — Efectivo y Tarjeta por categoría; pagar = marcar — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que cada compra con tarjeta cuente una sola vez (en su categoría, el día de la compra) y pagar la tarjeta sea solo marcar, a partir de un mes de corte; los meses anteriores quedan exactamente como están (régimen v2.1.1, etiqueta "Antiguo").

**Architecture:** Almacén v4 (`pagosTarjeta`, `corteTarjeta`) con migración v3 → v4 que no toca ningún movimiento. Un solo predicado `esMesAntiguo(corte, mes)` decide el régimen por el `mes` del movimiento; lo usan `totalesMes`, `pagarTarjeta`, el reporte y el panel Tarjetas. La franja clara y los selectores de "pendiente" desaparecen; entran `gastadoPorCategoriaYMetodo` y los selectores de tarjetas sin pagar que alimentan el aviso.

**Tech Stack:** React 19 + TypeScript strict, zustand, Vite, Vitest (`npm run test`), Tailwind con tokens de DESIGN.md (`text-text-2`, `text-alert`), sin emojis. Comandos reales: `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`.

**Spec:** `docs/superpowers/specs/2026-12-06-finanzas-v2-2-tarjeta-por-categoria-design.md`

## Global Constraints

- `VERSION_ALMACEN = 4`; copia íntegra del v3 en `fc_v2_respaldo_v4` antes de migrar (no se pisa si existe).
- La migración v3 → v4 **no convierte, borra ni mueve ningún movimiento**: solo añade `pagosTarjeta: []` y `corteTarjeta`.
- `corteTarjeta = max(mesActual(ahora), sumarMeses(max(liquidaTarjeta), 1))`; sin pagos previos, `mesActual(ahora)`.
- Régimen por `m.mes`, nunca por la fecha de hoy: `esMesAntiguo(corte, mes) = compararMes(mes, corte) < 0`.
- Mes antiguo: `totalesMes` excluye compras con tarjeta e incluye pagos (igual que hoy); `pagarTarjeta` crea el movimiento en Deuda con `liquidaTarjeta` (igual que hoy). Mes nuevo: `totalesMes` suma todos los gastos; `pagarTarjeta` crea un `PagoTarjeta` y no crea movimiento.
- `gastadoPorCategoria` no cambia (ya incluye compras con tarjeta y excluye pagos). `avisosDisparados` no se toca.
- Textos exactos del aviso: `Sin pagar: Visa, Master` (nombres en el orden de `almacen.tarjetas`, en `text-alert`) / `Tarjetas pagadas` (`text-text-2`) / nada sin compras con tarjeta. Etiqueta de los pagos antiguos: `Antiguo`.
- Rama `v2-2`. `git add` por ruta explícita, nunca `-A` ni `.`. Cada tarea termina con `npm run typecheck`, `npm run lint`, `npm run test` en verde con exit codes reales (`cmd > log 2>&1; echo EXIT=$?`).
- Dinero en pesos enteros; fechas locales (`lib/fechas.ts`), nunca `toISOString` para fechas de calendario. Nada de datos reales de Andrés en fixtures versionados.

## Review Focus

1. Un pago antiguo hecho después de migrar (pagar la Visa de noviembre el 10 de diciembre, corte `2026-12`): el movimiento queda en Deuda exactamente como hoy, con `fecha '2026-12-10'`, `mes = '2026-11'` y `liquidaTarjeta = '2026-11'`; cuenta en el total de noviembre (régimen antiguo) y no en el de diciembre. (Test en Task 3; corregido en ejecución: la primera versión decía `mes = '2026-12'`.)
2. Dos pagos de la misma tarjeta en un mes nuevo (compra registrada después de pagar): el segundo marca solo la compra nueva; `deshacerPagoTarjeta` del segundo deja la primera marcada. (Task 3.)
3. Un almacén v3 que ya tiene un pago del mes actual (Andrés pagó la tarjeta de diciembre antes de actualizar): el corte pasa a `2027-01` y diciembre sigue siendo antiguo; nada se duplica. (Task 1.)
4. Borrar una tarjeta con marcas: sus `PagoTarjeta` desaparecen y las compras quedan `pagadoCon = null` y `tarjetaId = null` (grupo "Sin tarjeta"), sin referencias colgando. (Task 3.)
5. Importar un JSON exportado por la app en v3 después de actualizar: entra como v4 con `corteTarjeta` calculado y `pagosTarjeta: []`; un JSON v4 entra tal cual; un v4 con `corteTarjeta` inválido no rompe (se recalcula). (Task 1.)

---

### Task 1: Almacén v4 — tipos, migración v3 → v4, persistencia, importar/exportar, store

**Files:**
- Modify: `src/lib/tipos.ts` (añadir `PagoTarjeta`, campos de `Almacen`, `VERSION_ALMACEN`, `almacenVacio(ahora)`)
- Modify: `src/lib/migracion.ts` (`AlmacenV3`, `esAlmacenV3`, `calcularCorteTarjeta`, `migrarV3aV4`, `migrarCompleto`)
- Modify: `src/store/persistencia.ts` (`CLAVE_RESPALDO_V4`, `leerV2` con v2 y v3, `cargarInicial`, `borrarTodo`)
- Modify: `src/lib/exportar.ts` (`validarAlmacenV3` → acepta v3 y v4, origen `'v4'`)
- Modify: `src/features/ajustes/ImportarRespaldo.tsx` (tipo `Pendiente.origen`)
- Modify: `src/store/almacen.ts` (`CAMPOS_DATOS`, `almacenActual`)
- Modify: `src/features/reportes/Reportes.tsx` (selectores de `pagosTarjeta` y `corteTarjeta` para `almacenActual`)
- Modify: `test/fixtures/README.md` (nota de `real/`), `.gitignore` (`test/fixtures/real/`)
- Test: `src/lib/migracion.test.ts`, `src/store/persistencia.test.ts`, `src/lib/exportar.test.ts`, `src/lib/categorias.test.ts`

**Interfaces:**
- Produces (`src/lib/tipos.ts`):
  ```ts
  export interface PagoTarjeta { id: string; tarjetaId: string; mes: Mes; fecha: Fecha }
  export const VERSION_ALMACEN = 4 as const
  export interface Almacen { /* igual */ pagosTarjeta: PagoTarjeta[]; corteTarjeta: Mes }
  export function almacenVacio(ahora: Date = new Date()): Almacen // corteTarjeta = mesActual(ahora), pagosTarjeta = []
  ```
- Produces (`src/lib/migracion.ts`):
  ```ts
  export type AlmacenV3 = Omit<Almacen, 'version' | 'pagosTarjeta' | 'corteTarjeta'> & { version: 3 }
  export function esAlmacenV3(x: unknown): x is AlmacenV3 // version === 3, config objeto, arrays movimientos/fijos/deudas/metas/tarjetas/categorias (mismo patrón que esAlmacenV2)
  export function calcularCorteTarjeta(movimientos: Pick<Movimiento, 'liquidaTarjeta'>[], ahora: Date): Mes
  export function migrarV3aV4(a: AlmacenV3, ahora: Date): Almacen
  export function migrarV2aV3(a: AlmacenV2, avisos: string[]): AlmacenV3 // misma función, tipo de retorno explícito
  export function migrarCompleto(datos: DatosV1, ahora: Date, avisos?: string[]): Almacen // v1 → v2 → v3 → v4
  ```
- Produces (`src/store/persistencia.ts`): `export const CLAVE_RESPALDO_V4 = 'fc_v2_respaldo_v4'`; `cargarInicial(storage, ahora)` devuelve siempre un v4; `borrarTodo(storage, ahora = new Date())`.
- Produces (`src/lib/exportar.ts`): `Importacion.origen: 'v1' | 'v2' | 'v3' | 'v4'`.

- [ ] **Step 1: Tests de la migración (RED)**

En `src/lib/migracion.test.ts`, con `const DIC = new Date(2026, 11, 6, 10, 0)` (mes actual `2026-12`):

```ts
describe('calcularCorteTarjeta', () => {
  it.each([
    [[], '2026-12'],
    [[{ liquidaTarjeta: '2026-10' }, { liquidaTarjeta: null }], '2026-12'],
    [[{ liquidaTarjeta: '2026-11' }], '2026-12'],
    [[{ liquidaTarjeta: '2026-12' }], '2027-01'],
    [[{ liquidaTarjeta: '2027-02' }, { liquidaTarjeta: '2026-12' }], '2027-03'],
  ])('%j → %s', (movs, esperado) => {
    expect(calcularCorteTarjeta(movs, DIC)).toBe(esperado)
  })
})

describe('migrarV3aV4', () => {
  it('añade pagosTarjeta vacío y corteTarjeta sin tocar ningún movimiento', () => {
    const v3 = migrarV2aV3(migrarDesdeV1(mezclada, AHORA), []) // trae un pago con liquidaTarjeta '2026-10'
    const v4 = migrarV3aV4(v3, DIC)
    expect(v4.version).toBe(4)
    expect(v4.pagosTarjeta).toEqual([])
    expect(v4.corteTarjeta).toBe('2026-12')
    expect(v4.movimientos).toStrictEqual(v3.movimientos)
    expect(v4.fijos).toStrictEqual(v3.fijos)
    expect(v4.avisosDisparados).toStrictEqual(v3.avisosDisparados)
  })
  it('migrarCompleto termina en v4', () => {
    expect(migrarCompleto(mezclada, AHORA).version).toBe(4)
  })
  it('esAlmacenV3 reconoce un v3 y rechaza un v4 y un v2', () => {
    const v3 = migrarV2aV3(migrarDesdeV1(mezclada, AHORA), [])
    expect(esAlmacenV3(v3)).toBe(true)
    expect(esAlmacenV3(migrarV3aV4(v3, DIC))).toBe(false)
    expect(esAlmacenV3(migrarDesdeV1(mezclada, AHORA))).toBe(false)
  })
})
```

Ajustar las aserciones existentes que esperan `version: 3` de `migrarCompleto` (ahora 4). En `src/lib/categorias.test.ts` (~línea 163): `VERSION_ALMACEN` es 4 y `a.version` es 4; añadir `expect(almacenVacio(new Date(2026, 11, 6)).corteTarjeta).toBe('2026-12')` y `expect(a.pagosTarjeta).toEqual([])`.

- [ ] **Step 2: Correr y ver fallar**

`npx vitest run src/lib/migracion.test.ts src/lib/categorias.test.ts > /tmp/t1a.log 2>&1; echo EXIT=$?` → EXIT=1 (funciones inexistentes / versión 3).

- [ ] **Step 3: Implementar tipos y migración**

`tipos.ts`: `PagoTarjeta`, campos, `VERSION_ALMACEN = 4`, `almacenVacio(ahora = new Date())` con `corteTarjeta: mesActual(ahora)` y `pagosTarjeta: []` (importar `mesActual` de `./fechas`; `fechas.ts` no importa `tipos`, no hay ciclo). Actualizar el comentario de cabecera ("Tipos del almacén v4"). `migracion.ts`: `AlmacenV3`, `esAlmacenV3`, `calcularCorteTarjeta`, `migrarV3aV4` (`{ ...a, version: 4, pagosTarjeta: [], corteTarjeta }`), tipo de retorno de `migrarV2aV3` → `AlmacenV3`, `migrarCompleto` encadena.

- [ ] **Step 4: Tests de persistencia (RED)**

En `src/store/persistencia.test.ts` (su `AHORA` es 2026-11-27 → mes actual `2026-11`):

```ts
describe('cargarInicial: fc_v2 en versión 3', () => {
  const crudoV3 = (): string =>
    JSON.stringify(migrarV2aV3(migrarDesdeV1({ fc_transacciones: TX_V1 }, AHORA), []))
  it('migra a v4, guarda copia íntegra en fc_v2_respaldo_v4 y reescribe fc_v2 en v4', () => {
    // CLAVE_RESPALDO_V4 === 'fc_v2_respaldo_v4'; r.origen 'v2'; r.almacen.version 4; corteTarjeta '2026-11';
    // pagosTarjeta []; movimientos idénticos a los del v3; s.getItem(CLAVE_RESPALDO_V4) === crudo;
    // fc_v2 escrito toEqual r.almacen; s.getItem(CLAVE_RESPALDO_V3) === null (no era un v2); sin fc_v2_corrupto
  })
  it('no pisa una copia fc_v2_respaldo_v4 que ya existe', () => { /* igual que el caso v3 existente */ })
  it('segunda carga: lee el v4 ya escrito y no vuelve a escribir', () => { /* s.escrituras === [] */ })
  it('sin espacio (QuotaExceededError) → sigue con el v4 en memoria y avisa una sola vez', () => {
    /* storageQueFallaEn(CLAVE_RESPALDO_V4, CLAVE_V2); avisos === [MENSAJE_SIN_COPIA_MIGRACION] */
  })
  it('un fc_v2 con version 5 es corrupto: se copia a fc_v2_corrupto y se empieza vacío', () => { ... })
})
```

En el describe existente "fc_v2 en versión 2": el resultado ahora es `version 4`, `fc_v2_respaldo_v3` guarda el crudo v2 y `fc_v2_respaldo_v4` **no** se escribe (nunca hubo un v3 guardado). Donde un test espere `version: 3` del almacén cargado, pasa a 4.

- [ ] **Step 5: Implementar persistencia**

`leerV2(storage, avisos, ahora)`: v2 → copia a `CLAVE_RESPALDO_V3` si no hay, `migrarV3aV4(migrarV2aV3(valor, avisos), ahora)`, reescribe; v3 (`esAlmacenV3`) → copia a `CLAVE_RESPALDO_V4` si no hay, `migrarV3aV4`, reescribe (misma gestión de `escrito` y `MENSAJE_SIN_COPIA_MIGRACION`); `version !== VERSION_ALMACEN` → corrupto. `cargarInicial` pasa `ahora` a `leerV2` y usa `almacenVacio(ahora)`; `borrarTodo(storage, ahora = new Date())` usa `almacenVacio(ahora)`. Actualizar el comentario de cabecera (almacén v4 en la clave `fc_v2`) y el de `CLAVE_RESPALDO_V3`/`V4`.

- [ ] **Step 6: Tests de exportar/importar (RED)**

En `src/lib/exportar.test.ts` (su `AHORA` es 2026-11-27):

```ts
it('exportarJSON incluye pagosTarjeta y corteTarjeta', ...)      // JSON.parse(contenido).corteTarjeta === a.corteTarjeta; pagosTarjeta []
it('importar un JSON v3 → origen v3, version 4, corteTarjeta "2026-11" y pagosTarjeta []', ...)
   // construir el v3: const { pagosTarjeta, corteTarjeta, ...resto } = almacenConDatos(); JSON.stringify({ ...resto, version: 3 })
it('importar un JSON v4 → origen v4 y almacén igual al exportado (sin exportadoEn)', ...)
it('un v4 con corteTarjeta inválido o sin pagosTarjeta se normaliza: corte recalculado con `ahora`, pagosTarjeta []', ...)
it('version 5 → "Este archivo es de una versión más nueva de la app"', ...)
```

Los tests actuales del v3 hecho a mano (categorías repuestas, reasignados a Varios) se conservan con `version: 3` y siguen entrando como `origen: 'v3'`.

- [ ] **Step 7: Implementar exportar**

Renombrar `validarAlmacenV3` → `validarAlmacenV3oV4(x, ahora): { almacen: Almacen; avisos: string[]; origen: 'v3' | 'v4' } | null`: acepta `x.version === 3 || x.version === 4`; valida `MIEMBROS_ARRAY` como hoy; construye el almacén como hoy; si `version === 3` → `migrarV3aV4(almacenComoV3, ahora)`; si `version === 4` → `pagosTarjeta` = el array si es array de objetos con `id`, `tarjetaId`, `mes`, `fecha` strings (si no, `[]`) y `corteTarjeta` = el valor si `esMesValido`, si no `calcularCorteTarjeta(movimientos, ahora)`. `interpretarImportacion` devuelve `origen` del validador. `Importacion.origen` añade `'v4'`; en `ImportarRespaldo.tsx` `Pendiente.origen` pasa a `Extract<Importacion, { ok: true }>['origen']`. `exportarCSV` no cambia.

- [ ] **Step 8: Store y fixtures**

`CAMPOS_DATOS` y `almacenActual` incluyen `pagosTarjeta` y `corteTarjeta`. En `Reportes.tsx`, dos selectores más (`useAlmacen((s) => s.pagosTarjeta)`, `useAlmacen((s) => s.corteTarjeta)`), pasarlos a `almacenActual` y al array de deps del `useMemo`. `.gitignore`: añadir `test/fixtures/real/`. `test/fixtures/README.md`: párrafo final: "`real/` (en `.gitignore`): respaldos JSON reales exportados por la app, para `src/lib/migracion-real.test.ts`; nunca se versionan."

- [ ] **Step 9: Verificar**

```
npm run typecheck > /tmp/t1-tsc.log 2>&1; echo EXIT=$?
npm run lint > /tmp/t1-lint.log 2>&1; echo EXIT=$?
npm run test > /tmp/t1-test.log 2>&1; echo EXIT=$?
```
Los tres EXIT=0. Si algún test del store compara el estado completo con `almacenVacio()`, el `corteTarjeta` depende del reloj: usar `almacenVacio(AHORA)` o `expect.objectContaining`.

- [ ] **Step 10: Commit**

```bash
git add src/lib/tipos.ts src/lib/migracion.ts src/lib/migracion.test.ts src/lib/categorias.test.ts src/store/persistencia.ts src/store/persistencia.test.ts src/lib/exportar.ts src/lib/exportar.test.ts src/features/ajustes/ImportarRespaldo.tsx src/store/almacen.ts src/features/reportes/Reportes.tsx test/fixtures/README.md .gitignore
git commit -m "feat(almacen): v4 con pagosTarjeta y corteTarjeta; migración v3→v4 sin tocar movimientos"
```

---

### Task 2: Selectores por régimen y fin de la franja

**Files:**
- Modify: `src/lib/selectores.ts`
- Modify: `src/features/presupuestos/Tarro.tsx`, `src/features/presupuestos/ColumnaPlana.tsx`, `src/features/presupuestos/GraficaPresupuestos.tsx` (quitar `alturaPendiente`)
- Modify: `src/features/gastos/Gastos.tsx`, `src/features/inicio/Inicio.tsx` (quitar `pendiente`, la línea "De esto…" y pasar `corteTarjeta`)
- Modify: `src/features/metas/PlanMetas.tsx`, `src/features/reportes/Graficas.tsx`, `src/lib/reporte.ts` (pasar el corte a `totalesMes`), `src/features/gastos/PanelTarjetas.tsx` (pasar `pagosTarjeta`)
- Test: `src/lib/selectores.test.ts`

**Interfaces:**
- Consumes: `Almacen.corteTarjeta`, `Almacen.pagosTarjeta`, `PagoTarjeta` (Task 1).
- Produces (`src/lib/selectores.ts`):
  ```ts
  export function esMesAntiguo(corte: Mes, mes: Mes): boolean // compararMes(mes, corte) < 0
  export function totalesMes(movs: Movimiento[], mes: Mes, corte: Mes): { ingresos: number; gastos: number; saldo: number }
  export function gastadoPorCategoriaYMetodo(movs: Movimiento[], mes: Mes, categorias: Categoria[]): Record<string, { efectivo: number; tarjeta: number }>
  export function tarjetasConCompras(movs: Movimiento[], tarjetas: Tarjeta[], mes: Mes): Tarjeta[]
  export function tarjetasSinPagar(movs: Movimiento[], tarjetas: Tarjeta[], mes: Mes): Tarjeta[]
  export function tarjetasSinPagarPorCategoria(movs: Movimiento[], tarjetas: Tarjeta[], mes: Mes, categorias: Categoria[]): Record<string, Tarjeta[]>
  export interface GrupoTarjeta { /* igual */ pagos: PagoTarjeta[] } // de esa tarjeta y mes, en el orden del array
  export function itemsTarjetaDelMes(movs: Movimiento[], tarjetas: Tarjeta[], mes: Mes, pagosTarjeta: PagoTarjeta[]): GrupoTarjeta[]
  ```
  Se eliminan `pendienteTarjetaPorCategoria`, `resumenPendienteTarjeta`, `ColumnaGrafica.pendiente`, `ColumnaGrafica.alturaPendiente`, `fraccionPendiente` y la opción `pendiente` de `datosGrafica`. Las tres funciones de tarjetas devuelven `Tarjeta[]` en el orden de `tarjetas` e ignoran compras con `tarjetaId` null o desconocido.

- [ ] **Step 1: Tests (RED)** en `selectores.test.ts`

```ts
describe('totalesMes por régimen (corte 2026-12)', () => {
  const movs = [
    mov({ mes: '2026-11', monto: 100, metodoPago: 'tc', tarjetaId: 't1' }),
    mov({ mes: '2026-11', monto: 50 }),
    mov({ mes: '2026-12', fecha: '2026-12-03', monto: 300, metodoPago: 'tc', tarjetaId: 't1' }),
    mov({ mes: '2026-12', fecha: '2026-12-03', monto: 20 }),
    mov({ mes: '2026-12', fecha: '2026-12-10', monto: 100, categoriaId: 'deuda', tarjetaId: 't1', liquidaTarjeta: '2026-11' }),
    mov({ mes: '2026-12', fecha: '2026-12-01', tipo: 'ingreso', categoriaId: null, monto: 1000 }),
  ]
  it('noviembre (antiguo): excluye la compra con tarjeta', () => {
    expect(totalesMes(movs, '2026-11', '2026-12').gastos).toBe(50)
  })
  it('diciembre (nuevo): suma compras con tarjeta y el pago antiguo con fecha en diciembre', () => {
    expect(totalesMes(movs, '2026-12', '2026-12')).toEqual({ ingresos: 1000, gastos: 420, saldo: 580 })
  })
  it('esMesAntiguo', () => {
    expect(esMesAntiguo('2026-12', '2026-11')).toBe(true)
    expect(esMesAntiguo('2026-12', '2026-12')).toBe(false)
    expect(esMesAntiguo('2026-12', '2027-01')).toBe(false)
  })
})
describe('gastadoPorCategoriaYMetodo', () => {
  it('parte efectivo/tarjeta por categoría, excluye pagos antiguos e ignora ingresos', () => {
    // varios: efectivo 50 + tarjeta 100; deuda: { efectivo: 0, tarjeta: 0 } aunque haya un pago con liquidaTarjeta en deuda;
    // una clave por categoría; efectivo + tarjeta === gastadoPorCategoria para cada id
  })
})
describe('tarjetas del mes', () => {
  // tarjetas = [Visa t1, Master t2, Amex t3]; compras de 2026-11: t1 pendiente (varios), t2 pagada 'v1' (casa), t3 sin compras,
  // una compra pendiente con tarjetaId null y otra con tarjetaId 'borrada'
  it('tarjetasConCompras → [Visa, Master] en el orden de tarjetas', ...)
  it('tarjetasSinPagar → [Visa]; ignora tarjetaId null o desconocido', ...)
  it('tarjetasSinPagarPorCategoria → varios: [Visa], casa: [], ahorro: [], deuda: []', ...)
  it('sin compras con tarjeta → [] en las tres', ...)
})
describe('itemsTarjetaDelMes con pagosTarjeta', () => {
  it('pagos del grupo: solo los de esa tarjeta y mes, en el orden del array; el grupo "Sin tarjeta" no tiene pagos', ...)
})
```
Borrar los describes de `pendienteTarjetaPorCategoria` y `resumenPendienteTarjeta`, y las aserciones de `pendiente`/`alturaPendiente` en los tests de `datosGrafica`. Las llamadas existentes a `totalesMes` e `itemsTarjetaDelMes` reciben el argumento nuevo (`'2026-12'` como corte donde el comportamiento esperado era el antiguo para `2026-11`; `[]` como pagos).

- [ ] **Step 2: Correr y ver fallar** — `npx vitest run src/lib/selectores.test.ts > /tmp/t2a.log 2>&1; echo EXIT=$?` → EXIT=1.

- [ ] **Step 3: Implementar selectores** según Interfaces. `totalesMes`: `gastos = suma(delMes.filter((m) => m.tipo === 'gasto' && (!esMesAntiguo(corte, mes) || !esItemTarjeta(m))))`. Actualizar los comentarios de `totalesMes` (los dos regímenes) y `gastadoPorCategoria`.

- [ ] **Step 4: Call sites y franja.** `Tarro.tsx`, `ColumnaPlana.tsx`, `GraficaPresupuestos.tsx`: quitar la prop `alturaPendiente`, el bloque de la franja y su comentario v2.1.1. `Gastos.tsx` e `Inicio.tsx`: quitar `pendiente`, `totalPendiente`, el `<p>` "De esto, … en tarjeta sin pagar" y los imports que queden sin uso (`CreditCard` en Inicio; en Gastos lo sigue usando el botón Tarjetas); `const corteTarjeta = useAlmacen((s) => s.corteTarjeta)` y `totalesMes(movimientos, mes, corteTarjeta)`. `PlanMetas.tsx` igual; `Graficas.tsx` usa `almacen.corteTarjeta`; `reporte.ts` usa `a.corteTarjeta`. `PanelTarjetas.tsx`: `const pagosTarjeta = useAlmacen((s) => s.pagosTarjeta)` y `itemsTarjetaDelMes(movimientos, tarjetas, mes, pagosTarjeta)`.

- [ ] **Step 5: Verificar** — typecheck, lint, test EXIT=0 (logs `/tmp/t2-*.log`) y `npm run build > /tmp/t2-build.log 2>&1; echo EXIT=$?` → 0.

- [ ] **Step 6: Commit**

```bash
git add src/lib/selectores.ts src/lib/selectores.test.ts src/features/presupuestos/Tarro.tsx src/features/presupuestos/ColumnaPlana.tsx src/features/presupuestos/GraficaPresupuestos.tsx src/features/gastos/Gastos.tsx src/features/inicio/Inicio.tsx src/features/metas/PlanMetas.tsx src/features/reportes/Graficas.tsx src/lib/reporte.ts src/features/gastos/PanelTarjetas.tsx
git commit -m "feat(selectores): totalesMes por régimen, gastado por método, tarjetas sin pagar; fuera la franja"
```

---

### Task 3: Acciones — pagar por régimen, deshacer, borrar tarjeta con marcas — y store

**Files:**
- Modify: `src/lib/acciones.ts` (`pagarTarjeta`, `deshacerPagoTarjeta`, `eliminarTarjeta`)
- Modify: `src/store/almacen.ts` (tipo de `pagarTarjeta`, `deshacerPagoTarjeta`)
- Test: `src/lib/acciones.test.ts`, `src/store/almacen.test.ts`

**Interfaces:**
- Consumes: `esMesAntiguo` (Task 2), `PagoTarjeta` (Task 1).
- Produces (`src/lib/acciones.ts`):
  ```ts
  export interface ResultadoPagoTarjeta { almacen: Almacen; movimiento: Movimiento | null; pago: PagoTarjeta | null } // exactamente uno no nulo
  export function pagarTarjeta(a: Almacen, tarjetaId: string, mes: Mes, ctx?: Ctx): ResultadoPagoTarjeta
  export function deshacerPagoTarjeta(a: Almacen, pagoId: string): Almacen // ErrorAccion 'No se encontró el pago' si no existe
  ```
- Produces (`src/store/almacen.ts`): `pagarTarjeta(tarjetaId: string, mes: Mes, ctx?: Ctx): ResultadoPagoTarjeta | undefined` (declarado explícito en `AccionesAlmacen`, fuera del mapeo `SinAlmacen`, y `'pagarTarjeta'` sale de `NombreAccion`); `deshacerPagoTarjeta(pagoId: string): void` (entra en `NombreAccion`, cableado con `ejecutar`).

- [ ] **Step 1: Tests (RED)** en `acciones.test.ts`. El helper `conPendientes()` arma compras `i1`, `j1` de `'2026-11'` con `t1`; `AHORA` es 2026-11-27. Dar a `conPendientes` un parámetro `corteTarjeta = '2026-12'` (noviembre antiguo, comportamiento de hoy) y usar `'2026-11'` para el régimen nuevo:

```ts
it('mes antiguo: pagarTarjeta crea el movimiento en Deuda como antes y pago === null', ...)
   // el test existente completo + expect(pago).toBeNull()
it('mes nuevo: pagarTarjeta crea la marca y no crea movimiento', () => {
  const { almacen, movimiento, pago } = inmutable(conPendientes('2026-11'), (x) => pagarTarjeta(x, 't1', '2026-11', crearCtx(AHORA, 'p')))
  expect(movimiento).toBeNull()
  expect(pago).toStrictEqual({ id: 'p1', tarjetaId: 't1', mes: '2026-11', fecha: '2026-11-27' })
  expect(almacen.pagosTarjeta).toStrictEqual([pago])
  expect(almacen.movimientos).toHaveLength(2)
  expect(almacen.movimientos.map((m) => m.pagadoCon)).toStrictEqual(['p1', 'p1'])
})
it('mes nuevo sin pendientes → ErrorAccion', ...)
it('mes nuevo: segundo pago marca solo la compra posterior; deshacer el segundo deja la primera marcada', ...)
it('deshacerPagoTarjeta borra la marca y vuelve a pendientes; id desconocido → ErrorAccion', ...)
it('un item marcado por un PagoTarjeta no se puede borrar ni cambiar monto/mes/tarjeta (mismos mensajes de hoy)', ...)
it('eliminarTarjeta borra sus pagosTarjeta y deja pagadoCon null y tarjetaId null en sus compras', ...)
it('pago antiguo hecho en un mes nuevo: corte 2026-12, pagar noviembre con ctx del 2026-12-10 → movimiento mes "2026-11", fecha "2026-12-10", liquidaTarjeta "2026-11"; cuenta en totalesMes de noviembre y no en el de diciembre', ...)
```
Los tests existentes que desestructuran `{ almacen, movimiento }` y usan `movimiento.monto` necesitan `expect(movimiento).not.toBeNull()` antes (o `movimiento!`).

En `almacen.test.ts`: en un mes nuevo `pagarTarjeta` del store devuelve `{ movimiento: null, pago }` y `fc_v2` guarda `pagosTarjeta` con esa marca; `deshacerPagoTarjeta` vuelve `pagadoCon` a null; el test "pagarTarjeta con Deuda presupuestada → sin aviso" sigue y se duplica para el régimen nuevo (`corteTarjeta: MES`).

- [ ] **Step 2: Correr y ver fallar** — `npx vitest run src/lib/acciones.test.ts src/store/almacen.test.ts > /tmp/t3a.log 2>&1; echo EXIT=$?` → EXIT=1.

- [ ] **Step 3: Implementar.** `pagarTarjeta`: validar tarjeta, mes y pendientes como hoy; `if (esMesAntiguo(a.corteTarjeta, mes))` → camino actual con `pago: null`; si no → `pago = { id: ctx.nuevoId(), tarjetaId, mes, fecha: hoy(ctx.ahora) }`, `pagadoCon = pago.id` en los pendientes, `pagosTarjeta: [...a.pagosTarjeta, pago]`, `movimiento: null`. `deshacerPagoTarjeta`: `buscar(a.pagosTarjeta, pagoId, 'No se encontró el pago')`, quitarlo y poner `pagadoCon: null` a las compras que lo referencian. `eliminarTarjeta`: además `pagosTarjeta.filter((p) => p.tarjetaId !== id)` y `pagadoCon: null` en las compras cuyo `pagadoCon` sea uno de esos ids. Store: tipo explícito, `deshacerPagoTarjeta: (...args) => ejecutar(acc.deshacerPagoTarjeta, args)`, y el comentario de `pagarTarjeta` pasa a decir que ni la marca ni el pago antiguo mueven tarros ni disparan avisos.

- [ ] **Step 4: Verificar** — typecheck, lint, test EXIT=0 (`/tmp/t3-*.log`).

- [ ] **Step 5: Commit**

```bash
git add src/lib/acciones.ts src/lib/acciones.test.ts src/store/almacen.ts src/store/almacen.test.ts
git commit -m "feat(acciones): pagar tarjeta por régimen (marca en meses nuevos), deshacer pago, borrar tarjeta con marcas"
```

---

### Task 4: Reporte y Estado financiero por régimen

**Files:**
- Modify: `src/lib/reporte.ts`, `src/features/reportes/EstadoFinanciero.tsx`
- Test: `src/lib/reporte.test.ts`

**Interfaces:**
- Consumes: `totalesMes(movs, mes, corte)`, `esMesAntiguo`, `tarjetasSinPagar` (Task 2).
- Produces (`src/lib/reporte.ts`): `Reporte.antiguo: boolean`; `Reporte.tarjetasSinPagar: string[]` (nombres, orden de `almacen.tarjetas`). `comprasTarjeta` y `pagosTarjeta` se siguen calculando (el cuadre antiguo los usa).

- [ ] **Step 1: Tests (RED)** en `reporte.test.ts` (almacén con `corteTarjeta: '2026-12'`, tarjetas `[Visa t1, Master t2]`):

```ts
it('mes antiguo: antiguo === true; el texto trae "Compras con tarjeta", "Pagos de tarjeta" y "TOTAL GASTOS (caja)"', ...)
it('mes nuevo: antiguo === false; gastos incluye las compras con tarjeta; el texto no trae "Compras con tarjeta" ni "Pagos de tarjeta" ni "(caja)"', ...)
it('tarjetasSinPagar === ["Visa"] y el texto trae "Por pagar" y "(Visa)"; sin pendientes no hay "TARJETAS PENDIENTES"', ...)
it('mes nuevo: "TOTAL PAGADO EN DEUDA" sin la nota "(cuotas y pagos de tarjeta)"', ...)
```
Los tests existentes del cuadre v2.1.1 pasan a un almacén con `corteTarjeta` posterior al mes que miran (régimen antiguo).

- [ ] **Step 2: Correr y ver fallar.**

- [ ] **Step 3: Implementar.** `generarReporte`: `antiguo = esMesAntiguo(a.corteTarjeta, mes)`, `totalesMes(a.movimientos, mes, a.corteTarjeta)`, `tarjetasSinPagar: tarjetasSinPagar(a.movimientos, a.tarjetas, mes).map((t) => t.nombre)`. `generarTextoReporte`: las líneas "Compras con tarjeta"/"Pagos de tarjeta" y los sufijos "(caja)" y "(cuotas y pagos de tarjeta)" solo si `r.antiguo`; sección `TARJETAS PENDIENTES` con `linea('Por pagar', r.tarjetaPendiente)` seguida de ` (${r.tarjetasSinPagar.join(', ')})` cuando hay nombres. `EstadoFinanciero.tsx`: mismo criterio (la `Linea` "Compras con tarjeta (no salen de caja)" solo si antiguo; etiqueta `TOTAL GASTOS (caja)` / `TOTAL GASTOS`; "Por pagar" con `nota={`(${nombres.join(', ')})`}` si hay nombres). Actualizar los comentarios de `Reporte` (cuadre por régimen).

- [ ] **Step 4: Verificar** — typecheck, lint, test EXIT=0 (`/tmp/t4-*.log`).

- [ ] **Step 5: Commit**

```bash
git add src/lib/reporte.ts src/lib/reporte.test.ts src/features/reportes/EstadoFinanciero.tsx
git commit -m "feat(reporte): cuadre por régimen y tarjetas por pagar con nombres"
```

---

### Task 5: Aviso de tarjetas y partición Efectivo/Tarjeta en Gastos e Inicio

**Files:**
- Create: `src/features/gastos/avisoTarjetas.ts` (puro), `src/features/gastos/AvisoTarjetas.tsx`
- Modify: `src/features/gastos/Gastos.tsx`, `src/features/inicio/Inicio.tsx`
- Test: `src/features/gastos/avisoTarjetas.test.ts`

**Interfaces:**
- Consumes: `tarjetasSinPagar`, `tarjetasConCompras`, `tarjetasSinPagarPorCategoria`, `gastadoPorCategoriaYMetodo`, `movimientosDelMes`, `esItemTarjeta` (Task 2).
- Produces (`avisoTarjetas.ts`):
  ```ts
  export type TextoAviso = { texto: string; tono: 'alerta' | 'normal' } | null
  export function avisoTarjetas(sinPagar: Tarjeta[], conCompras: Tarjeta[]): TextoAviso
  // sinPagar.length > 0 → { texto: `Sin pagar: ${nombres.join(', ')}`, tono: 'alerta' }
  // si no y conCompras.length > 0 → { texto: 'Tarjetas pagadas', tono: 'normal' }; si no → null
  ```
- Produces (`AvisoTarjetas.tsx`): `export default function AvisoTarjetas({ aviso, to, className }: { aviso: TextoAviso; to?: string; className?: string })` — `null` → no renderiza; si no, `<p>` centrado `flex items-center justify-center gap-1.5 text-[13px]` con `CreditCard` 16/1.75 `aria-hidden` y color `text-alert` (alerta) o `text-text-2` (normal); con `to`, envuelto en `<Link>` de react-router con `min-h-[44px]`.

- [ ] **Step 1: Test (RED)** `avisoTarjetas.test.ts`: tabla con los tres casos; `Sin pagar: Visa, Master` conserva el orden recibido.

- [ ] **Step 2: Correr y ver fallar** — `npx vitest run src/features/gastos/avisoTarjetas.test.ts > /tmp/t5a.log 2>&1; echo EXIT=$?` → EXIT=1.

- [ ] **Step 3: Implementar** `avisoTarjetas.ts` y `AvisoTarjetas.tsx`.

- [ ] **Step 4: Gastos.tsx.** Con `cat === null && !esTarjetas && !esIngresos`: debajo de `BloqueTotal`, `<AvisoTarjetas aviso={avisoGlobal} to={conFiltros(conMes('/gastos'), { filtro: 'tarjetas', cat: null })} className="mt-2" />` con `avisoGlobal = avisoTarjetas(tarjetasSinPagar(movimientos, tarjetas, mes), tarjetasConCompras(movimientos, tarjetas, mes))`. Con `cat !== null`: debajo de `BloqueTotal`, si `porMetodo[cat].tarjeta > 0`, `<p className="tabular mt-2 text-center text-[13px] text-text-2">Efectivo {formatCOP(efectivo)} · Tarjeta {formatCOP(tarjeta)}</p>` y debajo `<AvisoTarjetas aviso={avisoTarjetas(sinPagarPorCategoria[cat] ?? [], conComprasDeCat)} />` (sin `to`), donde `porMetodo = gastadoPorCategoriaYMetodo(movimientos, mes, categorias)`, `sinPagarPorCategoria = tarjetasSinPagarPorCategoria(movimientos, tarjetas, mes, categorias)` y `conComprasDeCat = tarjetasConCompras(movimientosDelMes(movimientos, mes).filter((m) => m.categoriaId === cat), tarjetas, mes)`. Todo en `useMemo`.

- [ ] **Step 5: Inicio.tsx.** Donde estaba el `<p>` "De esto…": `<AvisoTarjetas aviso={avisoGlobal} to={conFiltros(conMes('/gastos'), { filtro: 'tarjetas', cat: null })} className={excedidas.length > 0 ? 'mt-1.5' : 'mt-3'} />` (importar `conFiltros` de `../gastos/filtro`). `ultimos`: quitar `.filter((m) => !esItemTarjeta(m))` y el import si queda sin uso.

- [ ] **Step 6: Verificar** — typecheck, lint, test, build EXIT=0 (`/tmp/t5-*.log`).

- [ ] **Step 7: Commit**

```bash
git add src/features/gastos/avisoTarjetas.ts src/features/gastos/avisoTarjetas.test.ts src/features/gastos/AvisoTarjetas.tsx src/features/gastos/Gastos.tsx src/features/inicio/Inicio.tsx
git commit -m "feat(gastos): aviso de tarjetas sin pagar y partición Efectivo/Tarjeta por categoría"
```

---

### Task 6: Panel Tarjetas por régimen, etiqueta Antiguo y notas de la hoja

**Files:**
- Modify: `src/features/gastos/PanelTarjetas.tsx`, `src/features/gastos/FilaMovimiento.tsx`, `src/features/movimientos/HojaMovimiento.tsx`

**Interfaces:**
- Consumes: `GrupoTarjeta.pagos`, `esMesAntiguo` (Task 2); `pagarTarjeta` → `ResultadoPagoTarjeta`, `deshacerPagoTarjeta` (Task 3).

- [ ] **Step 1: PanelTarjetas.tsx.** `const corteTarjeta = useAlmacen((s) => s.corteTarjeta)`; `const antiguo = esMesAntiguo(corteTarjeta, mes)` (en `GrupoTarjetaVista`, vía prop). Texto del `Confirmar`: antiguo → el actual; nuevo → `Se marcan como pagadas ${n} compras por ${formatCOP(total)}. No se crea ningún gasto.` (con `n === 1`: `1 compra`). `pagar`: `const r = useAlmacen.getState().pagarTarjeta(tarjeta.id, mes); if (r) useToasts.getState().mostrar('Tarjeta pagada')`. Mes antiguo: debajo del botón Pagar, `<p className="mt-2 text-[13px] text-text-2">Mes antiguo: pagar crea el gasto en Deuda, como antes</p>`. Bloque "Pagados": `Pagada el …` toma `grupo.pagos.at(-1)?.fecha` en mes nuevo (en antiguo, `grupo.pago?.fecha` como hoy); en mes nuevo, si `grupo.pagos.length > 0`, un `BotonSecundario` **Deshacer** (`className="mt-2"`) que llama `useAlmacen.getState().deshacerPagoTarjeta(ultimo.id)` y muestra el toast `Pago deshecho`. Texto del estado vacío: `Las compras con tarjeta aparecen aquí; al pagar la tarjeta quedan marcadas como pagadas.`

- [ ] **Step 2: FilaMovimiento.tsx.** Para `metodoPago === 'tc'`: la parte de la tarjeta pasa a `${nombre} · ${m.pagadoCon === null ? 'sin pagar' : 'pagada'}` (sin nombre, solo el estado). Para `m.liquidaTarjeta !== null`: `partes.push('Antiguo')`.

- [ ] **Step 3: HojaMovimiento.tsx.** `notasDe`: para un item con `pagadoCon` que coincide con un `e.pagosTarjeta` → `Pagado el ${diaYMes(pago.fecha)}. Para cambiarlo o borrarlo, deshaz ese pago en Tarjetas.`; si coincide con un movimiento (antiguo) → texto actual; `'v1'` → texto actual. Para `liquidaTarjeta !== null` → `Antiguo · ` delante del texto actual.

- [ ] **Step 4: Smoke manual en el navegador** (`npm run dev`, datos de prueba, nunca el respaldo real): mes actual: compra con tarjeta → aparece en el tarro y baja el saldo el mismo día; Pagar → el aviso pasa a "Tarjetas pagadas", no aparece línea en Deuda, "Pagada el …" y Deshacer la devuelve a "Sin pagar: …"; mes anterior al corte → nota "Mes antiguo", Pagar crea el gasto en Deuda con "Antiguo" en la fila y el saldo del mes sigue igual que antes de la actualización. Anotar lo visto en el report.

- [ ] **Step 5: Verificar** — typecheck, lint, test, build EXIT=0 (`/tmp/t6-*.log`).

- [ ] **Step 6: Commit**

```bash
git add src/features/gastos/PanelTarjetas.tsx src/features/gastos/FilaMovimiento.tsx src/features/movimientos/HojaMovimiento.tsx
git commit -m "feat(tarjetas): pagar y deshacer por régimen, etiqueta Antiguo, notas de la hoja"
```

---

### Task 7: Prueba con respaldo real (local), versión 2.2.0 y README

**Files:**
- Create: `src/lib/migracion-real.test.ts`
- Modify: `package.json` (`"version": "2.2.0"`), `README.md` (línea de changelog v2.2.0)

- [ ] **Step 1: Test con el respaldo real, que se salta si no existe.** `migracion-real.test.ts`: lista `test/fixtures/real/*.json` con `fs.readdirSync` desde `path.resolve(__dirname, '../../test/fixtures/real')` dentro de `try/catch`; si no hay archivos → `it.skip('sin respaldo real en test/fixtures/real/', () => {})`. Por cada archivo, `it(nombre, …)`: `interpretarImportacion(texto, new Date())` es `ok`; si `origen` es `'v3'` o `'v4'`: construir el almacén "antiguo" (el JSON tal cual) y comparar, para cada `mes` distinto presente en los movimientos y **anterior a `corteTarjeta`**, que `totalesMes(v4.movimientos, mes, v4.corteTarjeta)` es igual a `{ ingresos, gastos: Σ gastos sin items tc, saldo }` calculado a mano con la regla antigua, y que `gastadoPorCategoria` da lo mismo antes y después; `pagosTarjeta` es `[]`; `movimientos.length` no cambia. `console.info` con `corteTarjeta` y el número de movimientos.

- [ ] **Step 2: Correr** — `npx vitest run src/lib/migracion-real.test.ts > /tmp/t7a.log 2>&1; echo EXIT=$?` → EXIT=0 con 1 skipped en la máquina del implementador. Antes del merge, Andrés exporta su JSON a `test/fixtures/real/` y el orquestador corre este test con el archivo real.

- [ ] **Step 3: Versión y README.** `package.json` → `"version": "2.2.0"`. `README.md`: tras la línea de v2.1.1, `- v2.2.0: cada categoría muestra Efectivo y Tarjeta; pagar la tarjeta solo marca las compras (meses desde el corte); lo anterior al corte queda como estaba, con etiqueta Antiguo.`

- [ ] **Step 4: Verificar** — `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` EXIT=0 (`/tmp/t7-*.log`).

- [ ] **Step 5: Commit**

```bash
git add src/lib/migracion-real.test.ts package.json README.md
git commit -m "chore: v2.2.0, prueba de migración con respaldo real local"
```

---

## Después del plan (entrega-segura, fuera del alcance de los subagentes)

Push de `v2-2` → PR → preview de Vercel → Andrés exporta su JSON actual, lo deja en `test/fixtures/real/` y se corre la Task 7 con el archivo real → Andrés valida en el iPhone (compra con tarjeta, pagar, deshacer, mes anterior intacto) → tag `pre-v2-2` sobre `master` → merge → producción.
