# FinanzasCOP v2.2 — Efectivo y Tarjeta dentro de cada categoría; pagar la tarjeta no es un gasto

> Reemplaza las reglas 2, 3 y 4 de `2026-12-01-finanzas-v2-1-1-tarjeta-pendiente-design.md` **para los meses desde el
> corte** (§3). Decisión de Andrés del 2026-12-06 tras ver "la misma plata en dos sitios" (la compra en Varios y el
> pago de tarjeta como línea de Deuda): "eso se hace un revolú ahí todo feo". Segunda decisión (misma fecha): lo de
> antes se deja como estaba, con etiqueta de antiguo, y la regla nueva empieza a contar desde ahora.

## 1. Intención

Andrés quiere que cada peso gastado con tarjeta se vea una sola vez, en la categoría en que lo gastó, y que pagar la
tarjeta sea solo "marcar como pagado", no un gasto nuevo. Quiere saber de un vistazo qué tarjetas le faltan por
pagar este mes, porque a veces paga una y deja otras. Quiere ordenar sus categorías (Comida, Salidas, Gustos…) sin
configurar nada extra en cada una. Y no quiere que el historial viejo se mueva: lo de antes queda tal cual.

## 2. Reglas **[Andrés]**

1. **Una categoría tiene un solo presupuesto.** Lo gastado se divide en dos partes: **Efectivo** (gastos con
   `metodoPago === 'efectivo'`) y **Tarjeta** (compras con `metodoPago === 'tc'`, pagadas o sin pagar). Las dos
   partes suman lo gastado de la categoría y se comparan contra ese único presupuesto. No hay dos presupuestos.
2. **Pagar la tarjeta no crea ningún gasto** (en meses desde el corte). Ni en Deuda, ni en la lista de Gastos, ni en
   el saldo del mes. Solo marca como pagadas las compras de esa tarjeta en ese mes y cambia el aviso.
3. **Aviso de tarjetas.** En la parte Tarjeta de cada categoría y, una sola vez, arriba de la pestaña Gastos:
   - con compras sin pagar: `Sin pagar: Visa, Master` (nombres de las tarjetas con compras pendientes del mes);
   - sin pendientes y con compras de tarjeta: `Tarjetas pagadas`;
   - sin compras de tarjeta en el mes: nada.
4. **La franja clara del tarro desaparece** (v2.1.1 regla 3) y también la línea "De esto, $ X en tarjeta sin
   pagar" (regla 4), en todos los meses. Las reemplaza la partición Efectivo / Tarjeta de cada categoría.
5. **Deuda queda solo para cuotas de préstamos** y lo que el usuario registre a mano en esa categoría (más los pagos
   de tarjeta antiguos, que no se tocan: regla 8).
6. **La parte Tarjeta aparece sola** cuando la categoría tiene compras con tarjeta ese mes; si no, la categoría se
   ve sencilla, con una sola cifra. No hay opción "categoría con dos partes" al crear o editar una categoría.
   **[Claude, aprobado por Andrés]**
7. **El saldo del mes baja el día de la compra con tarjeta**, no el día que se paga la tarjeta (consecuencia de 2;
   solo en meses desde el corte).
8. **Lo de antes queda como estaba.** Los meses anteriores al corte siguen con la regla de v2.1.1: la compra con
   tarjeta no baja el saldo hasta que se paga, y pagar la tarjeta de un mes antiguo sigue creando el gasto "Pago
   tarjeta Visa — noviembre" en Deuda. Esos pagos llevan la etiqueta **Antiguo**. Ningún número del historial
   cambia con la actualización.

## 3. El corte: antiguo vs nuevo **[Claude]**

- `almacen.corteTarjeta: Mes`. Se fija una sola vez, en la migración v3 → v4:
  `corteTarjeta = max(mesActual, sumarMeses(max(liquidaTarjeta de los pagos existentes), 1))`. Así ningún pago ya
  registrado cae en un mes "nuevo" y no hay nada que convertir. En un almacén vacío o sin pagos, `corteTarjeta =
  mesActual`.
- `esMesAntiguo(a, mes) = compararMes(mes, a.corteTarjeta) < 0`. El régimen lo decide **el mes del movimiento**
  (`m.mes`), nunca la fecha de hoy: una compra de noviembre registrada tarde en diciembre es antigua.
- Un pago antiguo hecho después de la actualización (p. ej. pagar la Visa de noviembre el 10 de diciembre) crea el
  movimiento en Deuda exactamente como hoy: `fecha` = hoy, `mes` = noviembre (el mes de la tarjeta pagada) y
  `liquidaTarjeta` = noviembre. Cuenta en el total de noviembre (régimen antiguo: la plata entra al pagar) y no en el
  de diciembre, así que se cuenta una sola vez. **[Corregido durante la ejecución: la primera versión decía `mes` =
  diciembre, que cambiaba el comportamiento antiguo.]**
- No se expone en Ajustes ni se puede cambiar desde la UI.

## 4. Modelo y selectores **[Claude]**

- **Pago de tarjeta en mes nuevo = marca, no movimiento.** `PagoTarjeta = { id, tarjetaId, mes, fecha }` en
  `almacen.pagosTarjeta`. `pagarTarjeta(a, tarjetaId, mes, ctx)` → `{ almacen, movimiento: Movimiento | null,
  pago: PagoTarjeta | null }` (exactamente uno no nulo): mes antiguo → comportamiento actual (movimiento en Deuda
  con `liquidaTarjeta`); mes nuevo → añade el `PagoTarjeta` y pone `pagadoCon = pago.id` en las compras pendientes
  de esa tarjeta y ese mes. Se puede pagar la misma tarjeta varias veces en un mes nuevo (compras registradas
  después de pagar): cada pago marca lo que estaba pendiente. `deshacerPagoTarjeta(a, pagoId)` borra la marca y
  devuelve a `pagadoCon = null` las compras que la referenciaban; el panel ofrece deshacer solo el último pago de
  esa tarjeta y mes. Los `pagadoCon === 'v1'` se ven como pagados sin fecha ni deshacer.
- `eliminarTarjeta` también borra sus `pagosTarjeta` y deja `pagadoCon = null` en las compras que los
  referenciaban (hoy solo pone `tarjetaId = null`).
- Las compras con `pagadoCon` apuntando a un `PagoTarjeta` siguen bloqueadas para editar monto/mes/tarjeta y para
  borrar, igual que hoy con un pago-movimiento ("Ya está incluido en un pago de tarjeta").
- **Migración v3 → v4** (`VERSION_ALMACEN = 4`, copia íntegra en `fc_v2_respaldo_v4`, no se pisa si existe):
  añade `pagosTarjeta: []` y `corteTarjeta` (§3). No convierte, borra ni mueve ningún movimiento. Idempotente.
  Cadena completa v1 → v4 (`migrarCompleto`, `interpretarImportacion`, `validarAlmacenV4`, `leerV2`/`cargarInicial`)
  y los archivos exportados en v3 se importan migrando igual. Probada con el respaldo real de Andrés (752
  movimientos) en local: todos los totales mensuales anteriores al corte idénticos antes y después.
  `avisosDisparados` no se toca y `gastadoPorCategoria` no cambia, así que la migración no vuelve a disparar
  avisos de porcentaje.
- `totalesMes(movs, mes, corte)`: mes antiguo → igual que hoy (excluye compras con tarjeta, incluye pagos). Mes
  nuevo → `gastos` = todos los gastos del mes (compras con tarjeta incluidas; un pago antiguo con fecha en este mes
  es un gasto normal). `saldo = ingresos − gastos`.
- `gastadoPorCategoria` **no cambia** (ya incluye compras con tarjeta y excluye pagos). Nueva
  `gastadoPorCategoriaYMetodo(movs, mes, categorias): Record<string, { efectivo: number; tarjeta: number }>`
  (efectivo + tarjeta = gastado; excluye pagos antiguos como `gastadoPorCategoria`).
- `tarjetasSinPagar(movs, tarjetas, mes): Tarjeta[]` (con compras `pagadoCon === null` en el mes, en el orden de
  `almacen.tarjetas`), `tarjetasConCompras(movs, tarjetas, mes): Tarjeta[]` y
  `tarjetasSinPagarPorCategoria(movs, tarjetas, mes, categorias): Record<string, Tarjeta[]>`. Valen igual para
  meses antiguos y nuevos (dependen de `pagadoCon`, no del régimen).
- `itemsTarjetaDelMes(movs, tarjetas, mes, pagosTarjeta)` añade a cada grupo `pagos: PagoTarjeta[]` (del mes nuevo)
  junto al `pago: Movimiento | null` antiguo. `almacenVacio(ahora = new Date())` fija `corteTarjeta = mesActual(ahora)`.
- `pendienteTarjetaPorCategoria`, `resumenPendienteTarjeta`, `alturaPendiente` y la prop `pendiente` de
  `datosGrafica`/`ColumnaGrafica` se eliminan (código y tests). La columna "Otras" suma Efectivo y Tarjeta de las
  agrupadas y no lleva aviso propio.
- **Reporte mensual**: mes antiguo → igual que hoy (línea "Pagos de tarjeta", cuadre actual). Mes nuevo → sin esa
  línea; las compras con tarjeta entran en su categoría; el "servicio de deuda" queda con cuotas de préstamo (y
  pagos antiguos si los hay con fecha en ese mes). El cuadre del reporte se reconstruye con `totalesMes(…, corte)`.
- **Exportar/importar** (JSON y CSV): el JSON incluye `corteTarjeta` y `pagosTarjeta`; el CSV conserva el estado
  `'pago'` para los pagos antiguos y añade nada nuevo (las marcas no son movimientos).
- `package.json` → `2.2.0`.

## 5. Pantallas **[Claude, con el look de DESIGN.md]**

- **Tarro / columna de cada categoría** (Inicio y Gastos): agua sin franja, en todos los meses; la cifra bajo el
  tarro sigue siendo el total de la categoría (las columnas miden ~60 px: no caben dos líneas con etiqueta). La
  partición se ve al tocar la categoría: en **Gastos con `?cat`**, bajo el total del mes, una línea de 13 px
  `--text-2` `Efectivo $ 120.000 · Tarjeta $ 80.000` (solo si la categoría tiene compras con tarjeta ese mes) y
  debajo el aviso de la regla 3 para esa categoría. **[Claude: ajuste de §5 al ancho real de las columnas]**
- **Lista de Gastos con `?cat`**: las compras con tarjeta llevan en el subtítulo "Visa · sin pagar" o "Visa ·
  pagada". Sin `?cat`, siguen fuera de la lista (viven en Tarjetas). Los pagos antiguos (Deuda) siguen en la lista
  con la etiqueta **Antiguo** en el subtítulo de "Pago tarjeta Visa — noviembre"; en meses nuevos no aparece ninguna
  línea de pago nueva.
- **Aviso global**: una línea de 13 px con icono de tarjeta (`Sin pagar: Visa, Master` en `--alert` / `Tarjetas
  pagadas` en `--text-2`) bajo el total de la pestaña Gastos y bajo la gráfica de Inicio (donde estaba "De esto…"),
  que al tocarla abre el panel Tarjetas. **[Claude: también en Inicio, para "saber de un vistazo"]**
- **Panel Tarjetas** (`PanelTarjetas.tsx`): por tarjeta y mes, total de compras y botón **Pagar**. Mes nuevo: Pagar
  crea la marca sin abrir ningún formulario; si está pagada, `Pagada el 5 de diciembre` con **Deshacer** (solo el
  último pago). Mes antiguo: nota de 13 px `Mes antiguo: pagar crea el gasto en Deuda, como antes` y el
  comportamiento actual (Pagar crea el movimiento; se deshace borrando ese movimiento desde su hoja).
- **Hoja de un movimiento**: el caso "Pago de tarjeta" se conserva para los antiguos, con `Antiguo · ` delante del
  texto actual; una compra marcada por un pago nuevo dice "Pagado el 5 dic. Para cambiarlo o borrarlo, deshaz ese
  pago en Tarjetas."
- **Estado financiero** (`EstadoFinanciero.tsx`): deja de restar aparte las compras con tarjeta del mes actual (ya
  están en `gastos`) y muestra `Por pagar: $ X (Visa, Master)` solo como información.
- **Inicio › Últimos movimientos**: vuelve a incluir las compras con tarjeta.
- **Categorías nuevas**: sin cambios en el formulario (regla 6). Andrés creará Comida, Salidas, Gustos con el
  formulario actual.

## 6. Enfoques considerados

| | Enfoque | Trade-off |
|---|---|---|
| **A (elegido)** | Una categoría, un presupuesto, gastado partido en Efectivo/Tarjeta; pagar = marcar; corte por mes, lo viejo intacto | Dos regímenes conviven en el código (una función `esMesAntiguo`); migración trivial y sin pérdida |
| A' | Igual, pero migrar todo el historial a la regla nueva | Mueve saldos de meses pasados y hay pagos viejos que no cuadran con sus compras; Andrés lo rechazó |
| B | Volver al modelo de la app vieja: la compra no cuenta hasta pagar la tarjeta | Pierde el control del presupuesto el día de la compra (lo que Andrés pidió el 12-01) |
| C | Subcategorías reales (Comida › Efectivo, Comida › Tarjeta) con presupuesto cada una | Dos presupuestos por categoría y un formulario más; Andrés no lo quiere |

## 7. Fuera de alcance

Varias cuentas de efectivo, intereses de tarjeta, pagos parciales de una tarjeta (se paga lo pendiente completo),
cambiar el formulario de categorías, tocar deudas/metas/fijos, mover el corte desde la UI.

## 8. Verificación

Vitest de selectores (ambos regímenes), acciones (`pagarTarjeta` en mes antiguo y nuevo, `deshacerPagoTarjeta`,
`eliminarTarjeta` con marcas), migración v3 → v4 con fixtures reales anonimizadas (corte calculado, totales
antiguos idénticos), reporte y exportar/importar; typecheck/lint/test/build con exit codes reales; migración probada
con el respaldo real de Andrés en local; preview de Vercel validado por Andrés en el iPhone antes de producción; tag
`pre-v2-2`.
