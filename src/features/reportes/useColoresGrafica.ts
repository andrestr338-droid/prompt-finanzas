import { useState } from 'react'

export interface ColoresGrafica {
  neon: string
  texto2: string
  texto3: string
  linea: string
  card2: string
}

function leer(estilo: CSSStyleDeclaration | null, token: string): string {
  return estilo ? estilo.getPropertyValue(token).trim() : ''
}

// Lee los tokens CSS una sola vez: Recharts necesita strings en fill/stroke y los literales
// de color están prohibidos fuera de tokens.css.
export function useColoresGrafica(): ColoresGrafica {
  const [colores] = useState<ColoresGrafica>(() => {
    const estilo =
      typeof document === 'undefined' ? null : getComputedStyle(document.documentElement)
    return {
      neon: leer(estilo, '--neon'),
      texto2: leer(estilo, '--text-2'),
      texto3: leer(estilo, '--text-3'),
      linea: leer(estilo, '--line'),
      card2: leer(estilo, '--card-2'),
    }
  })
  return colores
}
