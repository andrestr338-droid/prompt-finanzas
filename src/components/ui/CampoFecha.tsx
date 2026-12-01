import type { Fecha } from '../../lib/fechas'

interface CampoFechaProps {
  valor: Fecha
  onCambiar: (f: Fecha) => void
  etiqueta: string
}

export default function CampoFecha({ valor, onCambiar, etiqueta }: CampoFechaProps) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-text-2">{etiqueta}</span>
      <input
        type="date"
        value={valor}
        onChange={(e) => {
          if (e.target.value) onCambiar(e.target.value)
        }}
        className="tabular min-h-[52px] w-full rounded-md2 bg-card-2 px-4 text-base font-medium text-text outline-none"
      />
    </label>
  )
}
