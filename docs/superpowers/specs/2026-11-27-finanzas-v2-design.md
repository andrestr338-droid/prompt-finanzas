# FinanzasCOP v2 — Documento de diseño

> Fecha: 2026-11-27. Autor: Claude (Fable 5.1) a partir del brainstorming con Andrés
> (2026-11-13 → 2026-11-24). Las decisiones marcadas **[Andrés]** son suyas y no se
> re-litigan. Las marcadas **[Claude]** son mías: propuestas aceptadas con "listo así"
> o decisiones que tomé para no bloquear; se pueden corregir.
> Compañeros de este documento: `DESIGN.md` (tokens y reglas visuales) y los mockups
> en `referencias/`.

---

## 1. Intención y por qué

FinanzasCOP es la app personal de finanzas de Andrés, en pesos colombianos. La usa
todos los días en el iPhone, instalada como PWA. Hoy (v1; última versión en producción
del 2026-06-05, commit `afe2fb7`) funciona, pero duele en seis puntos concretos, en sus
palabras:

1. El menú de agregar gastos "no me termina de gustar": dos pasos (+, elegir tipo) y
   un formulario largo.
2. Al cambiar de mes ya no puede ver los fijos del mes anterior. Paga cosas de octubre
   estando en noviembre y la app las esconde o las cuenta en el mes equivocado.
3. El diseño es "súper feo y genérico".
4. "A veces se traban las pantallas" y no hay una forma bien hecha de volver atrás.
5. No se pueden modificar los gastos (solo borrar y rehacer).
6. Quiere presupuestos por categoría y aviso al llegar a cierto porcentaje.

> **Nota 2026-11-27 (descubierto al ejecutar):** la copia local sobre la que se escribió
> este documento era de mayo 2026. La v1 real (junio 2026) tiene además: presupuesto
> mensual por categoría (`fc_presupuesto`), selector de mes histórico en Inicio,
> `cuotaManejo` en deudas tipo tarjeta y **gastos con tarjeta de crédito separados del
> mes** (`fc_gastos_tarjeta`: no entran al saldo hasta "Marcar pagado", que crea un
> gasto de categoría `deuda` por el total de la tarjeta). Andrés decidió **conservar ese
> comportamiento (opción A)** y **volver a tener `deuda` como categoría elegible**. Las
> secciones 5.2, 5.3, 5.5 y 7 están actualizadas con eso.

La v2 **refunda la app sobre la misma base** (mismo repo, mismo stack) con cimientos
nuevos y luego rehace pantalla por pantalla. Éxito = Andrés registra un gasto en tres
toques, navega meses hacia atrás sin perder nada, edita lo que quiera, el botón atrás
del iPhone funciona, la app se ve como los mockups elegidos y no se traba.

## 2. Metas, no-metas, anti-metas

**Metas**
- Cero pérdida de datos: los datos actuales de localStorage migran solos la primera vez.
- Agregar gasto en 3 toques (monto, categoría, listo).
- Cada movimiento tiene *fecha de pago* y *mes al que pertenece*; todo lo mensual
  (Inicio, Fijos, Gastos, Reportes, Presupuestos) se calcula por el mes al que pertenece.
- Mes navegable con flechas en Inicio, Fijos, Gastos y Reportes.
- Editar todo: movimientos, fijos, deudas, metas, tarjetas, presupuestos.
- Presupuestos por categoría con barra y aviso al 80 % y 100 %.
- Rutas reales: cada pestaña y cada hoja tiene URL; atrás y deslizar funcionan.
- Diseño propio según `DESIGN.md` (Lima + fondo Aurora), iconos de línea, sin emojis
  como iconos.
- TypeScript estricto, pruebas en los cálculos de dinero, carga por pestaña.
- Exportar (JSON y CSV) e importar (JSON) desde Ajustes.
- Sin datos de demostración.
- El atajo de iOS `?add=gasto|ingreso` sigue funcionando desde el primer día.

**No-metas (fuera de alcance, pueden venir después)** **[Andrés]**
- Servidor, login, sincronización entre dispositivos.
- Notificaciones con la app cerrada.
- Multimoneda, importar extractos bancarios, categorías personalizadas.

**Anti-metas (si pasa esto, fracasó aunque compile)**
- Que Andrés abra la app el primer día de la v2 y vea cero gastos o datos de demo.
- Que la app vuelva a "trabarse" al hacer scroll o al registrar un gasto.
- Que un pago de octubre hecho en noviembre se cuente en noviembre.
- Que el vidrio translúcido cueste fluidez (vidrio en listas = prohibido).
- Que haya que rehacer el modelo de datos para agregar un servidor después.

## 3. Restricciones

- **Solo local, sin servidor** **[Andrés]**. Consecuencia aceptada: las notificaciones
  de presupuesto solo se disparan con la app abierta, al registrar el gasto que cruza el
  umbral.
- **Mismo stack** **[Andrés, opción B]**: Vite 8 + React 19 + Tailwind 3 +
  vite-plugin-pwa + Recharts 3 (solo en Reportes). Se agrega TypeScript estricto.
- iPhone como dispositivo principal (Safari, PWA standalone). Fechas en hora local de
  Bogotá; nunca `toISOString()` para fechas de calendario (hoy a las 8 pm devuelve el
  día siguiente: bug real de la v1).
- PC de desarrollo con poca RAM (7,7 GB, a veces < 1 GB libre). Las tareas del plan no
  deben levantar más de un servidor a la vez; si un proceso en segundo plano muere por
  memoria, no se reinicia por cuenta propia.
- Deploy en Vercel desde GitHub (`andrestr338-droid/prompt-finanzas`). La v2 se
  desarrolla en una rama y se prueba en el preview de Vercel desde el iPhone antes de
  mergear a `master` (skill `entrega-segura`).
- Un solo chunk de 642 KB hoy; la v2 debe cargar Inicio sin Recharts.

## 4. Enfoques considerados

| Enfoque | Qué es | Trade-off | Decisión |
|---|---|---|---|
| Rehacer desde cero en otro stack | Nuevo repo, Next/Expo/etc. | Tira 2.900 líneas que funcionan y la lógica de negocio probada; riesgo alto en migración | Descartado por Claude |
| **A. Parchar lo que hay** | Añadir edición, mes, presupuestos encima de los hooks actuales | Rápido al inicio; pero cada hook escribe a localStorage por su cuenta, sin esquema ni rutas, y los dolores 2, 4 y 3 no se resuelven de raíz | No elegido |
| **B. Refundar sobre la misma base** | Mismo repo y stack. Primero cimientos (TS, almacén único versionado, rutas, diseño), luego rehacer pantallas una por una | Más trabajo inicial; a cambio los seis dolores se resuelven de raíz y el modelo queda listo para un servidor futuro | **Elegido [Andrés: "Vamos con la B"]** |

## 5. Decisiones de la v2

### 5.1 Cimientos

**TypeScript estricto** **[Andrés]**. `strict: true`, `noUncheckedIndexedAccess: true`.
Todo `src/` pasa a `.ts/.tsx`. Sin `any` salvo en el borde de lectura de localStorage,
donde se valida.

**Un solo almacén de datos** **[Andrés]**. Una clave de localStorage, `fc_v2`, con un
documento JSON versionado:

```ts
interface Almacen {
  version: 2
  movimientos: Movimiento[]
  fijos: Fijo[]
  deudas: Deuda[]
  metas: Meta[]
  tarjetas: Tarjeta[]
  presupuestos: Presupuesto[]
  config: Config
}
```

Estado en memoria con **zustand** **[Claude]** (una dependencia de ~3 KB; da
suscripción por selector, lo que evita que toda la app se redibuje con cada toque).
Persistencia propia (no el middleware `persist`), para controlar esquema, versión y
migración: cada cambio de estado escribe `fc_v2` completo con un debounce de 150 ms y
una escritura inmediata en `pagehide`/`visibilitychange: hidden`.

**Migración automática v1 → v2** **[Andrés: "no se pierde nada"]**. Al arrancar:
1. Si existe `fc_v2`, se carga y se aplican migraciones pendientes según `version`.
2. Si no existe pero existe alguna clave `fc_*` de la v1, se construye el almacén v2
   desde ellas (reglas en 5.2), se escribe `fc_v2` y se escribe `fc_v1_migrado` con la
   fecha. **Las claves v1 no se borran** (son el respaldo).
3. Si no existe nada, almacén vacío (sin semilla).

**Rutas reales** **[Andrés]** con `react-router` v7 en modo librería. Ver 5.4.

**Carga por pestaña** **[Andrés]**: cada pantalla con `React.lazy`; Recharts solo entra
en el chunk de Reportes. Meta: el chunk inicial (Inicio + shell) < 120 KB gzip.

**Pruebas** **[Andrés]** con Vitest sobre `src/lib/` (dinero, meses, migración,
presupuestos, plan de deudas, plan de metas, exportar/importar). Sin pruebas de UI
obligatorias; sí pruebas de los selectores que calculan totales por mes.

**Lint y formato** **[Claude]**: ESLint 9 (flat config) con `typescript-eslint` y
`eslint-plugin-react-hooks`; Prettier con la configuración por defecto salvo
`semi: false, singleQuote: true` (es el estilo que ya tiene el código).

**Scripts del proyecto** (el plan los usa para verificar cada tarea):
`pnpm dev`, `pnpm build`, `pnpm typecheck` (`tsc --noEmit`), `pnpm lint`, `pnpm test`.

### 5.2 Modelo de datos

Dinero siempre en **pesos enteros** (`number`, sin decimales). Fechas de calendario
como `'YYYY-MM-DD'` en hora local; meses como `'YYYY-MM'`. Ids: `crypto.randomUUID()`.

```ts
type Mes = `${number}-${number}`        // 'YYYY-MM'
type Fecha = string                      // 'YYYY-MM-DD' local

// [Andrés, 2026-11-27]: "quitar el tema de categorías… solo gastos varios, gastos de la
// casa y ahorro" y, esa noche, "también toca agregar deuda". Cuatro categorías, las
// cuatro elegibles en el formulario. Las cuotas de deuda y los pagos de tarjeta llevan
// 'deuda' automáticamente. Los ingresos no llevan categoría.
type CategoriaGasto = 'varios' | 'casa' | 'ahorro' | 'deuda'
type CategoriaElegible = CategoriaGasto

interface Movimiento {
  id: string
  tipo: 'gasto' | 'ingreso'
  monto: number
  categoria: CategoriaGasto | null       // null en ingresos
  descripcion: string                    // '' permitido
  fecha: Fecha                           // cuándo se pagó / recibió
  mes: Mes                               // a qué mes pertenece (por defecto el de fecha)
  metodoPago: 'efectivo' | 'tc'          // gastos; ingresos siempre 'efectivo'
  tarjetaId: string | null               // tc: tarjeta con la que se compró; pago de tarjeta: tarjeta pagada
  pagadoCon: string | null               // solo tc: id del movimiento "Pago tarjeta" que lo liquidó; null = pendiente; 'v1' = pagado en la v1 sin enlace
  liquidaTarjeta: Mes | null             // solo en el movimiento "Pago tarjeta": mes de tarjeta que liquida
  abonoCapital: number | null            // solo cuotas de deuda: parte del monto que baja el saldo (monto − cuotaManejo)
  tipoIngreso: 'fijo' | 'variable' | null
  fuente: string | null
  fijoId: string | null                  // creado al tildar un fijo
  deudaId: string | null                 // cuota de deuda (vía fijo)
  metaId: string | null                  // aporte a una meta
  creadoEn: string                       // ISO completo, solo para ordenar/depurar
}

interface Fijo {
  id: string
  nombre: string
  monto: number
  categoria: CategoriaGasto
  origen: 'manual' | 'deuda'
  deudaId: string | null
  desde: Mes                             // primer mes en que aplica
  hasta: Mes | null                      // último mes (null = sigue vigente)
  pagos: { mes: Mes; movimientoId: string | null; fecha: Fecha }[]
}

interface Deuda {
  id: string
  nombre: string
  tipo: 'tarjeta' | 'bancario' | 'personal' | 'hipotecario' | 'vehiculo' | 'otro'
  saldoTotal: number                     // saldo original informativo
  saldoRegistrado: number                // lo que el usuario escribió la última vez
  saldoRegistradoEn: string              // ISO completo de esa edición
  tasaInteres: number                    // % mensual, decimal permitido
  cuotaMensual: number                   // parte que baja el saldo
  cuotaManejo: number                    // solo tarjetas (v1 junio): se paga cada mes, NO baja el saldo; 0 si no aplica
  fechaInicio: Fecha
  notas: string
}
// El fijo de la deuda tiene monto = cuotaMensual + cuotaManejo (lo que de verdad se paga).
// saldoActual es DERIVADO (selector, no campo):
//   max(0, saldoRegistrado − Σ (abonoCapital ?? monto) de movimientos con deudaId === id
//                             y creadoEn > saldoRegistradoEn)
// Editar el saldo en la hoja de la deuda escribe saldoRegistrado y pone
// saldoRegistradoEn = ahora, con lo que las cuotas ya contadas quedan "horneadas"
// en la cifra nueva. Tildar, destildar, editar o borrar una cuota desde Gastos
// ajusta el saldo solo, de forma simétrica.

interface Meta {
  id: string
  nombre: string
  icono: string                          // nombre de icono de línea (ver DESIGN.md)
  montoObjetivo: number
  montoActual: number                    // derivado: suma de aportes + montoInicial
  montoInicial: number                   // "ya tengo ahorrado" al crearla
  frecuenciaAhorro: 'mensual' | 'quincenal' | 'semanal'
  aporteMensual: number
  fechaLimite: Fecha | null
  prioridad: number
}

interface Tarjeta { id: string; nombre: string }

interface Presupuesto {
  categoria: 'varios' | 'casa' | 'deuda' // 'ahorro' no tiene presupuesto (ahorrar no es un tope)
  montoMensual: number                   // mismo valor cada mes hasta que se cambie
}

interface Config {
  nombreUsuario: string
  ingresoMensualRef: number
  estrategiaDeuda: 'nieve' | 'avalancha'
  onboardingCompleto: boolean
  bannerInstalarCerrado: boolean
  notificacionesPresupuesto: boolean     // el usuario activó el toggle en Ajustes
}
```

**Reglas de migración v1 → v2** (todas con prueba unitaria):

| v1 | v2 |
|---|---|
| `fc_transacciones[]` | `movimientos[]`. `mes` = los 7 primeros caracteres de `fecha` (salvo que el paso de enlace con fijos lo corrija, abajo). `tarjetaId` = `tcId`; se descarta `tcNombre` (se resuelve por id). `metodoPago` ausente → `'efectivo'`. `fijoId`, `deudaId` → `null` salvo enlace. `metaId` se conserva si existe. `creadoEn` = `fecha + 'T12:00:00'`. **Categoría:** gastos `vivienda`/`servicios` → `'casa'`; `ahorro` → `'ahorro'`; `deuda` → `'deuda'`; todo lo demás (`comida`, `transporte`, `salud`, `entretenimiento`, `ropa`, `educacion`, `otros`, desconocidas) → `'varios'`. Ingresos → `null` (la categoría v1 de ingreso se descarta; `fuente` y `tipoIngreso` se conservan). |
| Datos de demostración (paso 1) | Se eliminan los registros cuyo `id` está en la lista de ids de `semilla.js` (`'1'`…`'22'`, `'d1'`, `'d2'`, `'m1'`, `'m2'`) **y** cuyo contenido coincide con la semilla (misma `descripcion` y `monto`, o mismo `nombre` en deudas y metas). |
| Restos de la demo con id UUID (paso 2) | La v1 creaba fijos reales (UUID) para las deudas demo (`deudaId: 'd1'/'d2'`), y tildarlos creaba gastos. Se eliminan los fijos cuyo `deudaId` sea el de una deuda demo **eliminada en el paso 1** (si Andrés editó la deuda demo y se conservó, su fijo se conserva), y los movimientos que el paso de enlace asocie a los fijos eliminados. Todo lo demás con id UUID es real y se conserva. No se sabe si el iPhone de Andrés tiene demo mezclada con datos reales; la migración cubre ambos casos. |
| `fc_gastos_fijos[]` | `fijos[]`. `origen` = `tipo === 'deuda' ? 'deuda' : 'manual'`. `categoria` con el mismo mapa que los movimientos (fijos de deuda → `'deuda'`). `pagos: string[]` → `{ mes, movimientoId, fecha }` (ver enlace). **`desde` = mes de la migración − 1** (así octubre, el mes que Andrés quiere ver, aparece con sus pendientes reales, y los meses anteriores que no tildó en la v1 no salen como "pendientes falsos"; sus pagos anteriores siguen visibles como pagados). `hasta` = `null`. |
| **Enlace pagos ↔ movimientos** (paso 3) | Para cada pago `M` de un fijo se busca un movimiento v1 aún sin enlazar con `descripcion === fijo.nombre`, `monto === fijo.monto`, `categoria === fijo.categoria` y `fecha` dentro de `M` o del mes siguiente (la v1 ponía `fecha = hoy` al tildar). Si lo encuentra: `movimientoId` = su id, y en el movimiento `fijoId`, `deudaId` (si aplica) y **`mes = M`** (corrige el historial: lo pagado en noviembre pero tildado en octubre cuenta en octubre). Si no lo encuentra, `movimientoId: null`, `fecha: M + '-01'`; destildar ese pago solo quita la marca. |
| `fc_deudas[]` | `deudas[]`. `saldoRegistrado` = `saldoActual` v1; `saldoRegistradoEn` = instante de la migración (los pagos enlazados en el paso 3 son anteriores y no se descuentan dos veces). Campos faltantes con valores por defecto. |
| `fc_metas[]` | `metas[]`. `icono` = `'target'` (el emoji se descarta). `montoInicial` = `montoActual` v1 − Σ movimientos v1 con ese `metaId` (si existieran), mínimo 0, para no contar doble. |
| Corrimiento de fechas v1 | La v1 guardaba la fecha en UTC (después de las 7 pm quedaba el día siguiente). No hay hora guardada para corregirlo con certeza: **se migra tal cual**, sin herramienta de revisión. Andrés puede editar cualquier movimiento en la v2. |
| `fc_tarjetas[]` | `tarjetas[]` sin cambios. |
| `fc_gastos_tarjeta[]` (v1 junio) | Cada item → `Movimiento` `tipo 'gasto'`, `metodoPago 'tc'`, `tarjetaId = tcId`, `categoria` mapeada, `mes = mesDe(fecha)`, `creadoEn = fecha + 'T12:00:00'`. Si `pagado === true`: `pagadoCon` = id del movimiento "Pago tarjeta" enlazado (abajo) o `'v1'` si no se encuentra. Si `pagado === false`: `pagadoCon = null` (sigue pendiente en la pestaña Tarjetas). |
| Transacciones "Pago tarjeta …" (v1 junio) | Las transacciones con `categoria 'deuda'` y `descripcion` que empieza por `'Pago tarjeta '` y termina en `'— <Mes> <Año>'` se marcan `liquidaTarjeta = 'YYYY-MM'` (parseando el mes en español) y `tarjetaId` = la tarjeta cuyo `nombre` aparece en la descripción (null si no se resuelve). Los items de `fc_gastos_tarjeta` pagados de esa tarjeta y ese mes reciben `pagadoCon` = su id. |
| `fc_presupuesto` `{catV1: monto}` (v1 junio) | `presupuestos[]`: se suman los límites por categoría v2 (`comida+transporte+…` → `varios`, `vivienda+servicios` → `casa`, `deuda` → `deuda`); `ahorro` se descarta; montos 0 no generan entrada. |
| `deuda.cuotaManejo` (v1 junio) | Se conserva (`?? 0`). El fijo de la deuda pasa a `monto = cuotaMensual + cuotaManejo`. Las cuotas ya enlazadas (paso 3) quedan con `abonoCapital = null`: en la v1 el fijo valía solo `cuotaMensual`, así que todo el pago fue capital (el selector usa `abonoCapital ?? monto`). |
| `fc_config` | `config` + `bannerInstalarCerrado = !!localStorage.fc_banner_dismissed`, `notificacionesPresupuesto = false`. |
| Respaldo v1.1 | El botón "Exportar respaldo" exporta las **9** claves (`fc_transacciones, fc_deudas, fc_metas, fc_config, fc_gastos_fijos, fc_tarjetas, fc_presupuesto, fc_gastos_tarjeta, fc_banner_dismissed`); la migración acepta cualquier subconjunto. |

Si una clave v1 trae JSON inválido, se ignora esa colección (queda vacía) y se registra
en consola; las demás migran igual.

**Cómo se prueba la migración con datos reales antes de publicar** **[Claude]**. El
preview de Vercel es otro dominio (localStorage vacío) y la PWA instalada en iOS tiene
almacenamiento propio, distinto del de Safari. Para no estrenar la migración en
producción:
1. **Tarea previa, en `master` (v1.1):** un botón "Exportar respaldo" en la pantalla
   Inicio de la v1 que descarga/comparte un JSON con todas las claves `fc_*` tal cual.
   Andrés lo pulsa en su iPhone y manda el archivo al PC.
2. Ese archivo (sin datos sensibles más allá de sus propias cifras; se guarda en
   `test/fixtures/v1-real.json` **fuera de git**, `.gitignore`) es la fixture principal
   de las pruebas de migración, junto a fixtures sintéticas que sí se versionan (demo
   pura, demo mezclada, vacío, JSON corrupto).
3. En el preview de Vercel, Ajustes → Importar acepta también ese JSON de v1 (lo detecta
   por las claves `fc_*` y lo pasa por la misma migración), así Andrés ve su app
   migrada en el iPhone antes del merge.
4. Red de seguridad: las claves v1 se conservan, y Ajustes tiene "Rehacer migración
   desde la versión anterior" (borra `fc_v2` y vuelve a migrar), por si hay que
   corregir una regla después de publicar.

### 5.3 Reglas de negocio

**Mes de un movimiento** **[Claude, aceptado]**. `mes` por defecto es el de `fecha`. En
el formulario, un toque en "Mes: noviembre" alterna a "octubre" (mes anterior) y, en el
panel plegado, un selector permite cualquier mes. Inicio, Fijos, Gastos, Reportes y
Presupuestos filtran por `mes`, nunca por `fecha`. En la lista, un movimiento con
`mes !== mes(fecha)` muestra una etiqueta pequeña "Pagado el 3 nov".

**Mes seleccionado**. Una sola selección de mes compartida, guardada en la URL como
`?mes=YYYY-MM` (ver 5.4). Sin parámetro = mes actual. Flechas ◀ ▶ en la cabecera de
Inicio, Fijos, Gastos y Reportes; tocar el nombre del mes vuelve al actual.

**Fijos** **[Claude, aceptado]**. Un fijo aplica a un mes M si `desde ≤ M` y
(`hasta === null` o `M ≤ hasta`). Para el mes seleccionado se listan pendientes
(sin pago en M) y pagados. Un fijo de octubre sin pagar sigue pendiente aunque sea
noviembre: se ve navegando a octubre y, además, Inicio muestra "2 fijos de meses
anteriores sin pagar" con enlace a Fijos del mes más antiguo pendiente.

- **Tildar** un fijo en el mes M crea un `Movimiento` con `tipo: 'gasto'`,
  `monto: fijo.monto`, `categoria: fijo.categoria`, `descripcion: fijo.nombre`,
  `fecha: hoy`, `mes: M`, `fijoId`, `deudaId` (si `origen === 'deuda'`), y guarda
  `{ mes: M, movimientoId, fecha: hoy }` en `pagos`. El saldo de la deuda baja solo,
  porque es derivado (5.2).
- **Destildar** elimina ese movimiento (por `movimientoId`) y quita el pago. (Corrige
  el bug de la v1, que dejaba la transacción huérfana.) Si `movimientoId` es `null`
  (pago migrado sin enlace), solo quita la marca.
- Editar o borrar desde Gastos un movimiento con `fijoId` actualiza/quita el pago del
  fijo correspondiente. Editar el `monto` del movimiento no cambia el `monto` del fijo;
  si tiene `deudaId`, el saldo derivado de la deuda refleja el monto editado.
- Terminar un fijo (Netflix cancelado) = poner `hasta`; no se borra el historial.
  Borrar un fijo pide confirmación y **no** borra sus movimientos.

**Deudas ↔ fijos**. Al crear una deuda con `cuotaMensual + cuotaManejo > 0` se crea su
fijo (`origen: 'deuda'`, `desde: mes actual`, `monto = cuotaMensual + cuotaManejo`). Al
editar cuota, manejo o nombre, el fijo se actualiza. Tildar ese fijo crea la cuota con
`abonoCapital = monto − cuotaManejo` (la cuota de manejo se paga pero no baja el saldo;
igual que en la v1 de junio). Al borrar la deuda, se borra su fijo (los movimientos quedan, con
`deudaId → null`). Esto ocurre dentro de las acciones del almacén (función pura
`sincronizarFijosConDeudas`), no en un `useEffect`. La hoja de la deuda muestra el
saldo derivado y un campo "Corregir saldo" que escribe `saldoRegistrado` +
`saldoRegistradoEn` (para intereses, abonos hechos por fuera, etc.).

**Metas** **[Claude]**. Un aporte a una meta crea un `Movimiento` `tipo: 'gasto'`,
`categoria: 'ahorro'`, `metaId`, `descripcion: 'Aporte a <meta>'`. `montoActual` es
derivado: `montoInicial + suma(aportes con metaId)`, de modo que editar o borrar un
aporte en Gastos ajusta la meta solo. El dinero apartado cuenta como gasto del mes
(sale del disponible), que es como lo trata la mayoría de apps; si Andrés prefiere que
no afecte el saldo, es un cambio de un selector. **Borrar una meta** conserva sus
aportes como gastos de "Ahorro" sin meta (`metaId → null`); la confirmación lo dice
("Sus 4 aportes quedan como gastos de ahorro"). La plata se gastó de verdad; borrar la
meta no la devuelve.

**Gastos con tarjeta de crédito** **[Andrés, 2026-11-27: "Pon la A así como venía. No se
agrega a gasto de mes hasta que no se paga… tiene que estar en una sección diferente de
solo tarjetas"]**. Un gasto con `metodoPago 'tc'` se registra con la misma hoja de
agregar (categoría incluida) pero **no entra en el saldo del mes** (`totalesMes` lo
excluye) mientras `pagadoCon === null`. Sí cuenta en el presupuesto de su categoría
(se gastó en comida aunque se pague después). La pestaña **Tarjetas** de Gastos (filtro
`?filtro=tarjetas`) agrupa por tarjeta los items del mes seleccionado con `metodoPago
'tc'`: pendientes arriba con total "Acumulado pendiente" y botón **"Pagar tarjeta"**;
pagados abajo con "Total pagado". **Pagar tarjeta** (confirmación con el total) crea un
`Movimiento` `{ tipo: 'gasto', categoria: 'deuda', monto: Σ pendientes, descripcion:
'Pago tarjeta <nombre> — <Mes Año>', fecha: hoy, mes: M, metodoPago: 'efectivo',
tarjetaId, liquidaTarjeta: M }` y pone `pagadoCon` = su id en esos items. Ese pago sí
baja el saldo del mes. Borrar el movimiento de pago devuelve los items a pendientes;
borrar un item pendiente es libre; un item pagado permite editar descripción y categoría,
pero no monto, mes ni tarjeta ("Ya está incluido en el pago de tarjeta del 5 nov").
Agregar un gasto `tc` a un mes cuyo pago ya se hizo lo deja pendiente (saldrá en el
siguiente "Pagar tarjeta" de ese mes, que suma solo los pendientes).

**Presupuestos** **[Claude, aceptado; Andrés 2026-11-27: "el presupuesto ya está"]**.
Uno para "Varios", "Casa" y "Deuda" (Ahorro no tiene), mismo valor cada
mes. Gastado del mes = suma de movimientos `gasto` de esa categoría con `mes` igual al
seleccionado, incluidos los de tarjeta pendientes. Barra por categoría en Inicio (resumen) y en Gastos (detalle). Al guardar
un gasto (crear o editar) se compara antes/después: si el gastado cruza el 80 % o el
100 % del presupuesto de esa categoría en ese mes, se muestra un aviso en la app
(toast coral: "Varios: llevas el 84 % del presupuesto de noviembre") y, si
`notificacionesPresupuesto` está activo y el permiso concedido, se dispara una
notificación del sistema con `ServiceWorkerRegistration.showNotification`. Solo con la
app abierta **[Andrés, consecuencia aceptada]**. El permiso se pide desde el toggle en
Ajustes, nunca al abrir la app. La categoría `'ahorro'` no tiene presupuesto.

**Reportes**. Mismos cálculos de la v1 (estado financiero por categoría —Varios, Casa,
Ahorro, Deuda—, servicio de deuda, saldo neto, metas) pero por `mes`, y las gráficas de
6 meses también por `mes`. Dos ajustes **[Claude, 2026-11-27, tras revisión de T7]**:
(1) las líneas por categoría incluyen las compras con tarjeta (es consumo) y el total de
caja no; el texto lo hace explícito con una línea "Compras con tarjeta (no salen de
caja)" y el total se llama "TOTAL GASTOS (caja)"; (2) **saldo neto** = ingresos − gastos
de caja − **deuda pendiente de pagar en el mes** (`max(0, Σ(cuota+manejo) − cuotas ya
tildadas del mes)`), porque las cuotas tildadas ya están dentro de los gastos y la v1 las
restaba dos veces.
Reportes y "copiar como texto" se conservan. Se añade una barra de presupuesto vs real
por categoría.

**Exportar / importar** **[Claude, aceptado]**. Desde Ajustes:
- Exportar JSON: el `Almacen` completo + `{ exportadoEn }`, archivo
  `finanzas-cop-YYYY-MM-DD.json`, vía Web Share API si existe (iPhone) y descarga si no.
- Exportar CSV: solo movimientos, columnas `fecha,mes,tipo,categoria,descripcion,monto,
  metodoPago,tarjeta` (categoría vacía en ingresos), separador `;` y UTF-8 con BOM (para
  que Excel en español lo abra bien).
- Importar JSON: `<input type="file">`, se valida la forma (`version` presente, arrays
  presentes), se migra si es una versión anterior, se muestra resumen ("412 movimientos,
  6 fijos, 2 deudas, 3 metas") y se pide confirmación: **reemplaza** todo. Antes de
  reemplazar se guarda el almacén actual en `fc_v2_respaldo_importacion`.

Importar también acepta el JSON de respaldo de la v1.1 (claves `fc_*`): se detecta y se
pasa por la migración.

**Borrar todo** en Ajustes: confirmación con texto a escribir ("BORRAR"); deja
`fc_v2` vacío y no toca las claves v1. **Rehacer migración desde la versión anterior**:
disponible solo si existen claves v1; borra `fc_v2` y migra de nuevo (confirmación).

**Fechas**. `hoy()` construye `'YYYY-MM-DD'` con `getFullYear/getMonth/getDate`
locales. Navegación de meses con aritmética sobre `'YYYY-MM'`, sin `Date` intermedio.

### 5.4 Navegación

`react-router` v7 (`createBrowserRouter`). Vercel sirve `index.html` para toda ruta
(archivo `vercel.json` con rewrite a `/`).

| Ruta | Qué muestra |
|---|---|
| `/` | Inicio |
| `/gastos` | Movimientos del mes (lista, filtro gasto/ingreso, presupuestos) |
| `/fijos` | Fijos del mes |
| `/deudas`, `/metas`, `/reportes`, `/ajustes` | Pantallas completas |
| `/mas` | Menú: Deudas, Metas, Reportes, Ajustes |
| `/nuevo?tipo=gasto\|ingreso` | Hoja: agregar movimiento (el `+` abre `?tipo=gasto`) |
| `/movimientos/:id` | Hoja: editar movimiento |
| `/fijos/nuevo-fijo`, `/fijos/:id` | Hoja: crear / editar fijo (`/fijos/nuevo` queda tomado por la hoja de movimiento, que vive bajo cada pestaña; decisión de la Tarea 13) |
| `/deudas/nueva`, `/deudas/:id` | Hoja: crear / editar deuda |
| `/metas/nueva`, `/metas/:id`, `/metas/:id/aportar` | Hojas de metas |
| `/presupuestos/:categoria` | Hoja: fijar o editar presupuesto |
| `/ajustes/tarjetas` | Hoja: lista + agregar/editar/borrar tarjetas |

Reglas:
- Las hojas (bottom sheets) son **rutas hijas** que se renderizan encima de la pestaña
  desde la que se abrieron (`<Outlet>` dentro del layout). Cerrar una hoja =
  `navigate(-1)`. Si la hoja fue la primera entrada del historial (llegó por atajo o
  enlace directo), cerrar navega a la pestaña padre con `replace`.
- `?mes=YYYY-MM` se conserva al cambiar de pestaña y al abrir hojas (se propaga en los
  `Link`); si es el mes actual, se omite para que la URL quede limpia.
- `/?add=gasto|ingreso` (atajo de iOS) redirige con `replace` a `/nuevo?tipo=…` y abre
  la hoja con el teclado de monto enfocado. **Se mantiene exactamente el mismo
  parámetro** para no tocar el atajo del iPhone **[Andrés]**.
- La pestaña activa se deduce de la ruta. Deslizar atrás en iPhone funciona solo porque
  cada estado es una entrada real del historial.
- `start_url` del manifest sigue siendo `/`.

**Barra inferior** **[Claude]**: cuatro pestañas y el botón `+` en el centro:
`Inicio · Gastos · (+) · Fijos · Más`. Deudas, Metas, Reportes y Ajustes viven en
"Más" y además tienen tarjetas de acceso en Inicio. Alternativa si Andrés usa Deudas o
Metas a diario: cambiar "Más" por esa pestaña y mover el resto a un icono de engranaje
en la cabecera. Es un cambio de una línea en la configuración de pestañas.

### 5.5 Pantallas

Todas siguen `DESIGN.md`. Bocetos en texto; los mockups de referencia están en
`referencias/mockups-ronda2-elegido-lima-aurora-2026-11-13.html` (dirección 1 Lima,
con el fondo de la 2 Aurora).

**Inicio (`/`)**
```
 ◀  Noviembre 2026  ▶                          ⚙
 ┌─ vidrio ──────────────────────────────────┐
 │ SALDO DEL MES                              │
 │ $ 1.284.500   (lima, con glow)             │
 │ Ingresos $ 4.200.000 · Gastos $ 2.915.500  │
 └────────────────────────────────────────────┘
 Presupuestos            Ver todo ›
 Varios      ████████░░  84 %   $ 420.000 / 500.000   (coral si ≥ 80 %)
 Casa        ████░░░░░░  41 %
 ⚠ 2 fijos de octubre sin pagar  ›           (solo si aplica)
 Fijos del mes   6 de 9 pagados  ███████░░  ›
 Deudas  $ 11.2M · Metas  34 %  · Reportes ›   (tarjetas pequeñas)
 Últimos movimientos (5)                 Ver todo ›
 ───────────────────────────────────────────────
 [Inicio] [Gastos]   (+)   [Fijos] [Más]      ← barra flotante, vidrio
```
Sin "Mis tarjetas" aquí (se mueve a Ajustes). Sin animación por `setState` del saldo:
el contador anima escribiendo en el nodo DOM vía `ref` (o sin animación si
`prefers-reduced-motion`).

**Agregar movimiento (`/nuevo`)** — tres toques:
```
 ┌─ hoja ─────────────────────────────────────┐
 │  Gasto  ◦ Ingreso            Mes: Nov ⇄    │
 │                                            │
 │        $ 45.000      ← teclado numérico    │
 │                        enfocado al abrir   │
 │  [Varios] (Casa) (Ahorro) (Deuda) ← Varios │
 │                                 ya elegido │
 │  Efectivo ◦ Tarjeta  (si Tarjeta: cuál)    │
 │  ▸ Más detalles                            │
 │    Descripción · Tarjeta · Fecha · Mes     │
 │                                            │
 │  [        Guardar  $ 45.000        ]       │
 └────────────────────────────────────────────┘
```
Monto → (categoría, "Varios" viene preseleccionada) → Guardar: un gasto común son dos
toques más el monto. En Ingreso no hay chips de categoría. `Mes: Nov ⇄` alterna al mes
anterior en un toque. El
botón Guardar repite el monto para confirmar sin leer el campo. Al guardar: toast corto
("Gasto guardado"), cierre de la hoja, y si cruzó un umbral de presupuesto, el aviso
coral. Si `metodoPago === 'tc'` y no hay tarjetas, el selector ofrece "Agregar
tarjeta" que abre `/ajustes/tarjetas` encima.

**Editar movimiento (`/movimientos/:id`)**: misma hoja con los detalles ya desplegados
y botón "Eliminar" al final (confirmación). Si tiene `fijoId` o `metaId`, una nota
indica "Viene del fijo Arriendo" / "Aporte a Viaje" y lo que pasa al borrarlo.

**Gastos (`/gastos`)**
```
 ◀  Noviembre  ▶     Todo · Gastos · Ingresos · Tarjetas
 Presupuestos del mes (barras plegables)
 Hoy
   Varios      Almuerzo              - $ 28.000
   Casa        Internet · pagado 3 nov  - $ 15.000  ← mes ≠ fecha
 Ayer
   ...
```
Lista agrupada por `fecha` dentro del `mes` seleccionado (Todo/Gastos/Ingresos excluyen
los items `tc` pendientes, que viven en Tarjetas; los pagos de tarjeta sí aparecen).
Pestaña Tarjetas:
```
 Visa Bancolombia                 [ Pagar tarjeta ]
   Varios   Almuerzo   14 nov         $ 28.000
   Casa     Internet   16 nov         $ 95.000
   ACUMULADO PENDIENTE               $ 123.000
 Mastercard                        Pagada el 5 nov
   …                                  TOTAL PAGADO $ 410.000
```
Cada fila es un `Link` a su hoja de edición. Filas memorizadas (`React.memo`) con `key` estable; la lista no se
redibuja completa al tocar una fila.

**Fijos (`/fijos`)**: como la v1 (progreso del mes, Pendientes, Pagados) pero con
flechas de mes, fila tocable para editar (`/fijos/:id`), y "Terminar" en la hoja de
edición (pone `hasta`). El checkbox tilda/destilda para el mes seleccionado.

**Deudas y Metas**: mismas funciones de la v1 (plan bola de nieve / avalancha con
pago extra, prioridades de metas) rediseñadas; filas tocables para editar; aporte a
meta como hoja (`/metas/:id/aportar`) que crea el movimiento de 5.3.

**Reportes (`/reportes`)**: flechas de mes, estado financiero (con "Copiar"), gráficas
de 6 meses (Recharts, chunk aparte, con esqueleto mientras carga), presupuesto vs real.

**Más (`/mas`)**: lista con icono y descripción corta: Deudas, Metas, Reportes, Ajustes.

**Ajustes (`/ajustes`)**: nombre, ingreso de referencia, estrategia de deuda, Tarjetas
(›), Presupuestos (lista con › a cada categoría), Notificaciones de presupuesto
(toggle; pide permiso al activar; muestra "no disponible" si el navegador no lo
soporta o si la PWA no está instalada), Exportar JSON, Exportar CSV, Importar JSON,
Borrar todo, versión de la app y fecha de migración.

**Onboarding** **[Claude]**: una sola pantalla (nombre opcional + ingreso de referencia
opcional) para instalaciones nuevas. Andrés ya tiene `onboardingCompleto: true` y no la
verá.

**Banner "instala la app"**: se conserva, con el diseño nuevo, controlado por
`config.bannerInstalarCerrado`.

### 5.6 Rendimiento

- Suscripción por selector (zustand): cada pantalla lee solo lo que pinta.
- Selectores mensuales memorizados por `(mes)`; las listas usan `React.memo` y
  callbacks estables.
- Contador del saldo sin `setState` por frame.
- Vidrio (`backdrop-filter`) solo en tres superficies: tarjeta del saldo, botones de
  mes y barra inferior. Nunca en filas ni paneles con scroll.
- Recharts en chunk propio; Inicio no lo carga.
- Fuentes del sistema (ver `DESIGN.md`): cero peticiones de red por tipografía.
- Criterio de aceptación medible: con 2.000 movimientos generados en una prueba
  manual, el scroll de Gastos y el guardado de un movimiento no muestran tirones
  perceptibles en el iPhone de Andrés (se verifica en el preview de Vercel).

### 5.7 PWA y despliegue

- `vite-plugin-pwa` con `registerType: 'autoUpdate'`; `theme_color` y
  `background_color` del manifest pasan a los tokens de `DESIGN.md`
  (`#0E0F13`). Iconos actuales se conservan en esta fase (rediseñarlos es tarea
  aparte, opcional).
- `vercel.json` con rewrite SPA.
- **Orden de publicación:** (1) v1.1 en `master` con el botón "Exportar respaldo"
  (cambio mínimo, sin tocar nada más); Andrés exporta desde el iPhone. (2) Rama `v2`
  con todo lo demás. (3) Andrés prueba en el preview importando su respaldo. (4) Merge.
- Rama de trabajo `v2`; cada tarea del plan termina con `pnpm typecheck && pnpm lint &&
  pnpm test && pnpm build` en verde. Merge a `master` solo tras prueba en iPhone desde
  el preview, siguiendo `entrega-segura` (tag de rollback `v1-final` antes del merge).
- Primera carga de la v2 en el iPhone de Andrés = la migración real. Por eso la
  migración está probada contra una copia exacta de las formas v1 y conserva las claves
  v1 intactas.

## 6. Lo que queda en manos del constructor

- Estructura exacta de carpetas y nombres de componentes (sugerencia:
  `src/lib/` puro y probado, `src/store/`, `src/routes/`, `src/components/ui/`,
  `src/features/<pantalla>/`).
- Iconos concretos de `lucide-react` por tipo de deuda y pestaña, dentro de la lista
  permitida en `DESIGN.md` (los de las 4 categorías están fijados ahí).
- Duraciones y curvas de las animaciones (dentro de los rangos de `DESIGN.md`).
- Textos de ayuda, estados vacíos y mensajes de confirmación (en español, tono
  directo, sin emojis).
- Detalles de accesibilidad: tamaños táctiles ≥ 44 px, `aria-label` en botones de
  icono, foco visible.
- Orden de las tareas del plan, con la restricción de que los cimientos (TS, almacén +
  migración + pruebas, rutas, DESIGN.md en Tailwind) van antes que cualquier pantalla,
  y la primera pantalla rehecha es "Agregar movimiento" + "Gastos" (dolores 1, 2 y 5).

## 7. Decisiones que tomé sin preguntar (para que Andrés las revise)

1. **zustand** como almacén en memoria (en vez de Context + useReducer a mano).
2. **Fuentes del sistema** en vez de DM Sans / DM Serif de Google Fonts (es lo que
   usaban los mockups aprobados y evita red).
3. **Barra inferior** `Inicio · Gastos · (+) · Fijos · Más`.
4. **Aporte a meta cuenta como gasto del mes** (categoría "Ahorro").
5. **Fijos con `desde`/`hasta`** para terminar un fijo sin borrar historial.
6. **Destildar un fijo borra el movimiento que creó** (la v1 lo dejaba).
7. **Onboarding de una sola pantalla**.
8. **"Mis tarjetas" se mueve de Inicio a Ajustes.**
9. **Importar reemplaza todo** (con respaldo previo automático), no mezcla.
10. **CSV con `;` y BOM** para Excel en español.

Añadidas tras la revisión del constructor (2026-11-27):

11. **Hotfix v1.1 "Exportar respaldo" antes de la v2**, para probar la migración con los
    datos reales de Andrés en el preview y no estrenarla en producción.
12. **Saldo de deuda derivado** (`saldoRegistrado` − cuotas posteriores), con campo
    "Corregir saldo"; así editar o borrar una cuota cuadra solo.
13. **La migración enlaza los pagos de fijos con sus gastos** y les corrige el mes;
    borra los restos de la demo aunque tengan id UUID.
14. **Fijos migrados empiezan en el mes anterior a la migración**, para no inventar
    pendientes de meses viejos.
15. **Borrar una meta conserva sus aportes** como gastos de ahorro.
16. **El corrimiento de fechas de la v1 se migra tal cual** (no hay forma segura de
    corregirlo).

Aprobación de Andrés (2026-11-27): "Todo está bien", con un cambio **[Andrés]**: quitar
las categorías y dejar solo **Varios, Casa y Ahorro**. Derivadas de eso **[Claude]**:

17. ~~`'deuda'` oculta~~ → **[Andrés, esa noche] `'deuda'` es la cuarta categoría
    elegible.** Cuotas de deuda y pagos de tarjeta la llevan automáticamente.
18. **Los ingresos no llevan categoría** (`null`); se conservan `fuente` y `tipoIngreso`.
19. **"Varios" viene preseleccionada** en la hoja de agregar gasto.
20. **Presupuestos para Varios, Casa y Deuda** (no Ahorro).
21. **Mapa de migración de categorías v1**: vivienda/servicios → casa; ahorro → ahorro;
    deuda → deuda; el resto → varios.

Tras descubrir la v1 real de junio (2026-11-27, noche). **[Andrés]**: opción A, gastos
con tarjeta fuera del saldo hasta pagar, en su propia pestaña. Derivadas **[Claude]**:

22. **Modelo de tarjeta dentro de `movimientos`**: items `tc` con `pagadoCon`; el pago
    es un movimiento `deuda` con `liquidaTarjeta`. No hay colección aparte (una sola
    lista para editar, exportar y migrar).
23. **Los items `tc` cuentan en el presupuesto de su categoría** aunque no en el saldo.
24. **Items `tc` pagados: monto, mes y tarjeta bloqueados** (ya están dentro del pago).
25. **`cuotaManejo` se conserva**; el fijo de la deuda vale cuota + manejo y la cuota
    guarda `abonoCapital` para que el saldo derivado baje solo la parte de capital.
26. **`fc_presupuesto` se migra sumando límites por categoría v2.**
27. **El respaldo v1.1 exporta 9 claves**; la migración acepta cualquier subconjunto.
28. **Saldo neto del reporte sin doble conteo**: resta solo la deuda del mes que falta
    por pagar; y el texto separa "Compras con tarjeta (no salen de caja)" del "TOTAL
    GASTOS (caja)".
