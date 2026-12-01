# FinanzasCOP v2.1 — Categorías libres, tarros de presupuesto y avisos

> Documento de diseño. Construye sobre la rama `v2` (spec `2026-11-27-finanzas-v2-design.md`,
> `DESIGN.md`). Todo lo que no se menciona aquí sigue como en la v2.
> Decisiones de Andrés del 2026-11-30 (brainstorming con mockups en
> `referencias/mockup-v2-1-categorias-tarros-2026-11-30.html` y
> `referencias/mockup-v2-1-inicio-limpio-claro-oscuro-2026-11-30.html`; app de referencia en
> `referencias/app-referencia-2026-11-30/`). Lo marcado **[Claude]** lo decidí yo y Andrés puede
> vetarlo; lo marcado **[Andrés]** no se re-litiga.

## 1. Intención y por qué

Andrés vio otra app de finanzas y quiere dos cosas de ella en la suya: que los presupuestos se
vean **como barras que se van llenando** y que pueda **crear y quitar presupuestos**. Al
aterrizarlo quedó claro, en sus palabras, que "las categorías y presupuestos al fin y al cabo
es la misma cosa": una categoría es un nombre con un icono y, si quiere, un tope mensual.
Esto **reabre** la decisión del 27-nov de dejar cuatro categorías fijas (Varios, Casa, Ahorro,
Deuda): ahora las categorías son libres, las crea y borra él.

Además pidió que la app aproveche mejor la pantalla, "igual de limpio" que la referencia, y un
toque propio: en el modo oscuro, cada presupuesto es **un tarro de vidrio que se llena de agua**
(con onditas) en vez de columnas de colores. Y que los avisos de presupuesto se puedan
configurar: a qué porcentaje avisa cada categoría.

## 2. Metas, no-metas, anti-metas

**Metas**
- Categorías libres: nombre, icono de línea, color, presupuesto mensual opcional, porcentajes de
  aviso. Crear, editar, eliminar. Las que la app usa sola (Varios, Ahorro, Deuda) no se eliminan.
- Inicio rediseñado: mes en píldora, saldo grande sin tarjeta, píldoras pequeñas de gastos e
  ingresos, gráfica de presupuestos a todo el ancho, aviso de "sobre presupuesto" debajo.
- Gráfica de presupuestos: en oscuro, tarros de agua con olas; en claro, columnas planas con
  color por categoría y borde punteado. Toca una columna y ves esa categoría en Gastos.
- Gastos: la misma gráfica compacta incluyendo categorías sin presupuesto, filtro por categoría,
  lista sin tarjetas con la fecha en chip.
- Avisos por porcentaje configurables por categoría, con valores por defecto en Ajustes, una
  vez por porcentaje y mes, dentro de la app y como notificación del sistema si hay permiso.
- Tema claro además del oscuro, elegible en Ajustes (oscuro por defecto). **[Claude, pendiente
  de veto de Andrés]**: el mockup aprobado tenía las dos pieles; si Andrés dice "solo oscuro",
  se quita §5.7 y el campo `color` de la categoría deja de mostrarse.
- Migración automática del almacén v2 (`fc_v2`, versión 2) a la versión 3 sin perder nada; la
  importación acepta respaldos v1, v2 y v3.

**No-metas (esta versión)**
- Servidor, cuentas, listas compartidas, avisos con la app cerrada (siguen descartados).
- Modo "Simple / Avanzada", listas múltiples privadas, fijos que se registran solos, registro
  por Apple Pay / Atajos. Son las siguientes conversaciones, una por una.
- Subcategorías, categorías para ingresos, presupuestos distintos por mes.

**Anti-metas**
- Que la migración de las 633 transacciones reales de Andrés cambie un solo monto, mes o
  categoría más allá del renombre de campo.
- Que las olas traben el scroll o gasten batería: nada de JavaScript por frame; CSS puro,
  pocas capas, apagadas con `prefers-reduced-motion`.
- Emojis como iconos, colores sueltos fuera de tokens, vidrio fuera de las superficies
  permitidas.

## 3. Restricciones

- Mismo stack y mismas reglas de la v2 (TypeScript estricto, Vitest, `pnpm typecheck && lint &&
  test && build` en verde por tarea, `git add` por ruta, fixture `v1-real.json` fuera de git).
- Solo local (`localStorage`, clave `fc_v2`). Las claves de la v1 no se tocan.
- PC con poca RAM: un solo proceso de dev/test a la vez.
- Andrés prueba desde el iPhone; la rama se publica como preview de Vercel y, con su OK, se
  mezcla a `master` (producción). Él autorizó mezclar v2 + v2.1 juntas el 2026-11-30.

## 4. Enfoques considerados

- **A. Categorías como entidad propia, con presupuesto y avisos dentro; migración v2→v3.**
  **[Andrés: elegido]**. Un movimiento apunta a una categoría por id. Borrar una categoría manda
  sus movimientos a Varios. Toca modelo, migración, formulario de movimiento y las pantallas.
- B. Mantener las cuatro categorías fijas y solo cambiar la forma de las barras. Descartado por
  Andrés: "agregar nuevos" no tiene sentido con tres topes fijos.
- C. Presupuestos con nombre propio separados de las categorías (un gasto elige categoría y,
  aparte, presupuesto). Descartado: dos conceptos para una sola cosa; Andrés lo rechazó
  explícitamente.

## 5. Decisiones

### 5.1 Modelo de datos (versión 3 del almacén)

`VERSION_ALMACEN = 3`. Cambios sobre `src/lib/tipos.ts`:

```ts
export type ColorCategoria = 'gris' | 'amarillo' | 'durazno' | 'rosa' | 'menta' | 'azul' | 'cian'
export type PorcentajeAviso = 50 | 70 | 80 | 90 | 100
export const PORCENTAJES_AVISO: readonly PorcentajeAviso[] = [50, 70, 80, 90, 100]

export interface Categoria {
  id: string              // 'varios' | 'ahorro' | 'deuda' | 'casa' para las migradas; UUID para las nuevas
  nombre: string          // 1–24 caracteres, sin espacios en los extremos, único (sin distinguir mayúsculas)
  icono: string           // clave de ICONOS_CATEGORIA (src/lib/iconos.ts); lucide, nunca emoji
  color: ColorCategoria   // se usa en el tema claro y en los círculos de icono del tema claro
  presupuesto: number | null   // pesos enteros > 0, o null = sin presupuesto
  avisos: PorcentajeAviso[]    // ordenados ascendente, sin repetidos; ignorados si presupuesto === null
  sistema: 'varios' | 'ahorro' | 'deuda' | null  // las tres no se eliminan; ver reglas
  orden: number           // posición en listas y chips (0..n), entero
}
```

- `Movimiento.categoria: CategoriaGasto | null` pasa a **`categoriaId: string | null`** (null en
  ingresos). `Fijo.categoria` pasa a **`categoriaId: string`**.
- `Presupuesto` y `Almacen.presupuestos` **desaparecen**: el presupuesto vive en la categoría.
- `Almacen` gana `categorias: Categoria[]` y `avisosDisparados: Record<Mes, Record<string,
  PorcentajeAviso[]>>` (qué porcentajes ya se avisaron, por mes y categoría; se podan los meses
  anteriores a `mesActual − 3` al guardar).
- `Config` gana `avisosPorDefecto: PorcentajeAviso[]` (inicial `[80, 100]`), `sonidoAvisos:
  boolean` (inicial `true`) y `tema: 'oscuro' | 'claro' | 'auto'` (inicial `'oscuro'`).
- Los tipos `CategoriaGasto`, `CategoriaElegible`, `CategoriaPresupuesto` y las constantes
  `CATEGORIAS_ELEGIBLES`, `CATEGORIAS_PRESUPUESTO`, `ETIQUETA_CATEGORIA`, `ICONO_CATEGORIA`
  **se eliminan**. En su lugar: `CATEGORIA_VARIOS = 'varios'`, `CATEGORIA_AHORRO = 'ahorro'`,
  `CATEGORIA_DEUDA = 'deuda'` (ids de las de sistema) y funciones en `src/lib/categorias.ts`:
  `categoriaPorId(categorias, id)`, `categoriasElegibles(categorias)` (todas, en `orden`),
  `categoriasConPresupuesto(categorias)`, `validarCategoria(datos, categorias, idActual?)`,
  `categoriasIniciales()` (las cuatro de abajo), `nombreCategoria(categorias, id)` (Varios si
  no existe).

**Categorías iniciales** (almacén vacío nuevo y migración v2→v3), en este `orden`:

| id | nombre | icono | color | presupuesto | sistema |
|---|---|---|---|---|---|
| `varios` | Varios | `receipt` | gris | el que tenía | `'varios'` |
| `casa` | Casa | `home` | amarillo | el que tenía | null (se puede borrar) |
| `ahorro` | Ahorro | `piggy-bank` | cian | null | `'ahorro'` |
| `deuda` | Deuda | `credit-card` | azul | el que tenía | `'deuda'` |

`avisos` inicial = `config.avisosPorDefecto` (`[80, 100]`).

**Iconos elegibles** (`ICONOS_CATEGORIA: Record<string, LucideIcon>` en `src/lib/iconos.ts`,
18 claves, en este orden en la cuadrícula): `receipt`, `home`, `utensils`, `coffee`,
`shopping-bag`, `shopping-cart`, `car`, `bus`, `fuel`, `wine`, `gift`, `dumbbell`, `heart-pulse`,
`smartphone`, `shirt`, `lightbulb`, `plane`, `graduation-cap`, más `piggy-bank` y `credit-card`
(solo para Ahorro y Deuda; se muestran en la cuadrícula igual). Una clave desconocida al
renderizar cae a `receipt`.

### 5.2 Migración v2 → v3 y compatibilidad

**Dónde está cada cosa hoy:** producción (`master`) corre la **v1** (claves `fc_*`); la v2 solo
existe en la rama y en el preview, que Andrés nunca abrió. Por eso el camino principal es
**v1 → v2 → v3 en una sola carga** (`cargarInicial`), y se prueba con `v1-real.json`. El camino
v2 → v3 (un `fc_v2` con `version: 2`) solo se da en el preview o en una copia local; se cubre
igual, con pruebas sintéticas.

- Se congela el tipo **`AlmacenV2`** en `src/lib/migracion.ts` (copia literal de las interfaces
  de la v2: `MovimientoV2` con `categoria`, `FijoV2`, `PresupuestoV2`, `ConfigV2`, `version: 2`).
  `migrarDesdeV1` pasa a devolver `AlmacenV2` sin cambiar su lógica; la cadena es
  `migrarV2aV3(migrarDesdeV1(datos, ahora, avisos), avisos)`.
- `migrarV2aV3(a: AlmacenV2, avisos: string[]): Almacen` — mismo estilo que `migrarDesdeV1`:
  devuelve el almacén v3 y empuja mensajes al array `avisos`.
- En `src/store/persistencia.ts`, `leerV2` deja de tratar `version: 2` como corrupto: si
  `version === 2`, primero intenta guardar una copia íntegra en **`fc_v2_respaldo_v3`** (solo si
  no existe; nunca se sobreescribe), luego migra y **escribe el v3 de inmediato** con
  `escribirSeguro` (no espera al persistor, que solo escribe cuando algo cambia; si no, la app
  migraría en cada apertura). Si la copia o la escritura fallan por falta de espacio, la app
  **sigue con el v3 en memoria** y agrega el aviso "No se pudo guardar la copia de seguridad;
  exporta un respaldo" (`MENSAJE_SIN_COPIA` existente). `version` desconocida o `> 3` sigue
  siendo "corrupto" como hoy. La migración v1 → v2 → v3 escribe el v3 igual que hoy escribe el
  v2.
- **Service worker viejo:** un bundle v2 cacheado que arrancara con `fc_v2` ya en `version 3`
  lo trataría como corrupto (lo copia a `fc_v2_corrupto` y arranca vacío). En producción no
  puede pasar (allí no hay v2); en el preview, Andrés no llegó a instalarlo. Se deja anotado; la
  v3 no puede arreglar el código de la v2. **[Claude]**: no se añade mitigación.
- `migrarV2aV3`:
  1. `categorias = categoriasIniciales()` con `presupuesto` tomado de `presupuestos[]`
     (`varios`, `casa`, `deuda`; `ahorro` null) y `avisos = [80, 100]`.
  2. Cada `movimiento.categoria` → `categoriaId` con el mismo string (null queda null). Si un
     movimiento trae un valor fuera de las cuatro (no debería), va a `'varios'` y se agrega un
     aviso de carga.
  3. Cada `fijo.categoria` → `categoriaId` igual.
  4. `presupuestos` se elimina; `avisosDisparados = {}`; `config` gana los tres campos nuevos
     con sus valores iniciales; `version = 3`.
  5. Devuelve el `Almacen` v3 (ver firma arriba).
- La prueba real con `test/fixtures/v1-real.json` (si existe) debe dar `version 3`, 4
  categorías, el presupuesto de Varios en 700.000, 752 movimientos con `categoriaId` y cero
  avisos.
- `interpretarImportacion` acepta: respaldo v1 (`esRespaldoV1`, `formato: 'fc-respaldo-v1'`,
  como hoy), almacén `version: 2` (se migra con `migrarV2aV3`) y `version: 3`; rechaza `> 3`
  con el mensaje actual "versión más nueva" y `version: 1` suelto sigue rechazado (el test
  existente de `{"version":3}` cambia a `{"version":4}`). `validarAlmacenV3` comprueba forma de
  `categorias` (id y nombre string, presupuesto number|null, avisos array) y que todo
  `categoriaId` no nulo exista en `categorias`; si no existe, el import **no falla**: ese
  movimiento se reasigna a `varios` y se cuenta en el aviso "N movimientos sin categoría
  pasaron a Varios".
- `tieneDatos` (`persistencia.ts`) y `MIEMBROS_ARRAY` (`exportar.ts`) cambian `presupuestos`
  por `categorias`. `tieneDatos` es verdadero si alguna colección de datos tiene elementos **o**
  si `categorias` se aparta de las iniciales: alguna con `presupuesto !== null`, o alguna con
  `sistema === null` e `id !== 'casa'`. Así "Borrar todo" e importar siguen haciendo copia
  cuando lo único que hay son categorías con tope.
- `exportarCSV`: la columna `categoria` escribe el **nombre** de la categoría, no el id.
- "Rehacer migración" (Ajustes) rehace v1 → v2 → v3.

### 5.3 Reglas de negocio

**Categorías** (acciones puras en `src/lib/acciones.ts`, expuestas en el store):
- `agregarCategoria(a, datos)`: valida nombre (1–24, único sin mayúsculas ni espacios
  extremos), icono existente, color válido, presupuesto `null` o entero > 0, avisos subconjunto
  ordenado de `PORCENTAJES_AVISO`. `id = crypto.randomUUID()`, `sistema = null`, `orden` = el
  mayor + 1 pero **antes** de `ahorro` y `deuda`: Varios y las del usuario primero, Ahorro y
  Deuda siempre al final (se reordena al insertar).
- `editarCategoria(a, id, datos)`: mismas validaciones; `sistema` e `id` no cambian. Al quitar
  el presupuesto (`null`) se borra `avisosDisparados[*][id]`.
- `eliminarCategoria(a, id)`: rechaza con `ErrorAccion` si `sistema !== null` o si `id ===
  'varios'`. Reasigna a `'varios'` todo movimiento y fijo con ese `categoriaId`, borra sus
  `avisosDisparados` y la quita. Devuelve cuántos movimientos y fijos movió (la hoja lo dice en
  la confirmación **antes** de borrar: "¿Eliminar 'Comida'? Sus 48 gastos y 1 fijo pasarán a
  Varios.").
- `reordenarCategorias(a, ids)` **[Claude]**: no hay UI de arrastre en esta versión; el orden
  es el de creación. La función existe para no cerrar la puerta, sin pantalla.
- Lo que la app pone sola sigue igual pero por id: cuotas de deuda, `sincronizarFijosConDeudas`
  y `pagarTarjeta` usan `CATEGORIA_DEUDA`; `aportarAMeta` usa `CATEGORIA_AHORRO`. Ingresos:
  `categoriaId: null`.
- `normalizarMovimiento` valida que `categoriaId` exista en `a.categorias` ("Elige una
  categoría válida"). Lo mismo en `agregarFijo` / `editarFijo`.
- Ahorro **no** puede tener presupuesto (la hoja no muestra el interruptor; la acción rechaza
  `presupuesto !== null` para `sistema === 'ahorro'`). **[Claude]**: un tope sobre el ahorro se
  leería al revés ("te pasaste de ahorrar"); si Andrés quiere metas de ahorro, ya están las
  Metas.

**Selectores** (`src/lib/selectores.ts`):
- `gastadoPorCategoria(movs, mes, categorias): Record<string, number>` con una clave por
  categoría existente (0 si nada), misma regla que hoy (incluye compras con tarjeta
  pendientes; cuenta por `mes` del movimiento); excluye los pagos de tarjeta (`liquidaTarjeta`)
  desde v2.1.1.
- `estadoCategoria(cat, gastado): { pct: number; alerta: boolean; excedido: boolean; sobre:
  number }` donde `pct` es entero redondeado (puede pasar de 100), `alerta = pct >= 80`
  (**fijo**: el rojo visual significa "cerca del tope"; los porcentajes de aviso son otra
  cosa y no mueven el color **[Claude]**), `excedido = pct >= 100`, `sobre = max(0, gastado −
  presupuesto)`. Sin presupuesto: `pct 0`, `alerta false`, `excedido false`, `sobre 0`.
- `resumenSobrePresupuesto(categorias, gastado): { total: number; excedidas: Categoria[] }`
  para la línea roja de Inicio y Gastos.
- `datosGrafica(categorias, gastado, incluirSinPresupuesto): ColumnaGrafica[]` →
  `{ categoria, gastado, presupuesto, pct, alturaTarro (0–1), alturaAgua (0–1), excedido,
  alerta }`. Escala: `maxValor = max(todos los presupuestos, y si `incluirSinPresupuesto`
  también los gastados de las que no tienen)`. `alturaTarro = max(0.4, presupuesto /
  maxValor)` para las que tienen presupuesto; `alturaAgua = min(1, gastado / presupuesto)`.
  Sin presupuesto: `alturaTarro = max(0.25, gastado / maxValor)`, `alturaAgua = 1`. Orden:
  primero las que tienen presupuesto (en `orden`), luego las que no (solo con gastado > 0).
  En Gastos (`incluirSinPresupuesto`): máximo 8 columnas; si hay más, las de menor gasto **sin
  presupuesto** se agrupan en una columna "Otras" (icono `receipt`, no tocable); "Otras" se
  agrega aunque las columnas con presupuesto ya llenen `maxColumnas`. Las que tienen
  presupuesto nunca se agrupan: si pasan de 5, la rejilla de la gráfica hace **scroll
  horizontal** (columnas de 68 px de ancho fijo, `scroll-snap-type: x proximity`, sin barra
  visible) tanto en Inicio como en Gastos.

**Avisos de presupuesto** (`src/lib/presupuestos.ts` + store):
- `porcentajesCruzados(antes, despues, presupuesto, avisos, yaDisparados): PorcentajeAviso[]`:
  los `p` de `avisos` tales que `antes < presupuesto·p/100 <= despues` y `p ∉ yaDisparados`.
  Se marcan **todos** los cruzados como disparados, pero se muestra **solo el mayor** (si un
  gasto grande cruza 80 y 100 a la vez, un solo aviso: "al 100 %").
- Se evalúa en el store después de **toda** acción que añade o sube un gasto con categoría
  presupuestada: `agregarMovimiento`, `editarMovimiento` (cambio de monto, mes o categoría;
  se evalúa contra la categoría y mes de destino), `tildarFijo`, `pagarTarjeta`. Bajar un
  gasto nunca avisa ni "desdispara" nada. **[Claude]**: `avisosDisparados` no se limpia al
  editar hacia abajo; si el gasto vuelve a subir y cruza de nuevo, no repite el aviso ese mes.
- Mensaje: título `"{Nombre} al {p} %"`, cuerpo `"Llevas $ {gastado} de $ {presupuesto} en
  {mes en minúsculas}"`. Dentro de la app: tarjeta flotante arriba (nuevo componente
  `AvisoFlotante`, ver §5.6) 4 s, cola de uno; **sale siempre**, con el interruptor de
  notificaciones encendido o apagado (como el toast de hoy), y `avisosDisparados` se marca
  siempre. Sistema: `showNotification(título, { body, tag: 'presupuesto-{id}-{mes}-{p}',
  silent: !config.sonidoAvisos })` solo si `config.notificacionesPresupuesto` y permiso
  `granted`.
- "Probar un aviso" (Ajustes): dispara el mismo camino con la primera categoría presupuestada
  (o Varios con valores de ejemplo) al 80 %, sin marcar nada en `avisosDisparados`.
- Avisos por defecto: `config.avisosPorDefecto` se aplica a categorías **nuevas**; cambiarlo
  no toca las existentes (la hoja de cada una manda).

### 5.4 Navegación

Rutas nuevas o cambiadas (`src/routes/router.tsx`); el resto igual:

| Ruta | Pantalla / hoja |
|---|---|
| `/categorias` | Pantalla Categorías (lazy). Hijas: `hojasComunes()`, `nueva` → `HojaCategoria modo="nueva"`, `:id` → `HojaCategoria modo="editar"` |
| `/ajustes/categorias` | redirige a `/categorias` (conserva `?mes`) |
| `/ajustes/presupuestos/:c`, `/presupuestos/:categoria` y `presupuestos/:categoria` en `hojasComunes` | **se eliminan** (HojaPresupuesto se borra) |
| `/gastos?cat=<id>` | filtro por categoría (ver §5.5 Gastos). `cat` se conserva al abrir y cerrar hojas igual que `filtro` |
| `hojasComunes()` gana `mes` → `HojaMes` (selector de mes, `handle { hoja: true }`) |

- Tocar una columna de la gráfica navega a `/gastos?mes=…&cat=<id>` (desde Inicio) o aplica
  el filtro in situ (desde Gastos). Las columnas sin presupuesto en Gastos también filtran.
  La columna "Otras" no hace nada.
- Más gana la fila "Categorías" (icono `tags`); Ajustes gana la fila "Categorías" en vez de la
  sección "Presupuestos".

### 5.5 Pantallas

**Cabecera con mes (`CabeceraMes`, reemplaza `SelectorMes` en Inicio, Gastos, Fijos y
Reportes)** — píldora de vidrio a la izquierda con el nombre del mes (`"Noviembre"`; con el año
solo si no es el actual: `"Marzo 2025"`) y `chevron-down`; tocarla abre `HojaMes` (hoja con la lista de meses desde el menor entre
`mesActual − 12` y el mes más antiguo con movimientos, hasta el mayor entre `mesActual + 2` y el
mes más futuro con movimientos; el actual marcado; "Hoy" arriba para volver). A la derecha, 0 a 2 botones redondos de 40 px (`--pill`) que cada pantalla define.
El vidrio permitido pasa de `SelectorMes.tsx` a `CabeceraMes.tsx` (actualizar
`test/diseno.test.ts`). **[Claude]**: desaparecen las flechas ◀ ▶; con 14 meses en una hoja se
llega igual de rápido y la cabecera queda limpia como pidió.

**Inicio** (de arriba abajo, sin tarjeta de vidrio del saldo; `TarjetaSaldo` y
`TarjetaVidrio` se borran si nadie más los usa):
1. `CabeceraMes` con botones Reportes (`chart-no-axes-column`) y Ajustes (`settings`).
2. Bloque saldo, centrado: micro `"TE QUEDA ESTE MES"` (si el saldo es negativo: `"TE PASASTE
   ESTE MES"`), número 42 px / 700 con `$` de 20 px en `--text-2` delante; en oscuro el número va
   en `--neon` con `--glow-texto`, en claro en `--text`; negativo en `--alert` sin glow. Debajo,
   dos píldoras de 12 px / 600 sobre `--pill`: punto `--alert` + "Gastos" + monto, punto
   `--neon` (claro: `--ok`) + "Ingresos" + monto. Contador animado del saldo se mantiene.
3. `GraficaPresupuestos` (§5.6) a todo el ancho, 300 px de alto, solo categorías con
   presupuesto. Si ninguna tiene presupuesto: `EstadoVacio` compacto "Ponle un tope a una
   categoría" con botón a `/categorias`.
4. Línea roja `resumenSobrePresupuesto`: una excedida → `"Comida: $ 112.000 sobre el
   presupuesto"`; varias → `"$ 318.000 sobre presupuesto en 2 categorías"`; ninguna → nada.
5. Aviso de fijos atrasados (igual que hoy) y tarjeta "Fijos del mes" (igual que hoy).
6. Últimos 5 movimientos del mes con el estilo de lista nuevo (§5.6). `EstadoVacio` si no hay.
7. `BannerInstalar`, `<Outlet/>`.
Se elimina la rejilla de accesos Deudas / Metas / Reportes **[Claude]**: Reportes y Ajustes
están en la cabecera y Deudas / Metas en Más; la pantalla gana aire.

**Gastos**:
1. `CabeceraMes` con botón Tarjetas (`credit-card`) a la derecha → `?filtro=tarjetas` (misma
   vista `PanelTarjetas` de hoy).
2. Bloque total: micro `"GASTADO EN {MES}"` y número 34 px en `--text` (sin glow). Con
   `?filtro=ingresos`: `"INGRESOS EN {MES}"`.
3. `GraficaPresupuestos compacta` (190 px) con `incluirSinPresupuesto`, sin porcentaje bajo
   cada columna (solo icono y monto). Oculta con `filtro=tarjetas` o `filtro=ingresos`.
4. Chips en una fila con scroll horizontal: `Todos`, `Ingresos`, y una chip por categoría con
   gasto > 0 en el mes (icono + nombre, en `orden`). Chip activa = `--neon` con texto
   `--neon-ink` (claro: `--accent`). `cat` y `filtro` son excluyentes: elegir una categoría
   limpia `filtro`; elegir Ingresos/Tarjetas limpia `cat`.
5. Lista agrupada por fecha: chip de fecha `"30/11/26"` (`--pill`, 12 px) y filas sin tarjeta.
`PanelPresupuestos.tsx` y su estado plegado en `sessionStorage` se eliminan.

**Categorías** (`/categorias`, título "Categorías", botón atrás):
- Sección micro "CON PRESUPUESTO": filas (icono en círculo con el color de la categoría en claro,
  `--card-2` en oscuro; nombre; subtítulo `"$ 700.000 al mes"`; `chevron-right`) → `/categorias/:id`.
- Sección "SIN PRESUPUESTO": igual; subtítulo Varios `"Recibe lo que no tiene categoría"`,
  Ahorro `"Aportes a metas"`, Deuda `"Cuotas y pago de tarjetas"`, resto `"Sin tope"`. Las de
  sistema llevan etiqueta `"de la app"` en vez de chevron pero **sí** abren su hoja (nombre,
  icono y color editables; presupuesto en Deuda sí, en Ahorro no).
- Botón píldora `--neon` "Nueva categoría" (`plus`) → `/categorias/nueva`.

**HojaCategoria** (nueva / editar): título = nombre (o "Nueva categoría"); `CampoTexto`
Nombre (autofocus en nueva, máximo 24); cuadrícula de iconos 6 por fila (`ICONOS_CATEGORIA`,
seleccionado con borde `--neon`; en claro, fondo del color elegido); fila de 7 círculos de
color (solo visible cuando el tema efectivo es claro; en oscuro se guarda el valor actual sin mostrarlo);
`Toggle` "Presupuesto mensual" + `CampoMonto` (visible con el toggle; oculto todo en Ahorro);
"Avisarme cuando llegue al" con chips `50 / 70 / 80 / 90 / 100 %` multi-selección (visible solo
con presupuesto; nueva categoría arranca con `avisosPorDefecto`); nota de 12 px "El aviso sale
al registrar el gasto que cruza la línea, con la app abierta"; `BotonPrimario` Guardar
(deshabilitado si nombre vacío, presupuesto activo en 0 o nombre repetido); `BotonPeligro`
"Eliminar categoría" (solo `sistema === null`), con `Confirmar` que incluye el conteo.

**HojaMovimiento / HojaFijo**: chips de categoría desde `categoriasElegibles(categorias)` en
`orden`, icono por `icono`; preselección `varios`. Nada más cambia.

**Ajustes**: sección "Categorías" (`Fila` → `/categorias`, subtítulo "Nombres, iconos,
presupuestos y avisos") reemplaza "Presupuestos". Sección "Notificaciones": `Toggle` "Avisos de
presupuesto" (igual), debajo "Porcentajes por defecto para categorías nuevas" con las mismas
chips, `Toggle` "Sonido", `Fila` "Probar un aviso". Sección nueva "Apariencia" **[Claude]**:
chips `Oscuro / Claro / Automático` → `config.tema`. Resto igual.

**Más**: fila "Categorías" entre Metas y Reportes.

**Reportes**: "Presupuesto vs real" recorre `categoriasConPresupuesto`. `Graficas` reparte por
categoría con nombre; colores: en claro los de cada categoría, en oscuro la escala actual
(neón + grises) por ranking. `EstadoFinanciero` lista por nombre.

### 5.6 Componentes nuevos (`src/components/ui/` salvo que se diga)

- **`GraficaPresupuestos`** (`src/features/presupuestos/GraficaPresupuestos.tsx`): props
  `{ columnas: ColumnaGrafica[]; compacta?: boolean; onTocar?: (id) => void }`. Lee el tema
  efectivo (`useTemaEfectivo`) y renderiza `Tarro` (oscuro) o `ColumnaPlana` (claro) por columna, en
  una rejilla `grid-auto-columns: 1fr`, separación 12 px, alineadas abajo. Caption bajo cada
  columna: círculo de 30 px con el icono, monto corto (`812k`, `1,16M`, regla en
  `formatCorto` nueva en `dinero.ts`: < 1.000 → tal cual; < 1.000.000 → `k` sin decimales;
  ≥ 1.000.000 → `M` con hasta dos decimales sin ceros finales (`1,16M`, `1M`)), porcentaje (no en compacta). Porcentaje en
  `--alert` si `alerta`. La columna/el agua nunca supera el 100 % del área de la gráfica; el
  exceso se muestra con el porcentaje en rojo y, en claro, sobresaliendo del contorno hasta
  1,15×. Cada columna es un `<button>` con `aria-label` "{nombre}: {pct} % de
  {presupuesto}" (o "{nombre}: {gastado}, sin presupuesto").
- **`Tarro`**: contenedor con fondo `--glass` y borde `--glass-line` 1,5 px (**sin
  `backdrop-filter`**: el tarro va dentro de contenido con scroll), radio 22 px, `overflow:
  hidden`, un reflejo (línea vertical 3 px a la izquierda, `rgba` vía token `--vidrio-reflejo`);
  dentro, `.agua` absoluta abajo con `height = alturaAgua`, fondo degradado `--agua` →
  `--agua-2` (tokens nuevos = lima y lima oscuro), `box-shadow` `--glow-agua`; dos `.ola`
  (SVG `<symbol id="ola">` 1200×12, `preserveAspectRatio="none"`, ancho 200 %) encima del
  agua, animación `translateX(0 → −50 %)` 7 s y 11 s lineal infinita, la segunda en reversa y
  al 55 % de opacidad; brillo: línea de 1 px blanca al 35 % a 3 px del borde superior del agua.
  `excedido`: agua y olas en `--agua-alert` / `--agua-alert-2`, borde del tarro
  `--alert` al 45 %, y un degradado de 10 px en la boca del tarro ("derrame"). `alerta` sin
  `excedido`: agua lima, solo el porcentaje en rojo. Sin presupuesto: borde punteado `--line`,
  sin reflejo, agua `--card-2` sin olas ni brillo. `@media (prefers-reduced-motion: reduce)`
  apaga las olas (quedan quietas). **Nada de JS por frame; `will-change: transform` en las
  olas.** Es la única animación en bucle de la app; DESIGN.md §8 se actualiza con esta
  excepción.
- **`ColumnaPlana`** (tema claro): fondo del color de la categoría (`--cat-{color}-bg`), radio
  22 px, altura `alturaAgua · alturaTarro` relativa al contenedor; detrás, el contorno
  punteado del presupuesto (`alturaTarro`) en `--text-3`; si `excedido`, la columna sobresale
  del contorno (altura `min(1.15, gastado/presupuesto) · alturaTarro`). Icono, monto y
  porcentaje **dentro** de la columna abajo (tinta `--cat-{color}-ink`).
- **`CabeceraMes`** y **`HojaMes`** (§5.5).
- **`AvisoFlotante`**: tarjeta `--card` con borde `--line`, radio 20 px, 12 px desde los bordes,
  arriba bajo el safe-area, icono de la categoría en cuadrado `--neon` 36 px, título 14 px / 600
  y cuerpo 13 px `--text-2`; entra con `translateY` 220 ms; se va sola a los 4 s o al tocarla
  (navega a `/gastos?cat=`). Vive en `src/store/avisos.ts` (como `toasts.ts`). Los toasts de
  umbral actuales se reemplazan por esto.
- **`ChipFecha`** (chip de fecha de la lista), **`BotonRedondo`** (40 px, `--pill`, icono).
- **`PildoraResumen`** (las dos píldoras del saldo).
- `BarraProgreso` se mantiene para Fijos, Deudas, Metas y Reportes.

### 5.7 Tema claro y tokens

- `src/styles/tokens.css`: los tokens actuales quedan como valores de `:root` (oscuro).
  `:root[data-tema="claro"]` redefine `--bg #FAFAFC`, `--card #FFFFFF`, `--card-2 #F1F2F6`,
  `--line #E6E7EC`, `--text #1F2033`, `--text-2 #7A7D8A`, `--text-3 #B0B3BE`, `--neon
  #1F2033` (en claro el "acento" es tinta oscura: botón `+`, chips activas, botón primario),
  `--neon-ink #FFFFFF`, `--alert #E5484D`, `--ok #2FA66A` (nuevo; en oscuro `= --neon`),
  `--glass rgba(255,255,255,.75)`, `--glass-line rgba(0,0,0,.06)`, `--glow-neon` y
  `--glow-texto` = `none`, aurora con `--o: 0` (oculta).
- Tokens nuevos en ambos temas: `--pill` (oscuro `= --card-2`; claro `#F1F2F6`), `--agua`,
  `--agua-2`, `--agua-alert`, `--agua-alert-2`, `--glow-agua`, `--vidrio-reflejo`, y por cada
  `ColorCategoria` un par `--cat-{color}-bg` / `--cat-{color}-ink` (claro: durazno `#FFE0C2` /
  `#B55A12`, amarillo `#FFF1BF` / `#9A7400`, rosa `#FFD3E4` / `#B9306C`, menta `#D4F3E2` /
  `#1E7A4E`, azul `#DCE6FF` / `#2B4FB8`, cian `#D9F2F5` / `#1B7A88`, gris `#ECEDF2` /
  `#5F6370`; oscuro: todos `bg = --card-2`, `ink = --text`, porque en oscuro no hay color por
  categoría **[Andrés: "en lugar de que salgan los colores, que sea agua"]**).
- `tailwind.config.ts` mapea los tokens nuevos. `test/diseno.test.ts` sigue prohibiendo hex y
  `rgb()` en componentes; los valores viven solo en `tokens.css`.
- `useTema()` (`src/lib/tema.ts` + hook): aplica `data-tema` en `<html>` según `config.tema`;
  `'auto'` sigue `prefers-color-scheme` y escucha cambios. El `<meta name="theme-color">` se
  actualiza al cambiar (`#0E0F13` / `#FAFAFC`); el del manifest es estático y se queda oscuro.
  El allowlist de `backdrop-filter` en `test/diseno.test.ts` pasa a `CabeceraMes.tsx` y
  `BarraInferior.tsx` (`TarjetaVidrio.tsx` y `SelectorMes.tsx` se borran). Oscuro por defecto; el primer
  render antes de cargar el almacén es oscuro (no hay parpadeo porque el fondo base es oscuro).
- `DESIGN.md` se actualiza: §1 "Modo único: oscuro" pasa a "Oscuro por defecto; claro
  opcional con estos tokens"; colores de categoría; tarros y olas (§8 excepción única);
  cabecera con píldora de mes; `--ok`.

### 5.8 Rendimiento y PWA

- Olas: 2 SVG por tarro, máximo 8 tarros, CSS `transform` solo. Medir en el iPhone de Andrés al
  cerrar (T de gate): scroll de Inicio y Gastos sin tirones; si tira, bajar a una ola por tarro.
- La gráfica no entra en el chunk de Recharts; es DOM + CSS.
- Carga inicial: meta ≤ 125 kB gzip (hoy 118). Si el tema claro o los iconos nuevos la pasan,
  los iconos de categoría van en un chunk aparte cargado con la hoja.
- Versión de la app `2.1.0` en `package.json`; el toast "App actualizada" de la PWA sigue igual.

### 5.9 Publicación

1. Rama `v2-1` desde `v2`. Al terminar: revisión final de rama, ola de fixes, merge `--no-ff`
   `v2-1 → v2`, push → preview de Vercel.
2. Andrés prueba en el preview (importando su respaldo real) o, como ya autorizó, se mezcla
   directo: `git tag v2.1.0`, merge `--no-ff v2 → master`, push con tags. Seguir
   `entrega-segura`. Producción (hoy v1) migra **v1 → v2 → v3** en la primera apertura; las
   claves `fc_*` de la v1 quedan intactas como red, y "Rehacer migración" en Ajustes rehace la
   cadena completa.
3. Pendientes de Andrés que siguen: tag `v1-final`, repo a privado, renombrar carpeta.

## 6. Lo que queda en manos del constructor

- Forma exacta del SVG de la ola, del reflejo del tarro y del "derrame"; el mockup
  `referencias/mockup-v2-1-categorias-tarros-2026-11-30.html` es la referencia visual.
- Cómo se anima la entrada del agua al cambiar de mes (propuesta: `transition: height 400 ms`).
- Nombres de archivos y división en componentes dentro de lo dicho.
- Textos de estados vacíos y de confirmaciones, con el tono de DESIGN.md §9.
- Cómo se hace scroll horizontal de chips sin barra visible.

## 7. Decisiones que tomé sin preguntar (para que Andrés las revise)

1. Tema claro incluido con ajuste Apariencia (oscuro por defecto). **Pregunta abierta** (ya
   hecha; si dice "solo oscuro", se quita §5.7 y los colores de categoría).
2. Ahorro no puede tener presupuesto. Deuda sí (como en la v2).
3. Varios no se puede borrar (es donde caen los gastos de categorías borradas) pero sí
   renombrar.
4. Sin reordenar categorías por arrastre; el orden es el de creación, con Ahorro y Deuda al
   final.
5. Desaparecen las flechas ◀ ▶ del mes; la píldora abre una hoja con 14 meses.
6. Desaparece la rejilla de accesos de Inicio (Deudas / Metas / Reportes).
7. Un gasto que cruza dos porcentajes a la vez genera un solo aviso (el mayor) y marca ambos.
8. Avisos: `editarMovimiento` también avisa; bajar un gasto no limpia lo ya avisado ese mes.
9. "Sonido" en Ajustes controla `silent` de la notificación del sistema; dentro de la app no
   suena nada.
10. Tocar una columna filtra Gastos; no hay mantener-presionado.
11. Máximo 8 columnas; el resto sin presupuesto se agrupa en "Otras".
12. Importar un respaldo con `categoriaId` desconocido no falla: reasigna a Varios y avisa.
13. Las categorías de sistema abren su hoja para cambiar nombre, icono y color.
14. El rojo visual de una categoría sigue fijo al 80 %; los porcentajes de aviso no lo mueven.
15. El aviso dentro de la app sale aunque el interruptor de notificaciones esté apagado (el
    interruptor solo gobierna la notificación del iPhone), como hoy.
16. Si al migrar no se puede escribir la copia de seguridad, la app sigue con los datos
    migrados en memoria y lo avisa, en vez de negarse a arrancar.
17. Más de 5 categorías con presupuesto: la gráfica hace scroll horizontal; nunca se agrupan.
