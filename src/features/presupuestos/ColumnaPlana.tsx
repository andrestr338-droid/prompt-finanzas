import { createElement } from 'react'
import { iconoCategoria } from '../../lib/iconos'
import type { ColorCategoria } from '../../lib/tipos'

export interface ColumnaPlanaProps {
  color: ColorCategoria
  alturaTarro: number // 0–1, contorno del presupuesto
  alturaAgua: number // 0–1, relativo al contorno
  alturaPendiente: number // 0–1, relativo al relleno: franja clara de compras con tarjeta sin pagar
  factorExceso: number // gastado / presupuesto (1 si no hay presupuesto)
  excedido: boolean
  alerta: boolean // pct >= 80: el porcentaje va en rojo (spec §5.6)
  sinPresupuesto: boolean
  icono: string
  monto: string
  pct?: string
}

// Tailwind no arma `bg-cat-${color}` en tiempo de ejecución: clases literales por color.
const COLOR: Record<ColorCategoria, { fondo: string; tinta: string }> = {
  gris: { fondo: 'bg-cat-gris', tinta: 'text-cat-gris-ink' },
  amarillo: { fondo: 'bg-cat-amarillo', tinta: 'text-cat-amarillo-ink' },
  durazno: { fondo: 'bg-cat-durazno', tinta: 'text-cat-durazno-ink' },
  rosa: { fondo: 'bg-cat-rosa', tinta: 'text-cat-rosa-ink' },
  menta: { fondo: 'bg-cat-menta', tinta: 'text-cat-menta-ink' },
  azul: { fondo: 'bg-cat-azul', tinta: 'text-cat-azul-ink' },
  cian: { fondo: 'bg-cat-cian', tinta: 'text-cat-cian-ink' },
}

// Columna plana (tema claro): relleno del color de la categoría sobre el contorno punteado
// del presupuesto; si se pasa, sobresale del contorno (hasta 1,15×). Alturas proporcionales;
// el caption va anclado abajo, encima del relleno (si el relleno es bajo, queda sobre el contorno).
export default function ColumnaPlana({
  color,
  alturaTarro,
  alturaAgua,
  alturaPendiente,
  factorExceso,
  excedido,
  alerta,
  sinPresupuesto,
  icono,
  monto,
  pct,
}: ColumnaPlanaProps) {
  const proporcion = sinPresupuesto ? 1 : excedido ? Math.min(1.15, factorExceso) : alturaAgua
  // Nunca más alto que el área de la gráfica (la categoría con el mayor presupuesto puede pasarse).
  const altura = Math.min(1, proporcion * alturaTarro)
  const { fondo, tinta } = COLOR[color]

  return (
    <div className="relative flex h-full w-full items-end">
      {!sinPresupuesto && (
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 right-0 rounded-lg2 border-[1.5px] border-dashed border-text-3"
          style={{ height: `${alturaTarro * 100}%` }}
        />
      )}
      <div
        aria-hidden="true"
        className={`relative w-full overflow-hidden rounded-lg2 transition-[height] duration-[400ms] ${fondo}`}
        style={{ height: `${altura * 100}%` }}
      >
        {alturaPendiente > 0 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-0 right-0 top-0 bg-card opacity-50"
            style={{ height: `${alturaPendiente * 100}%` }}
          />
        )}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center pb-3.5">
        {createElement(iconoCategoria(icono), {
          size: 20,
          strokeWidth: 1.75,
          'aria-hidden': true,
          className: `mb-1.5 shrink-0 ${tinta}`,
        })}
        <span className="text-[13px] font-bold tabular-nums text-text">{monto}</span>
        {pct !== undefined && (
          <span
            className={`mt-px text-[11px] font-medium tabular-nums ${alerta ? 'text-alert' : 'text-text-2'}`}
          >
            {pct}
          </span>
        )}
      </div>
    </div>
  )
}
