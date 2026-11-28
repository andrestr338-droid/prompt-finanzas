import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { ChevronDown, ChevronUp } from '../../lib/iconos'
import { BarraProgreso, Fila, Tarjeta } from '../../components/ui'
import { CATEGORIAS_PRESUPUESTO, ETIQUETA_CATEGORIA } from '../../lib/categorias'
import { formatCOP } from '../../lib/dinero'
import type { Mes } from '../../lib/fechas'
import { estadoPresupuesto } from '../../lib/presupuestos'
import { gastadoPorCategoria } from '../../lib/selectores'
import { useMes } from '../../routes/useMes'
import { conFiltro, parsearFiltro, rutaPresupuesto } from './filtro'
import { useAlmacen } from '../../store/almacen'

const CLAVE = 'fc_ui_presupuestos_abierto'

function leerAbierto(): boolean {
  try {
    return window.sessionStorage.getItem(CLAVE) === '1'
  } catch {
    return false
  }
}

function guardarAbierto(abierto: boolean): void {
  try {
    window.sessionStorage.setItem(CLAVE, abierto ? '1' : '0')
  } catch {
    // sin almacenamiento: el estado solo vive en memoria
  }
}

interface PanelPresupuestosProps {
  mes: Mes
  plegable?: boolean
  base?: string
}

export default function PanelPresupuestos({
  mes,
  plegable,
  base = '/gastos',
}: PanelPresupuestosProps) {
  const { conMes } = useMes()
  const [params] = useSearchParams()
  const filtro = parsearFiltro(params.get('filtro'))
  const movimientos = useAlmacen((s) => s.movimientos)
  const presupuestos = useAlmacen((s) => s.presupuestos)
  const [abierto, setAbierto] = useState(() => (plegable ? leerAbierto() : true))
  const gastado = gastadoPorCategoria(movimientos, mes)

  const alternar = () => {
    setAbierto(!abierto)
    guardarAbierto(!abierto)
  }

  const Chevron = abierto ? ChevronUp : ChevronDown

  return (
    <section className="mb-4">
      {plegable ? (
        <button
          type="button"
          aria-expanded={abierto}
          onClick={alternar}
          className="flex min-h-[44px] w-full items-center justify-between text-left"
        >
          <span className="text-base font-medium text-text">Presupuestos</span>
          <Chevron size={20} strokeWidth={1.75} className="text-text-3" />
        </button>
      ) : null}
      {abierto ? (
        <div className="flex flex-col gap-2">
          {CATEGORIAS_PRESUPUESTO.map((cat) => {
            const p = presupuestos.find((x) => x.categoria === cat)
            const ruta = conFiltro(conMes(rutaPresupuesto(base, cat)), filtro)
            if (!p) {
              return (
                <Fila
                  key={cat}
                  titulo={ETIQUETA_CATEGORIA[cat]}
                  subtitulo="Fijar presupuesto"
                  to={ruta}
                  chevron
                />
              )
            }
            const gast = gastado[cat]
            const { pct, alerta } = estadoPresupuesto(p, gast)
            return (
              <Tarjeta key={cat} className="!p-0">
                <Fila
                  titulo={ETIQUETA_CATEGORIA[cat]}
                  valor={`${pct} %`}
                  to={ruta}
                  className="!bg-transparent"
                />
                <div className="px-4 pb-4">
                  <BarraProgreso pct={pct} alerta={alerta} />
                  <p className="tabular mt-2 text-sm text-text-2">
                    {formatCOP(gast)} / {formatCOP(p.montoMensual).replace('$ ', '')}
                  </p>
                </div>
              </Tarjeta>
            )
          })}
        </div>
      ) : null}
    </section>
  )
}
