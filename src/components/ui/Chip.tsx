import type { ReactNode } from 'react'
import type { LucideIcon } from '../../lib/iconos'

interface ChipProps {
  seleccionado: boolean
  icono?: LucideIcon
  children: ReactNode
  onClick: () => void
}

export default function Chip({ seleccionado, icono: Icono, children, onClick }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={seleccionado}
      onClick={onClick}
      className={`flex min-h-[44px] items-center gap-2 rounded-md2 border bg-card-2 px-4 text-base font-medium transition duration-150 active:scale-[0.97] ${
        seleccionado ? 'border-neon text-neon' : 'border-card-2 text-text'
      }`}
    >
      {Icono ? <Icono size={20} strokeWidth={1.75} /> : null}
      {children}
    </button>
  )
}
