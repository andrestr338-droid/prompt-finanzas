import type { ReactNode } from 'react'
import type { LucideIcon } from '../../lib/iconos'

interface ChipProps {
  seleccionado: boolean
  icono?: LucideIcon
  children: ReactNode
  onClick: () => void
  // 'borde' (por defecto): seleccionado = borde y texto neón. 'lleno': fondo neón y texto tinta.
  variante?: 'borde' | 'lleno'
}

export default function Chip({
  seleccionado,
  icono: Icono,
  children,
  onClick,
  variante = 'borde',
}: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={seleccionado}
      onClick={onClick}
      className={`flex min-h-[44px] max-w-full shrink-0 items-center gap-2 rounded-md2 border px-4 text-base font-medium transition duration-150 active:scale-[0.97] ${
        !seleccionado
          ? 'border-card-2 bg-card-2 text-text'
          : variante === 'lleno'
            ? 'border-neon bg-neon text-neon-ink'
            : 'border-neon bg-card-2 text-neon'
      }`}
    >
      {Icono ? <Icono size={20} strokeWidth={1.75} /> : null}
      <span className="min-w-0 truncate">{children}</span>
    </button>
  )
}
