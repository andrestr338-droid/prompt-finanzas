import { sinSigno } from '../../lib/dinero'

interface BloqueTotalProps {
  etiqueta: string
  valor: number
}

// Total del mes centrado: micro etiqueta + monto grande con el $ más chico.
export default function BloqueTotal({ etiqueta, valor }: BloqueTotalProps) {
  return (
    <div className="mt-2 text-center">
      <p className="text-xs font-medium uppercase tracking-wide text-text-2">{etiqueta}</p>
      <p className="tabular mt-1 text-[34px] font-bold leading-tight text-text">
        <span className="mr-0.5 text-[18px] font-medium text-text-2">$</span>
        {sinSigno(valor)}
      </p>
    </div>
  )
}
