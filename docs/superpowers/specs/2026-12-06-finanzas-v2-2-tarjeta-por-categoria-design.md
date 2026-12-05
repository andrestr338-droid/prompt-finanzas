# FinanzasCOP v2.2 — Efectivo y Tarjeta dentro de cada categoría; pagar la tarjeta no es un gasto

> Reemplaza las reglas 2, 3 y 4 de `2026-12-01-finanzas-v2-1-1-tarjeta-pendiente-design.md`. Decisión de Andrés
> del 2026-12-06 tras ver "la misma plata en dos sitios" (la compra en Varios y el pago de tarjeta como línea de
> Deuda): "eso se hace un revolú ahí todo feo".

## 1. Intención

Andrés quiere que cada peso gastado con tarjeta se vea una sola vez, en la categoría en que lo gastó, y que pagar la
tarjeta sea solo "marcar como pagado", no un gasto nuevo. Quiere saber de un vistazo qué tarjetas le faltan por
pagar este mes, porque a veces paga una y deja otras. Y quiere ordenar sus categorías (Comida, Salidas, Gustos…)
sin configurar nada extra en cada una.

## 2. Reglas **[Andrés]**

1. **Una categoría tiene un solo presupuesto.** Lo gastado se divide en dos partes: **Efectivo** (gastos con
   `metodoPago === 'efectivo'`) y **Tarjeta** (compras con `metodoPago === 'tc'`, pagadas o sin pagar). Las dos
   partes suman lo gastado de la categoría y se comparan contra ese único presupuesto. No hay dos presupuestos.
2. **Pagar la tarjeta no crea ningún gasto.** Ni en Deuda, ni en la lista de Gastos, ni en el saldo del mes. Solo
   marca como pagadas las compras de esa tarjeta en ese mes y cambia el aviso.
3. **Aviso de tarjetas.** En la parte Tarjeta de cada categoría y, una sola vez, arriba de la pestaña Gastos:
   - con compras sin pagar: `Sin pagar: Visa, Master` (nombres de las tarjetas con compras pendientes del mes);
   - sin pendientes y con compras de tarjeta: `Tarjetas pagadas`;
   - sin compras de tarjeta en el mes: nada.
4. **La franja clara del tarro desaparece** (v2.1.1 regla 3) y también la línea "De esto, $ X en tarjeta sin
   pagar" (regla 4). Las reemplaza la partición Efectivo / Tarjeta de cada categoría.
5. **Deuda queda solo para cuotas de préstamos** y lo que el usuario registre a mano en esa categoría.
6. **La parte Tarjeta aparece sola** cuando la categoría tiene compras con tarjeta ese mes; si no, la categoría se
   ve sencilla, con una sola cifra. No hay opción "categoría con dos partes" al crear o editar una categoría.
   **[Claude, aprobado por Andrés]**
7. **El saldo del mes baja el día de la compra con tarjeta**, no el día que se paga la tarjeta (consecuencia de 2:
   la plata se cuenta una sola vez). **[Andrés lo aceptó al aprobar el diseño]**

## 3. Modelo y selectores **[Claude]**

- **Pago de tarjeta = marca, no movimiento.** `pagarTarjeta(a, tarjetaId, mes)` ya no crea un `Movimiento`; pone
  `pagadoCon = <id del pago>` en las compras pendientes de esa tarjeta y ese mes y añade un registro
  `PagoTarjeta = { id, tarjetaId, mes, fecha }` a una lista nueva `almacen.pagosTarjeta` (solo para poder deshacer
  y mostrar "Pagada el 5 de diciembre" en el panel Tarjetas). "Deshacer el pago" borra el registro y vuelve a
  `pagadoCon = null`. El campo `liquidaTarjeta` deja de usarse en movimientos nuevos.
- **Migración v3 → v4** (`VERSION_ALMACEN = 4`, con copia `fc_v3_respaldo_v4` como en las anteriores): cada
  movimiento con `liquidaTarjeta !== null` se convierte en un `PagoTarjeta` (`fecha` = la del movimiento, `mes` =
  `liquidaTarjeta`, `tarjetaId`) y se elimina de `movimientos`; las compras que lo referenciaban en `pagadoCon`
  pasan a referenciar el nuevo id (los `'v1'` se quedan igual). Idempotente y probada con el respaldo real de
  Andrés (752 movimientos) antes de publicar.
- `totalesMes(movs, mes)`: `gastos` = todos los gastos del mes, incluidas las compras con tarjeta (ya no hay
  pagos que excluir). `saldo = ingresos − gastos`.
- `gastadoPorCategoria` = suma de todos los gastos de la categoría en el mes (igual que hoy, sin la condición de
  `liquidaTarjeta`). Nueva `gastadoPorCategoriaYMetodo(movs, mes, categorias): Record<string, { efectivo: number;
  tarjeta: number }>` (efectivo + tarjeta = gastado).
- `tarjetasSinPagar(movs, tarjetas, mes): Tarjeta[]` (con compras `pagadoCon === null` en el mes, en el orden de
  `almacen.tarjetas`) y `tarjetasConCompras(movs, tarjetas, mes): Tarjeta[]`. Por categoría:
  `tarjetasSinPagarPorCategoria(movs, tarjetas, mes, categorias): Record<string, Tarjeta[]>`.
- `pendienteTarjetaPorCategoria`, `resumenPendienteTarjeta`, `alturaPendiente` y la prop `pendiente` de
  `datosGrafica` se eliminan (código y tests).
- El reporte mensual: la línea "Pagos de tarjeta" desaparece; las compras con tarjeta entran en su categoría; el
  "servicio de deuda" del reporte queda solo con cuotas de préstamo. El exportar/importar (JSON y Excel) incluye
  `pagosTarjeta`.
- `package.json` → `2.2.0`.

## 4. Pantallas **[Claude, con el look de DESIGN.md]**

- **Tarro / columna de cada categoría** (Inicio y Gastos): agua sin franja. Debajo del tarro, en vez de una cifra,
  dos líneas cuando hay tarjeta ese mes: `Efectivo $ 120.000` y `Tarjeta $ 80.000`, y en 13 px `--text-2` el
  aviso de la regla 3 para esa categoría. Sin tarjeta: una sola cifra como hoy.
- **Lista de Gastos con `?cat`**: las compras con tarjeta se muestran con su chip "Visa · sin pagar" o "Visa ·
  pagada". Sin `?cat`, siguen fuera de la lista (viven en Tarjetas). Ya no aparece ninguna línea "Pago tarjeta".
- **Arriba de la pestaña Gastos**: una tira de 13 px con el aviso global (`Sin pagar: Visa, Master` en `--aviso`
  / `Tarjetas pagadas` en `--text-2`), que al tocarla abre el panel Tarjetas.
- **Panel Tarjetas** (`PanelTarjetas.tsx`): por tarjeta y mes, total de compras, botón **Pagar** (crea la marca) y,
  si está pagada, `Pagada el 5 de diciembre` con **Deshacer**. Pagar no abre ningún formulario de gasto.
- **Hoja de un movimiento**: desaparece el caso "Pago de tarjeta".
- **Categorías nuevas**: sin cambios en el formulario (regla 6). Andrés creará Comida, Salidas, Gustos con el
  formulario actual.

## 5. Enfoques considerados

| | Enfoque | Trade-off |
|---|---|---|
| **A (elegido)** | Una categoría, un presupuesto, gastado partido en Efectivo/Tarjeta; pagar = marcar | Cambia el saldo del mes al día de la compra; migración v4 |
| B | Volver al modelo de la app vieja: la compra no cuenta hasta pagar la tarjeta | Pierde el control del presupuesto el día de la compra (lo que Andrés pidió el 12-01) |
| C | Subcategorías reales (Comida › Efectivo, Comida › Tarjeta) con presupuesto cada una | Dos presupuestos por categoría y un formulario más; Andrés no lo quiere |

## 6. Fuera de alcance

Varias cuentas de efectivo, intereses de tarjeta, pagos parciales de una tarjeta (se paga el mes completo), cambiar
el formulario de categorías, tocar deudas/metas/fijos.

## 7. Verificación

Vitest de selectores, acciones (`pagarTarjeta` sin movimiento, deshacer), migración v3→v4 con fixtures reales
anonimizadas, reporte y exportar; typecheck/lint/test/build con exit codes reales; migración probada con el respaldo
real de Andrés en local; preview de Vercel validado por Andrés en el iPhone antes de producción; tag `pre-v2-2`.
