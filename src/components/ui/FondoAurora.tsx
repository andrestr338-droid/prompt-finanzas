import type { CSSProperties } from 'react'

// Tres manchas desenfocadas detrás de todo (DESIGN.md §1, Fondo Aurora).
// La opacidad base va en --o; index.css la usa (y la reduce a la mitad con
// prefers-reduced-transparency).
const opacidad = (o: number) => ({ '--o': o }) as CSSProperties

export default function FondoAurora() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        className="aurora pointer-events-none absolute -left-[12vw] -top-[10vw] h-[45vw] w-[45vw] rounded-full bg-aurora-1 blur-[80px]"
        style={opacidad(0.1)}
      />
      <div
        className="aurora pointer-events-none absolute -right-[15vw] top-[40vh] h-[45vw] w-[45vw] rounded-full bg-aurora-2 blur-[80px]"
        style={opacidad(0.08)}
      />
      <div
        className="aurora pointer-events-none absolute -bottom-[12vw] -left-[10vw] h-[45vw] w-[45vw] rounded-full bg-aurora-3 blur-[80px]"
        style={opacidad(0.07)}
      />
    </div>
  )
}
