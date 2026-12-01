import { formatCOP } from '../../lib/dinero'

interface PildoraResumenProps {
  tono: 'alerta' | 'ok'
  etiqueta: string
  monto: number
}

export default function PildoraResumen({ tono, etiqueta, monto }: PildoraResumenProps) {
  return (
    <span className="flex items-center gap-1.5 rounded-pill bg-pill px-2.5 py-1.5 text-xs font-semibold">
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 shrink-0 rounded-pill ${tono === 'alerta' ? 'bg-alert' : 'bg-ok'}`}
      />
      <span className="font-medium text-text-2">{etiqueta}</span>
      <span className="tabular text-text">{formatCOP(monto).replace('$ ', '')}</span>
    </span>
  )
}
