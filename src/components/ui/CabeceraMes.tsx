import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { ChevronDown } from '../../lib/iconos'
import { nombreMes } from '../../lib/fechas'
import { useMes } from '../../routes/useMes'

interface CabeceraMesProps {
  acciones?: ReactNode
}

// Cabecera de las pestañas: píldora con el mes (abre la hoja de meses) y acciones a la derecha.
export default function CabeceraMes({ acciones }: CabeceraMesProps) {
  const { mes, mesActual } = useMes()
  const { pathname, search } = useLocation()
  const base = pathname.replace(/\/+$/, '')
  const destino = `${base}/mes${search}`
  const conAño = mes.slice(0, 4) !== mesActual.slice(0, 4)

  return (
    <header className="flex items-center justify-between">
      <Link
        to={destino}
        className="vidrio flex h-11 items-center gap-1.5 rounded-pill px-4 text-[15px] font-semibold text-text transition duration-150 active:scale-[0.97]"
      >
        {nombreMes(mes, { conAño })}
        <ChevronDown size={16} strokeWidth={1.75} />
      </Link>
      <div className="flex items-center gap-2">{acciones}</div>
    </header>
  )
}
