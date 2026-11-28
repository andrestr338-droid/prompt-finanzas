import type { InputHTMLAttributes } from 'react'

type CampoTextoProps = InputHTMLAttributes<HTMLInputElement> & { etiqueta: string }

export default function CampoTexto({ etiqueta, className = '', ...resto }: CampoTextoProps) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-text-2">{etiqueta}</span>
      <input
        type="text"
        {...resto}
        className={`min-h-[52px] w-full rounded-md2 bg-card-2 px-4 text-base font-medium text-text outline-none placeholder:text-text-3 ${className}`}
      />
    </label>
  )
}
