# finanzas-cop v2.3 — Listas, modo Simple/Avanzada, recurrentes automáticos, atajos de iOS (Apple Pay) y registro por voz

Fecha: 2026-12-11 · Pedido de Andrés (2026-11-30, capturas en `referencias/app-referencia-2026-11-30/`; 2026-12-10: "quiero dejar todo hecho" + voz) · Decisiones de ejecución marcadas **(Claude)**: Andrés puede vetarlas sin rehacer el diseño.

## 1. Intención

Cerrar de una vez las cuatro funciones que Andrés pidió el 30 de noviembre y que quedaron en "siguientes conversaciones", más una nueva: registrar gastos **por voz**. Todo local, sin servidor, sobre el almacén de la v2.2 (rama `v2-2`, PR #2). La app sigue siendo la que usa todos los días en el iPhone como PWA: nada de lo nuevo puede volverla más lenta ni pedir más toques para lo que ya hace.

## 2. Objetivos, no-objetivos, anti-objetivos

**Objetivos**
1. **Listas múltiples privadas:** varias contabilidades separadas (p. ej. "Personal" y "Empresa"), cada una con sus movimientos, fijos, deudas, metas, tarjetas, categorías y presupuestos. Cambio de lista desde Inicio.
2. **Modo Simple / Avanzada:** un interruptor; Simple "solo muestra lo que necesitas" (sin presupuestos, sin avisos, formulario corto). Los datos no cambian: solo lo que se ve.
3. **Fijos que se registran solos:** un fijo marcado "automático" con día del mes crea su movimiento sin tildarlo. Con aviso y deshacer.
4. **Atajos de iOS / Apple Pay:** la app acepta un enlace con monto, comercio, método y tarjeta; abre el gasto prellenado con la categoría sugerida y un solo toque para aceptar. Guía en Ajustes para armar la automatización de Wallet y el atajo de dictado.
5. **Voz:** botón "Dictar" en el formulario (Web Speech API) y entrada por enlace `?voz=…` desde un atajo. Una frase como "cuarenta mil en almuerzo con tarjeta" llena monto, descripción, método y categoría; el usuario confirma.
6. **Deuda diferida que se cierra:** validación de `pagosTarjeta`/`corteTarjeta` al leer, marcas duplicadas o huérfanas al importar, reordenar categorías (botones, sin arrastre), `+` que conserva filtros, Inicio con una sola categoría, etiquetas aria en español, formato de signo uniforme.

**No-objetivos (siguen fuera)**: servidor, cuentas, listas compartidas con otra persona, avisos con la app cerrada, multimoneda, extractos bancarios, subcategorías, leer transacciones de Apple Pay sin el atajo (iOS no lo permite a una web).

**Anti-objetivos**: que un gasto se registre dos veces (automático + manual, o atajo repetido); que cambiar de modo o de lista toque un solo peso; que el reconocimiento de voz guarde sin confirmación.

## 3. Restricciones

- Vite 8 + React 19 + TS estricto + Tailwind 3; `DESIGN.md` manda (tokens, componentes de `src/components/ui/`, iconos lucide de línea, nada de emojis, ≥ 44 px tocable, español de Colombia).
- Carga inicial ≤ 135 kB gzip **(Claude: sube 8 kB sobre la meta de 127 por el parser de voz; si pasa, el parser va lazy)**.
- Almacén local, migración automática v4 → v5 idempotente y con copia `fc_v2_respaldo_v5`; importar acepta v3, v4 y v5. Nada destructivo.
- Todo cálculo de dinero en `src/lib` puro y con tests; la UI no decide reglas.
- Rama `v2-3` apilada sobre `v2-2` (PR #3 con base `v2-2`). Merge: `v2-2` → master primero (gate de Andrés), después `v2-3`. Tag `pre-v2-3` antes de mezclar a master.

## 4. Enfoques considerados

- **Listas como almacenes completos conmutables (elegido).** El almacén v5 guarda `listas[]`, `listaActiva` y `datos[listaId]` (cada uno con la forma de la v4 sin `config`). El store expone la lista activa con la forma de siempre (`Almacen` = datos de la lista activa + `listas` + `listaActiva` + `config`), así las 400 acciones y selectores existentes no cambian. Cambiar de lista = guardar la vista actual en `datos[activa]` y cargar la otra. Costo: no se ven dos listas a la vez (no se pidió).
- *Descartado:* `listaId` en cada entidad. Toca todos los selectores, los reportes y los tests; mismo resultado para el usuario.
- **Voz con Web Speech API en la app + atajo de dictado como respaldo (elegido).** `webkitSpeechRecognition` existe en Safari iOS; en la PWA instalada su disponibilidad varía por versión, así que el botón solo aparece si la API está, y el atajo "Dictar texto → abrir enlace" funciona siempre. El parser es el mismo.
- *Descartado:* grabar audio y transcribir en un servidor. No hay servidor y no habrá.
- **Fijos automáticos como pagos marcados por la app (elegido).** Reusa `tildarFijo` (mismo movimiento, mismo `fijoId`), con `Pago.automatico = true` para poder mostrar "se registró solo" y deshacer. *Descartado:* una entidad "recurrente" aparte: duplicaría los fijos.

## 5. Datos (almacén v5)

```ts
export interface Lista { id: string; nombre: string /* 1-24, única sin mayúsculas */; icono: string /* ICONOS_CATEGORIA */; creadaEn: string }
export interface DatosLista { movimientos; fijos; deudas; metas; tarjetas; categorias; avisosDisparados; pagosTarjeta; corteTarjeta } // = Almacen v4 sin version ni config
export interface Pago { mes: Mes; movimientoId: string | null; fecha: Fecha; automatico: boolean } // nuevo campo
export interface Fijo { /* v4 */; automatico: boolean; dia: number | null /* 1..31, obligatorio si automatico */; automaticoDesde: Mes | null /* mes en que se activó */; omitidos: Mes[] /* meses en que el usuario deshizo el registro automático */ }
export interface Config { /* v4 */; modo: 'simple' | 'avanzada' }
export type VERSION_ALMACEN = 5
export interface Almacen extends DatosLista { version: 5; listas: Lista[]; listaActiva: string; config: Config } // VISTA de la lista activa (lo que usa el store)
export interface AlmacenV5Archivo { version: 5; listas: Lista[]; listaActiva: string; datos: Record<string, DatosLista>; config: Config } // lo que se guarda y exporta
```

- **Migración v4 → v5:** una lista `{ id: 'personal', nombre: 'Personal', icono: 'user' }` con todos los datos; `config.modo = 'avanzada'` (usuario existente); `Pago.automatico = false`; `Fijo.automatico = false, dia = null, automaticoDesde = null`. Copia previa en `fc_v2_respaldo_v5` (no se pisa si existe). Usuario nuevo (onboarding): `modo = 'simple'` **(Claude)**.
- **Validación al leer (`persistencia.leerV5`):** cada `datos[id]` debe tener las 9 colecciones con la forma correcta; `pagosTarjeta` y `corteTarjeta` se validan (cierra el diferido de v2.2: un `fc_v2` dañado no puede dejar `corteTarjeta` undefined). Lo inválido → `fc_v2_corrupto` + aviso, como hoy.
- **Importar:** v3/v4 → una lista "Personal" (misma migración); v5 → reemplazo completo. Marcas de tarjeta duplicadas (misma tarjeta y mes) o con `tarjetaId` inexistente se descartan **con aviso que las cuenta** (cierra el diferido).
- **Exportar JSON:** `AlmacenV5Archivo` completo. **CSV:** la lista activa, con columna `lista` al inicio.
- Claves `localStorage`: se mantiene `fc_v2` (el valor cambia de versión, no la clave).

## 6. Listas múltiples

- **Inicio:** la cabecera gana a la izquierda una píldora de vidrio con el icono y el nombre de la lista activa y un chevron ("Personal ▾"), igual que la píldora de mes. Toca → **HojaListas** ("Tus listas"): filas con icono, nombre y marca en la activa; `+` nueva; lápiz edita; en edición aparece Eliminar. Solo se muestra la píldora si hay más de una lista o el modo es Avanzada **(Claude: en Simple con una sola lista no se pinta)**.
- **HojaLista (nueva/editar):** nombre, icono (selector de `ICONOS_CATEGORIA`, como las categorías), Guardar, Eliminar (confirmación con nombre: "¿Eliminar 'Empresa'? Se borran sus N movimientos, fijos, deudas y metas"). No se puede eliminar la última lista ni la activa sin cambiar primero.
- **Lista nueva:** vacía, `categoriasIniciales()`, `corteTarjeta = mesActual`, sin tarjetas. Se vuelve activa al crearla.
- **Cambiar de lista** conserva el mes seleccionado en la URL; cierra cualquier hoja abierta; el toast "Lista: Empresa" se muestra 2,5 s. Los avisos de presupuesto son por lista (los `avisosDisparados` viajan con sus datos).
- Reportes, Gastos, Fijos, Deudas, Metas, Categorías y Tarjetas muestran siempre la lista activa; el título de Reportes incluye el nombre de la lista si hay más de una.
- El atajo `?add=` y `?voz=` registran en la lista activa; el parámetro opcional `lista=<nombre>` cambia de lista antes (si no existe, se ignora con aviso).

## 7. Modo Simple / Avanzada

Interruptor en **Ajustes → Apariencia** (fila "Modo", control segmentado Simple | Avanzada, subtítulo "Simple solo te muestra lo que necesitas") y en **Más** (misma fila arriba). `config.modo` se guarda; cambiarlo no toca datos.

| Pantalla | Simple | Avanzada (= hoy) |
|---|---|---|
| Inicio | saldo del mes, gráfica de tarros/columnas **sin presupuesto** (altura proporcional a la categoría mayor, sin %, sin franja de aviso), últimos movimientos, fijos pendientes. Sin "sobre presupuesto", sin aviso de tarjetas sin pagar, sin fijos atrasados de otros meses (van en Fijos) | todo |
| Gastos | lista + chips de categoría; gráfica compacta sin presupuesto | todo |
| Formulario de movimiento | monto, categoría, descripción, chip de fecha. "Más opciones" plegado: método de pago y tarjeta, mes al que pertenece, tipo de ingreso y fuente | todo visible |
| Fijos | igual (es la función central) | igual |
| Reportes | gastado por categoría y comparación con el mes anterior | todo |
| Categorías | nombre, icono, color; el bloque de presupuesto y avisos aparece plegado como "Presupuesto (modo Avanzada)" | todo |
| Ajustes | sin la sección Notificaciones | todo |
| Barra inferior | Inicio · Gastos · + · Fijos · Más (igual) | igual |

- Si en Simple hay categorías con presupuesto y se pasan, **no se avisa** (los avisos son parte de Avanzada); los `avisosDisparados` no se marcan, así al volver a Avanzada el aviso del mes sí sale **(Claude)**.
- Onboarding: paso nuevo al final, "¿Cómo quieres verla?" con los dos modos y una línea cada uno; Simple preseleccionado.

## 8. Fijos automáticos

- **HojaFijo** gana un `Toggle` "Registrar solo cada mes" y, al activarlo, un campo "Día" (1 a 31, numérico). Subtítulo: "El día N la app lo registra como pagado; puedes deshacerlo". Para fijos de deuda (`origen: 'deuda'`) también vale.
- **Regla (`lib/recurrentes.ts`, pura):** `registrarAutomaticos(a: Almacen, hoy: Fecha, ctx): { almacen; registrados: { fijo: Fijo; mes: Mes }[] }`. Para cada fijo con `automatico`, vigente (`fijoAplicaEn`) y sin `pagoDe(fijo, mes)`, para cada mes desde `max(automaticoDesde, desde)` hasta `mesDe(hoy)`: si el mes es anterior al actual, o si `dia ≤ día de hoy`, se tilda con `fecha = mes + min(dia, últimoDíaDelMes)` y `Pago.automatico = true`. Nunca meses anteriores a `automaticoDesde` (un fijo activado hoy no rellena el pasado).
- **Cuándo corre:** al arrancar la app, al volver a primer plano (`visibilitychange`) y al guardar un fijo automático. Idempotente: correrla dos veces no registra nada nuevo.
- **Aviso:** toast "Se registraron 2 fijos: Arriendo, Netflix" con acción "Ver" → `/fijos`. En **FilaFijo**, un fijo pagado automáticamente muestra "Registrado solo el 5 dic". Destildar borra el movimiento como hoy; como la regla lo volvería a registrar, `destildarFijo` sobre un pago automático guarda además el mes en `Fijo.omitidos: Mes[]` **(Claude)** y la regla salta esos meses. Volver a tildar a mano ese mes quita el mes de `omitidos`. `Fijo.omitidos` entra al tipo v5 (migración: `[]`).
- Un fijo automático con `hasta` cumplido deja de registrarse. Editar `dia` no mueve pagos ya hechos.
- Fijos y Inicio: el contador "N de M pagados" cuenta los automáticos igual.

## 9. Atajos de iOS y Apple Pay

- **Enlace de entrada** (lo lee `RedireccionAtajo`): `/?add=gasto|ingreso&monto=8700&desc=Starbucks&metodo=tc|efectivo&tarjeta=Visa&fecha=2026-12-11&cat=Comida&lista=Personal&auto=1`. Todo opcional menos `add`. `monto` en pesos enteros (acepta "8.700" y "8700,00" → 8700). Redirige a `/nuevo?tipo=…&…` con los mismos parámetros; `HojaMovimiento` los lee **una sola vez** (los quita de la URL al abrir, así un "atrás" o recarga no duplica).
- **Prellenado:** monto; descripción = `desc` (recortada a 60); método; `tarjeta` por nombre sin mayúsculas ni tildes (si no existe → método `tc` sin tarjeta y el campo queda marcado); `fecha` válida o hoy; categoría = `cat` por nombre, si no `sugerirCategoria(desc)` (§11), si no Varios.
- **`auto=1`:** la hoja abre con una franja arriba "Llegó del atajo" y el botón primario dice **Aceptar**; el resto del formulario es editable (equivale a "Editar"). Sin `auto`, la hoja abre normal con los campos llenos.
- **Pantalla Ajustes → "Atajos de iOS"** (ruta `/ajustes/atajos`): tres bloques con pasos numerados y botón "Copiar enlace" en cada uno:
  1. *Compras con Apple Pay* (requiere iOS 17 o superior): Atajos → Automatización → Transacción → elegir la tarjeta → "Ejecutar inmediatamente" → acción "Abrir URL" con `https://<dominio>/?add=gasto&monto=[Cantidad]&desc=[Comerciante]&metodo=tc&tarjeta=<nombre en la app>&auto=1`. Nota honesta: el monto llega en la moneda de la compra; si es en dólares, corrígelo al aceptar.
  2. *Dictar un gasto*: Atajos → nuevo atajo → "Dictar texto" (español) → "Abrir URL" con `https://<dominio>/?voz=[Texto dictado]`. Se puede poner en la pantalla de inicio o en el botón de acción.
  3. *Gasto rápido*: el enlace de siempre `?add=gasto`.
  El dominio se toma de `window.location.origin`.

## 10. Voz

- **Botón "Dictar"** (icono `mic`, `BotonRedondo` de 44 px) arriba a la derecha del formulario de movimiento, solo si `window.SpeechRecognition || window.webkitSpeechRecognition` existe. Al tocar: pide el micrófono, escucha una frase (`lang = 'es-CO'`, `interimResults = true`, `continuous = false`), muestra el texto en vivo en una franja bajo el botón y, al terminar, aplica `interpretarFrase` al formulario. Si falla el permiso o la API: toast "No se pudo escuchar. Usa el atajo Dictar de Ajustes" y el botón se oculta en esta sesión.
- **Enlace `/?voz=<frase>`** (desde el atajo): `RedireccionAtajo` lo convierte en `/nuevo?voz=…`; la hoja abre con el formulario lleno, franja "Entendí: «cuarenta mil en almuerzo con tarjeta»" y botón **Aceptar**. Si el monto no se entendió, la franja dice "No entendí el monto" y el foco va al monto.
- **`lib/voz.ts` (puro, con tests):** `interpretarFrase(frase: string, ctx: { categorias: Categoria[]; tarjetas: Tarjeta[]; movimientos: Movimiento[]; hoy: Fecha }): Interpretacion`

  ```ts
  export type Interpretacion = { tipo: 'gasto' | 'ingreso'; monto: number | null; descripcion: string; categoriaId: string | null; metodoPago: MetodoPago; tarjetaId: string | null; fecha: Fecha; entendido: { monto: boolean; categoria: 'nombre' | 'aprendida' | 'ninguna' } }
  ```
  Reglas, en orden:
  1. Normalizar: minúsculas, sin tildes, sin signos salvo `.` y `,` dentro de números.
  2. **Monto:** primero cifras (`40.000`, `40,000`, `40000`, `$40.000`, `40k`, `40 mil`, `1.5 millones`), después numerales en palabras hasta 999.999.999 (`cuarenta y cinco mil quinientos`, `un millon doscientos mil`, `dos millones y medio`); "lucas" = mil. Si hay dos montos, gana el primero. Sin monto → `null`.
  3. **Tipo:** `ingreso`, `me pagaron`, `recibi`, `me entro`, `cobre`, `ganancia`, `nomina`, `sueldo` → ingreso; lo demás gasto.
  4. **Método:** `tarjeta`, `con tc`, `credito`, `con la <nombre de tarjeta>` → `tc` (+ `tarjetaId` si el nombre coincide); `efectivo`, `nequi`, `debito`, `transferencia`, `cash` → `efectivo`. Por defecto efectivo.
  5. **Fecha:** `hoy`, `ayer`, `antier`/`anteayer`, `el lunes…domingo` (último pasado) → fecha; por defecto hoy.
  6. **Categoría:** nombre exacto de una categoría de la lista (normalizado) en la frase → `nombre`; si no, `sugerirCategoria(descripcion, movimientos)` → `aprendida`; si no → Varios con `ninguna`.
  7. **Descripción:** lo que queda al quitar monto, palabras de método/fecha/tipo y conectores (`en`, `de`, `del`, `por`, `para`, `un`, `una`, `el`, `la`, `con`, `pesos`, `gasto`, `gaste`, `pague`), con la primera letra en mayúscula; vacía si no queda nada.
- **Confianza:** la UI siempre pide confirmar (Aceptar). Nunca se guarda solo.

## 11. Categoría sugerida (aprendizaje local)

`sugerirCategoria(texto: string, movimientos: Movimiento[]): string | null`: normaliza `texto`; busca los gastos con `descripcion` normalizada igual, luego los que contienen todas las palabras de `texto` (≥ 3 letras); devuelve la `categoriaId` más frecuente entre los 20 más recientes; empate → el más reciente. Lo usan el atajo (§9) y la voz (§10). Sin coincidencias → `null`.

## 12. Deuda que se cierra en esta versión

1. `persistencia`: validación completa de `pagosTarjeta`/`corteTarjeta` (§5).
2. `exportar.importar`: marcas duplicadas o huérfanas descartadas con aviso contado (§5).
3. **Categorías:** botones ▲ ▼ (44 px) en modo edición para reordenar (usa `reordenarCategorias`, ya existe). Sin arrastre.
4. **BarraInferior:** el `+` conserva `?cat` y `?filtro` de Gastos.
5. **Inicio** con una sola categoría presupuestada: tarro al ancho de uno, no a todo el ancho.
6. Etiquetas `aria-label` de iconos en español (mapa único en `lib/iconos.ts`).
7. Formato de signo uniforme `+ $` / `− $` en `lib/dinero.ts` y usos.
8. `PanelTarjetas`: "Pagada el…" visible en mes nuevo con pago antiguo; Deshacer dice cuántas marcas hay.

## 13. Pantallas nuevas y tocadas

- Nuevas: `HojaListas`, `HojaLista`, `features/ajustes/Atajos.tsx`, franja "Llegó del atajo / Entendí: …" dentro de `FormularioMovimiento`, botón Dictar, paso de onboarding "¿Cómo quieres verla?", control segmentado de modo.
- Tocadas: `Inicio` (píldora de lista, modo Simple), `Gastos`, `FormularioMovimiento` (plegado "Más opciones"), `HojaFijo`/`FilaFijo` (automático), `Reportes` (Simple), `Categorias`/`HojaCategoria` (plegado + reorden), `Ajustes` (modo, Atajos), `Mas` (modo), `Onboarding`, `BarraInferior`, `RedireccionAtajo`, `HojaMovimiento`.

## 14. Verificación

- Por tarea: `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` con exit codes reales.
- Tests nuevos obligatorios: migración v4→v5 (idempotente, copia, usuario nuevo en simple), lectura v5 inválida, importar v3/v4/v5 y marcas huérfanas, listas (crear, cambiar, eliminar, última no se borra, categorías por lista, avisos por lista), `registrarAutomaticos` (día no llegado, mes anterior, `automaticoDesde`, `omitidos`, idempotencia, fin de mes 31→30/28, fijo terminado), `interpretarFrase` (≥ 25 frases incluidas las del §10 y casos sin monto), `sugerirCategoria`, parámetros del atajo (una sola lectura, tarjeta inexistente, monto con separadores), modo Simple (selectores que ocultan presupuesto no cambian totales).
- Test con el respaldo real (`test/fixtures/real/*.json`, ignorado por git): migra v4→v5 y los totales por mes de la lista "Personal" son idénticos a los de v4. Se salta si no hay archivo (como `migracion-real.test.ts`).
- Smoke en navegador (Vite local, 390 px): crear lista Empresa, cambiar, registrar un gasto, volver; modo Simple en Inicio y formulario; fijo automático con día de hoy → aparece solo y se deshace; abrir `/?add=gasto&monto=8700&desc=Starbucks&metodo=tc&tarjeta=Visa&auto=1`; abrir `/?voz=cuarenta%20mil%20en%20almuerzo%20con%20tarjeta`; 0 errores de consola.
- Entrega: PR #3 (`v2-3` → `v2-2`), preview de Vercel, Andrés prueba en el iPhone (atajo de Apple Pay y dictado solo se pueden probar ahí), tag `pre-v2-3`, merge después de `v2-2`.
