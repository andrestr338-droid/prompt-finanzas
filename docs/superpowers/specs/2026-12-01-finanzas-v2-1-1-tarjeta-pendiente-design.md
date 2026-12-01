# FinanzasCOP v2.1.1 — Compras con tarjeta pendientes en el tarro; el pago de tarjeta no cuenta en presupuestos

> Adición a `2026-11-30-finanzas-v2-1-categorias-design.md`. Decisión de Andrés del 2026-12-01
> (conversación sobre "¿el presupuesto de Varios suma las compras con tarjeta?").

## 1. Intención

Andrés quiere llevar el control del presupuesto desde el momento de la compra, aunque pague la
tarjeta después, pero sin contar la misma plata dos veces y sabiendo cuánto de lo gastado aún
no ha salido de su cuenta. En sus palabras: "que vaya contando en el presupuesto, sea la
categoría que sea; que en el tarro haya una parte que se divida: los gastos normales y la parte
de gastos de tarjeta; y en el momento que se ponga el pago de la tarjeta, se combine y quede un
solo gasto en el tarro".

## 2. Reglas **[Andrés]**

1. **La compra con tarjeta cuenta en el presupuesto de su categoría desde que se registra**
   (como hoy). Mientras `pagadoCon === null` es "pendiente".
2. **El pago de la tarjeta (`liquidaTarjeta !== null`) NO cuenta en ningún presupuesto**: ni en el
   de Deuda ni en ninguno. No es un gasto nuevo, es mover la plata. Sigue bajando el saldo del
   mes (`totalesMes`) y sigue apareciendo en las listas y en el servicio de deuda del reporte.
   El presupuesto de Deuda queda solo para cuotas de préstamos (`deudaId`) y lo que el usuario
   registre a mano en esa categoría.
3. **En el tarro, la parte pendiente se ve distinta:** la franja superior del agua, proporcional
   a `pendiente / gastado`, va en un tono más claro (agua al 50 % de opacidad). Al pagar la
   tarjeta las compras pasan a `pagadoCon = id` y la franja desaparece: queda un solo gasto.
   En tema claro, la misma franja con el color de la categoría al 50 %.
4. **Debajo de la gráfica** (Inicio y Gastos), cuando hay pendiente en el mes: una línea de
   13 px en `--text-2`: `"De esto, $ 180.000 en tarjeta sin pagar"` (suma de todas las
   categorías con columna visible). Va debajo de la línea roja de "sobre el presupuesto".
5. Los avisos de porcentaje siguen disparándose al registrar la compra (regla 1). Pagar la
   tarjeta ya no mueve ningún tarro, así que no genera avisos.

## 3. Modelo y selectores **[Claude]**

- `gastadoPorCategoria(movs, mes, categorias)`: igual que hoy PERO excluye los movimientos con
  `liquidaTarjeta !== null`.
- Nueva `pendienteTarjetaPorCategoria(movs, mes, categorias): Record<string, number>`: suma por
  categoría de los gastos `metodoPago === 'tc' && pagadoCon === null` del mes (misma regla de
  mes que `gastadoPorCategoria`).
- `ColumnaGrafica` gana `pendiente: number` y `alturaPendiente: number` (0–1, fracción de la
  altura del AGUA: `gastado > 0 ? pendiente / gastado : 0`, redondeada a 2 decimales). `datosGrafica`
  recibe `opciones.pendiente?: Record<string, number>` (por defecto `{}`); la columna "Otras"
  suma el pendiente de las agrupadas.
- `Tarro` y `ColumnaPlana` ganan `alturaPendiente`. En `Tarro`, la franja clara es un `div`
  absoluto dentro del agua, `top: 0`, `height: alturaPendiente*100%`, `opacity .5`? No: el agua
  queda al 100 % y la franja superior se pinta con el color del fondo del tarro al 50 % encima
  del agua (`bg-card` con `opacity-50`), lo que la aclara sin tocar las olas. En `ColumnaPlana`,
  igual con `bg-card` al 50 %. Las olas y el brillo siguen arriba del todo.
- `resumenPendienteTarjeta(columnas): number` = suma de `pendiente` de las columnas visibles.
- Sin cambios de esquema ni de migración. `package.json` → `2.1.1`.

## 4. Fuera de alcance

Mostrar el pendiente por tarjeta individual (ya está en la pestaña Tarjetas), cambiar cómo se
registra el pago, tocar el saldo del mes.
