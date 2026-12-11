import { createElement } from 'react'
import { formatCOP, formatCorto } from '../../lib/dinero'
import { iconoCategoria } from '../../lib/iconos'
import type { ColumnaGrafica } from '../../lib/selectores'
import { useTemaEfectivo } from '../../lib/useTema'
import ColumnaPlana from './ColumnaPlana'
import Tarro from './Tarro'
import './grafica.css'

export interface GraficaPresupuestosProps {
  columnas: ColumnaGrafica[]
  compacta?: boolean
  onTocar?: (categoriaId: string) => void
  className?: string
}

const MAX_COLUMNAS_SIN_SCROLL = 5

function etiquetaAccesible(c: ColumnaGrafica): string {
  return c.presupuesto !== null
    ? `${c.etiqueta}: ${c.pct} % de ${formatCOP(c.presupuesto)}`
    : `${c.etiqueta}: ${formatCOP(c.gastado)}, sin presupuesto`
}

// Gráfica de presupuestos: tarros de agua en oscuro, columnas planas en claro (spec §5.6).
export default function GraficaPresupuestos({
  columnas,
  compacta = false,
  onTocar,
  className = '',
}: GraficaPresupuestosProps) {
  const tema = useTemaEfectivo()
  const conScroll = columnas.length > MAX_COLUMNAS_SIN_SCROLL
  const alto = compacta ? 'h-[190px]' : 'h-[300px]'
  // Una sola categoría: un tarro al ancho de una columna de cinco, centrado (no a todo el ancho).
  const unica = columnas.length === 1
  const rejilla = conScroll
    ? 'grafica-scroll flex items-end gap-3 overflow-x-auto'
    : unica
      ? 'flex items-end justify-center gap-3'
      : 'grid grid-flow-col auto-cols-fr items-end gap-3'
  const anchoColumna = conScroll
    ? 'w-[68px] shrink-0 snap-start'
    : unica
      ? 'w-[calc((100%-3rem)/5)] min-w-0'
      : 'min-w-0'

  return (
    <div className={`${alto} ${rejilla} ${className}`}>
      {columnas.map((c) => {
        const cat = c.categoria
        const sinPresupuesto = c.presupuesto === null
        const id = cat?.id ?? `otras-${c.etiqueta}`
        const pct = !compacta && !sinPresupuesto ? `${c.pct} %` : undefined
        const tocar = c.tocable && cat ? () => onTocar?.(cat.id) : undefined
        const boton = `flex h-full flex-col items-center justify-end ${anchoColumna} ${
          c.tocable ? 'transition-transform duration-150 active:scale-[0.97]' : 'cursor-default'
        }`

        if (tema === 'claro') {
          const factorExceso = c.presupuesto ? c.gastado / c.presupuesto : 1
          return (
            <button
              key={id}
              type="button"
              disabled={!c.tocable}
              aria-label={etiquetaAccesible(c)}
              onClick={tocar}
              className={boton}
            >
              <ColumnaPlana
                color={cat?.color ?? 'gris'}
                alturaTarro={c.alturaTarro}
                alturaAgua={c.alturaAgua}
                factorExceso={factorExceso}
                excedido={c.excedido}
                alerta={c.alerta}
                sinPresupuesto={sinPresupuesto}
                icono={c.icono}
                monto={formatCorto(c.gastado)}
                pct={pct}
              />
            </button>
          )
        }

        return (
          <button
            key={id}
            type="button"
            disabled={!c.tocable}
            aria-label={etiquetaAccesible(c)}
            onClick={tocar}
            className={boton}
          >
            <div className="flex min-h-0 w-full flex-1 items-end">
              <Tarro
                alturaTarro={c.alturaTarro}
                alturaAgua={c.alturaAgua}
                excedido={c.excedido}
                alerta={c.alerta}
                sinPresupuesto={sinPresupuesto}
              />
            </div>
            <div className="mt-2.5 flex flex-col items-center">
              <span className="grid h-[30px] w-[30px] place-items-center rounded-pill bg-card-2 text-text">
                {createElement(iconoCategoria(c.icono), {
                  size: 16,
                  strokeWidth: 1.75,
                  'aria-hidden': true,
                })}
              </span>
              <span className="mt-1.5 text-[13px] font-bold tabular-nums text-text">
                {formatCorto(c.gastado)}
              </span>
              {pct !== undefined && (
                <span
                  className={`mt-px text-[11px] font-medium tabular-nums ${c.alerta ? 'text-alert' : 'text-text-2'}`}
                >
                  {pct}
                </span>
              )}
            </div>
          </button>
        )
      })}
    </div>
  )
}
