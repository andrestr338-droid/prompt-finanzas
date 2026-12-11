interface SegmentadoProps<T extends string> {
  opciones: { id: T; nombre: string }[]
  valor: T
  onCambiar: (v: T) => void
  etiqueta: string
}

// Control segmentado (una opción activa a la vez): ≥ 44 px, borde neón en la activa.
export default function Segmentado<T extends string>({
  opciones,
  valor,
  onCambiar,
  etiqueta,
}: SegmentadoProps<T>) {
  return (
    <div role="group" aria-label={etiqueta} className="flex gap-1 rounded-md2 bg-card-2 p-1">
      {opciones.map((o) => {
        const activa = o.id === valor
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={activa}
            onClick={() => onCambiar(o.id)}
            className={`min-h-[44px] flex-1 rounded-md2 border px-3 text-base font-medium transition duration-150 active:scale-[0.97] ${
              activa ? 'border-neon bg-card text-neon' : 'border-transparent text-text-2'
            }`}
          >
            {o.nombre}
          </button>
        )
      })}
    </div>
  )
}
