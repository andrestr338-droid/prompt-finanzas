import { createElement } from 'react'
import { ICONOS_CATEGORIA, NOMBRE_ICONO } from '../../lib/iconos'
import type { ColorCategoria } from '../../lib/tipos'
import { useTemaEfectivo } from '../../lib/useTema'
import { CLASES_COLOR } from './clasesColor'

interface SelectorIconoProps {
  valor: string
  onCambiar: (icono: string) => void
  color: ColorCategoria
}

// Cuadrícula de 6 por fila; el elegido lleva borde neón y, en claro, el fondo del color elegido.
export default function SelectorIcono({ valor, onCambiar, color }: SelectorIconoProps) {
  const tema = useTemaEfectivo()
  const { fondo, tinta } = CLASES_COLOR[color]
  return (
    <div className="grid grid-cols-6 gap-2" role="radiogroup" aria-label="Icono">
      {Object.entries(ICONOS_CATEGORIA).map(([clave, Icono]) => {
        const elegido = clave === valor
        const colores = elegido && tema === 'claro' ? `${fondo} ${tinta}` : 'bg-card-2 text-text'
        return (
          <button
            key={clave}
            type="button"
            role="radio"
            aria-checked={elegido}
            aria-label={NOMBRE_ICONO[clave] ?? clave}
            onClick={() => onCambiar(clave)}
            className={`flex h-11 w-full items-center justify-center rounded-md2 transition duration-150 active:scale-[0.97] ${colores} ${
              elegido ? 'ring-2 ring-neon' : ''
            }`}
          >
            {createElement(Icono, { size: 20, strokeWidth: 1.75 })}
          </button>
        )
      })}
    </div>
  )
}
