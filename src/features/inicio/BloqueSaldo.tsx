import { PildoraResumen } from '../../components/ui'
import { sinSigno } from '../../lib/dinero'
import { useTemaEfectivo } from '../../lib/useTema'
import { useContador } from './useContador'

interface BloqueSaldoProps {
  saldo: number
  gastos: number
  ingresos: number
}

export default function BloqueSaldo({ saldo, gastos, ingresos }: BloqueSaldoProps) {
  const tema = useTemaEfectivo()
  const ref = useContador(Math.abs(saldo))
  const positivo = saldo >= 0
  const color = !positivo ? 'text-alert' : tema === 'oscuro' ? 'text-neon glow-texto' : 'text-text'

  return (
    <div className="flex flex-col items-center text-center">
      <p className="text-xs font-medium uppercase tracking-wide text-text-2">
        {positivo ? 'Te queda este mes' : 'Te pasaste este mes'}
      </p>
      <p className="tabular mt-2 flex items-baseline justify-center gap-1">
        <span className="text-[20px] font-semibold text-text-2">$</span>
        <span ref={ref} className={`text-[42px] font-bold leading-none tracking-[-0.03em] ${color}`}>
          {sinSigno(saldo)}
        </span>
      </p>
      <div className="mt-3 flex justify-center gap-2">
        <PildoraResumen tono="alerta" etiqueta="Gastos" monto={gastos} />
        <PildoraResumen tono="ok" etiqueta="Ingresos" monto={ingresos} />
      </div>
    </div>
  )
}
