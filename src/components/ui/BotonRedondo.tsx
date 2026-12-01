import { Link } from 'react-router'
import type { LucideIcon } from '../../lib/iconos'

interface BotonRedondoProps {
  icono: LucideIcon
  etiqueta: string
  to?: string
  onClick?: () => void
}

const clases =
  'flex h-11 w-11 items-center justify-center rounded-pill bg-pill text-text transition duration-150 active:scale-[0.97]'

export default function BotonRedondo({ icono: Icono, etiqueta, to, onClick }: BotonRedondoProps) {
  const icono = <Icono size={20} strokeWidth={1.75} />
  if (to) {
    return (
      <Link to={to} aria-label={etiqueta} className={clases}>
        {icono}
      </Link>
    )
  }
  return (
    <button type="button" aria-label={etiqueta} onClick={onClick} className={clases}>
      {icono}
    </button>
  )
}
