import { createElement } from 'react'
import { iconoCategoria } from '../../lib/iconos'
import type { ColorCategoria } from '../../lib/tipos'

export interface ColumnaPlanaProps {
  color: ColorCategoria
  alturaTarro: number // 0–1, contorno del presupuesto
  alturaAgua: number // 0–1, relativo al contorno
  factorExceso: number // gastado / presupuesto (1 si no hay presupuesto)
  excedido: boolean
  alerta: boolean // pct >= 80: el porcentaje va en rojo (spec §5.6)
  sinPresupuesto: boolean
  compacta?: boolean
  icono: string
  monto: string
  pct?: string
}

// Tailwind no arma `bg-cat-${color}` en tiempo de ejecución: clases literales por color.
const COLOR: Record<ColorCategoria, string> = {
  gris: 'bg-cat-gris text-cat-gris-ink',
  amarillo: 'bg-cat-amarillo text-cat-amarillo-ink',
  durazno: 'bg-cat-durazno text-cat-durazno-ink',
  rosa: 'bg-cat-rosa text-cat-rosa-ink',
  menta: 'bg-cat-menta text-cat-menta-ink',
  azul: 'bg-cat-azul text-cat-azul-ink',
  cian: 'bg-cat-cian text-cat-cian-ink',
}

// Columna plana (tema claro): relleno del color de la categoría sobre el contorno punteado
// del presupuesto; si se pasa, sobresale del contorno (hasta 1,15×).
export default function ColumnaPlana({
  color,
  alturaTarro,
  alturaAgua,
  factorExceso,
  excedido,
  alerta,
  sinPresupuesto,
  compacta = false,
  icono,
  monto,
  pct,
}: ColumnaPlanaProps) {
  const proporcion = sinPresupuesto ? 1 : excedido ? Math.min(1.15, factorExceso) : alturaAgua
  // Nunca más alto que el área de la gráfica (la categoría con el mayor presupuesto puede pasarse).
  const altura = Math.min(1, proporcion * alturaTarro)
  // Alto mínimo para que icono, monto y porcentaje quepan dentro del relleno; el contorno
  // sube al mismo mínimo para que el relleno no lo supere salvo si se excede.
  const minimo = compacta ? 60 : 84
  const minimoClase = compacta ? 'min-h-[60px]' : 'min-h-[84px]'

  return (
    <div className="relative flex h-full w-full items-end">
      {!sinPresupuesto && (
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 right-0 rounded-lg2 border-[1.5px] border-dashed border-text-3"
          style={{ height: `max(${alturaTarro * 100}%, ${minimo}px)` }}
        />
      )}
      <div
        className={`relative flex w-full flex-col items-center justify-end rounded-lg2 pb-3.5 transition-[height] duration-[400ms] ${minimoClase} ${COLOR[color]}`}
        style={{ height: `max(${altura * 100}%, ${minimo}px)` }}
      >
        {createElement(iconoCategoria(icono), {
          size: 20,
          strokeWidth: 1.75,
          'aria-hidden': true,
          className: 'mb-1.5 shrink-0',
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
