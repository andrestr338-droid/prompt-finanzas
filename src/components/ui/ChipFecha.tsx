import { formatFechaChip, type Fecha } from '../../lib/fechas'

interface ChipFechaProps {
  fecha: Fecha
}

export default function ChipFecha({ fecha }: ChipFechaProps) {
  return (
    <span className="tabular inline-block rounded-sm2 bg-pill px-2.5 py-1 text-xs font-medium text-text-2">
      {formatFechaChip(fecha)}
    </span>
  )
}
