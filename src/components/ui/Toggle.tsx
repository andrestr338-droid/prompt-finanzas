interface ToggleProps {
  activo: boolean
  onCambiar: (v: boolean) => void
  etiqueta: string
  descripcion?: string
}

export default function Toggle({ activo, onCambiar, etiqueta, descripcion }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      onClick={() => onCambiar(!activo)}
      className="flex min-h-[56px] w-full items-center gap-3 rounded-md2 text-left transition duration-150 active:scale-[0.97]"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-base font-medium text-text">{etiqueta}</span>
        {descripcion ? <span className="block text-sm text-text-2">{descripcion}</span> : null}
      </span>
      <span
        className={`flex h-[44px] w-[52px] shrink-0 items-center justify-center`}
        aria-hidden="true"
      >
        <span
          className={`relative h-8 w-[52px] rounded-pill transition-colors duration-200 ${
            activo ? 'bg-neon' : 'bg-card-2'
          }`}
        >
          <span
            className={`absolute left-1 top-1 h-6 w-6 rounded-pill transition-transform duration-200 ${
              activo ? 'translate-x-5 bg-neon-ink' : 'translate-x-0 bg-text-2'
            }`}
          />
        </span>
      </span>
    </button>
  )
}
