import { COLORES_CATEGORIA } from '../../lib/categorias'
import type { ColorCategoria } from '../../lib/tipos'
import { CLASES_COLOR, NOMBRE_COLOR } from './clasesColor'

interface SelectorColorProps {
  valor: ColorCategoria
  onCambiar: (color: ColorCategoria) => void
}

// 7 círculos de 34 px; cada botón ocupa 44 px para el dedo.
export default function SelectorColor({ valor, onCambiar }: SelectorColorProps) {
  return (
    <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Color">
      {COLORES_CATEGORIA.map((c) => {
        const elegido = c === valor
        return (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={elegido}
            aria-label={NOMBRE_COLOR[c]}
            onClick={() => onCambiar(c)}
            className="flex h-11 w-11 items-center justify-center rounded-pill transition duration-150 active:scale-[0.97]"
          >
            <span
              className={`block h-[34px] w-[34px] rounded-pill ${CLASES_COLOR[c].fondo} ${
                elegido ? 'ring-2 ring-text ring-offset-2 ring-offset-card' : ''
              }`}
            />
          </button>
        )
      })}
    </div>
  )
}
