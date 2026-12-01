import { createElement } from 'react'
import { iconoCategoria } from '../../lib/iconos'
import type { Categoria } from '../../lib/tipos'
import { useTemaEfectivo } from '../../lib/useTema'
import { CLASES_COLOR } from './clasesColor'

interface IconoCategoriaProps {
  categoria: Pick<Categoria, 'icono' | 'color'>
  tamano?: number
}

// Círculo con el icono: en claro, teñido con el color de la categoría; en oscuro, --card-2.
export default function IconoCategoria({ categoria, tamano = 40 }: IconoCategoriaProps) {
  const tema = useTemaEfectivo()
  const { fondo, tinta } = CLASES_COLOR[categoria.color]
  const clases = tema === 'claro' ? `${fondo} ${tinta}` : 'bg-card-2 text-text'
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-pill ${clases}`}
      style={{ width: tamano, height: tamano }}
      aria-hidden="true"
    >
      {createElement(iconoCategoria(categoria.icono), { size: Math.round(tamano / 2), strokeWidth: 1.75 })}
    </span>
  )
}
