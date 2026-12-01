import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ChevronRight, type LucideIcon } from '../../lib/iconos'

interface FilaProps {
  icono?: LucideIcon
  inicio?: ReactNode // en lugar de `icono`, un elemento propio (p. ej. el círculo de una categoría)
  titulo: string
  subtitulo?: string
  valor?: ReactNode
  to?: string
  onClick?: () => void
  chevron?: boolean
  peligro?: boolean
  plana?: boolean // sin fondo, radio ni relleno lateral (filas dentro de una lista)
  className?: string
}

export default function Fila({
  icono: Icono,
  inicio,
  titulo,
  subtitulo,
  valor,
  to,
  onClick,
  chevron,
  peligro,
  plana = false,
  className = '',
}: FilaProps) {
  const tocable = Boolean(to || onClick)
  const clases = `flex min-h-[56px] w-full items-center gap-3 py-2 text-left ${
    plana ? '' : 'rounded-md2 bg-card px-4'
  } ${
    tocable ? 'transition duration-150 active:scale-[0.97]' : ''
  } ${className}`

  const contenido = (
    <>
      {inicio ?? null}
      {Icono ? (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-card-2 text-text">
          <Icono size={20} strokeWidth={1.75} />
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-base font-medium ${peligro ? 'text-alert' : 'text-text'}`}>{titulo}</span>
        {subtitulo ? (
          <span className="block truncate text-sm font-normal text-text-2">{subtitulo}</span>
        ) : null}
      </span>
      {valor !== undefined ? (
        <span className="tabular shrink-0 text-base font-medium text-text">{valor}</span>
      ) : null}
      {chevron ? (
        <ChevronRight size={20} strokeWidth={1.75} className="shrink-0 text-text-3" />
      ) : null}
    </>
  )

  if (to) {
    return (
      <Link to={to} className={clases}>
        {contenido}
      </Link>
    )
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={clases}>
        {contenido}
      </button>
    )
  }
  return <div className={clases}>{contenido}</div>
}
