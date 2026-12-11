import { createElement } from 'react'
import { iconoCategoria } from '../../lib/iconos'

export default function IconoLista({ icono, tamano = 20 }: { icono: string; tamano?: number }) {
  return createElement(iconoCategoria(icono), {
    size: tamano,
    strokeWidth: 1.75,
    'aria-hidden': true,
  })
}
