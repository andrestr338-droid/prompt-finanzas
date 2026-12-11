import type { Ref } from 'react'
import { formatCOPInput, parseCOP } from '../../lib/dinero'

interface CampoMontoProps {
  valor: number
  onCambiar: (n: number) => void
  autoFocus?: boolean
  grande?: boolean
  etiqueta?: string
  etiquetaOculta?: boolean // la etiqueta queda solo para lectores de pantalla
  disabled?: boolean
  onBlur?: () => void
  inputRef?: Ref<HTMLInputElement>
}

export default function CampoMonto({
  valor,
  onCambiar,
  autoFocus,
  grande,
  etiqueta = 'Monto',
  etiquetaOculta = false,
  disabled,
  onBlur,
  inputRef,
}: CampoMontoProps) {
  const texto = valor > 0 ? formatCOPInput(String(valor)) : ''
  return (
    <label className="block">
      <span className={etiquetaOculta ? 'sr-only' : 'mb-1 block text-sm text-text-2'}>{etiqueta}</span>
      <span className="flex min-h-[52px] items-center gap-2 rounded-md2 bg-card-2 px-4">
        <span
          className={`tabular text-text-2 ${grande ? 'text-[32px] font-semibold' : 'text-base font-medium'}`}
        >
          $
        </span>
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          pattern="[0-9.]*"
          autoFocus={autoFocus}
          disabled={disabled}
          onBlur={onBlur}
          placeholder="0"
          value={texto}
          onChange={(e) => onCambiar(parseCOP(e.target.value))}
          className={`tabular min-w-0 flex-1 bg-transparent text-text outline-none placeholder:text-text-3 disabled:text-text-3 ${
            grande ? 'py-2 text-[32px] font-semibold' : 'text-base font-medium'
          }`}
        />
      </span>
    </label>
  )
}
