import { createElement } from 'react'
import { ICONOS_CATEGORIA, ETIQUETA_ICONO } from '../../lib/iconos'

interface SelectorIconoProps {
  valor: string
  onCambiar: (icono: string) => void
  // Clases extra del icono elegido (p. ej. el color de la categoría en tema claro).
  claseElegido?: string
}

// Cuadrícula de 6 por fila; el elegido lleva borde neón.
export default function SelectorIcono({ valor, onCambiar, claseElegido }: SelectorIconoProps) {
  return (
    <div className="grid grid-cols-6 gap-2" role="radiogroup" aria-label="Icono">
      {Object.entries(ICONOS_CATEGORIA).map(([clave, Icono]) => {
        const elegido = clave === valor
        const colores = elegido && claseElegido ? claseElegido : 'bg-card-2 text-text'
        return (
          <button
            key={clave}
            type="button"
            role="radio"
            aria-checked={elegido}
            aria-label={ETIQUETA_ICONO[clave] ?? clave}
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
