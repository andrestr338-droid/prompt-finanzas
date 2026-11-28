import { ChevronLeft, ChevronRight } from '../../lib/iconos'
import { nombreMes, sumarMeses, type Mes } from '../../lib/fechas'

interface SelectorMesProps {
  mes: Mes
  onCambiar: (mes: Mes) => void
  mesActual: Mes
}

const boton =
  'vidrio flex h-11 w-11 items-center justify-center rounded-pill text-text transition active:scale-[0.97] duration-150'

export default function SelectorMes({ mes, onCambiar, mesActual }: SelectorMesProps) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label="Mes anterior"
        className={boton}
        onClick={() => onCambiar(sumarMeses(mes, -1))}
      >
        <ChevronLeft size={20} strokeWidth={1.75} />
      </button>
      <button
        type="button"
        className="vidrio flex h-11 min-w-[44px] items-center justify-center rounded-pill px-5 text-base font-medium text-text transition duration-150 active:scale-[0.97]"
        onClick={() => onCambiar(mesActual)}
      >
        {nombreMes(mes)}
      </button>
      <button
        type="button"
        aria-label="Mes siguiente"
        className={boton}
        onClick={() => onCambiar(sumarMeses(mes, 1))}
      >
        <ChevronRight size={20} strokeWidth={1.75} />
      </button>
    </div>
  )
}
