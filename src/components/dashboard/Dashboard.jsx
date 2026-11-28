import HeroCard from './HeroCard.jsx'
import ResumenChips from './ResumenChips.jsx'
import MiniBarChart from './MiniBarChart.jsx'
import Alertas from './Alertas.jsx'
import MisTarjetas from './MisTarjetas.jsx'
import { calcularSaldoMes } from '@/utils/calculos.js'
import { getMesActual } from '@/utils/formatters.js'
import { compartirRespaldoV1 } from '@/utils/respaldo.js'

export default function Dashboard({ transacciones, deudas, metas, tarjetas, onAgregarTarjeta, onEliminarTarjeta }) {
  const { mes, año } = getMesActual()
  const { ingresos, gastos, saldo } = calcularSaldoMes(transacciones, mes, año)

  return (
    <div className="flex flex-col pb-safe">
      <div className="px-5 pt-14 pb-2">
        <h1 className="text-text-primary text-2xl font-semibold">Mi Finanzas</h1>
      </div>

      <HeroCard saldo={saldo} ingresos={ingresos} gastos={gastos} />
      <ResumenChips ingresos={ingresos} gastos={gastos} />
      <MiniBarChart transacciones={transacciones} />
      <Alertas ingresos={ingresos} gastos={gastos} deudas={deudas} metas={metas} />
      <MisTarjetas tarjetas={tarjetas} onAgregar={onAgregarTarjeta} onEliminar={onEliminarTarjeta} />

      <div className="mx-5 mt-4 bg-surface rounded-card border border-border p-4">
        <h2 className="text-text-primary font-semibold">Respaldo</h2>
        <p className="text-text-secondary text-xs mt-1">Descarga una copia de todos tus datos. Sirve para la próxima versión de la app.</p>
        <button
          onClick={() => compartirRespaldoV1().catch(() => alert('No se pudo exportar el respaldo'))}
          className="mt-3 bg-primary/20 text-primary text-sm font-medium px-4 py-2 rounded-chip active:scale-95 transition-transform"
        >
          Exportar respaldo
        </button>
      </div>

      <div className="h-4" />
    </div>
  )
}
