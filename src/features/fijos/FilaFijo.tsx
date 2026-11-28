import { memo, useState } from 'react'
import { Link } from 'react-router'
import { Confirmar } from '../../components/ui'
import { formatCOP } from '../../lib/dinero'
import { formatFechaCorta, type Mes } from '../../lib/fechas'
import { Check, ICONO_CATEGORIA } from '../../lib/iconos'
import { pagoDe } from '../../lib/selectores'
import type { Fijo } from '../../lib/tipos'
import { useMes } from '../../routes/useMes'
import { useAlmacen } from '../../store/almacen'
import { useToasts } from '../../store/toasts'

interface FilaFijoProps {
  fijo: Fijo
  mes: Mes
  pagado: boolean
  deudaExiste: boolean
}

function FilaFijo({ fijo, mes, pagado, deudaExiste }: FilaFijoProps) {
  const { conMes } = useMes()
  const [confirmando, setConfirmando] = useState(false)
  const Icono = ICONO_CATEGORIA[fijo.categoria]
  const pago = pagoDe(fijo, mes)

  const partes: string[] = []
  if (fijo.origen === 'deuda') partes.push(deudaExiste ? 'Cuota de deuda' : 'Deuda eliminada')
  if (pagado && pago) partes.push(`Pagado el ${formatFechaCorta(pago.fecha)}`)

  const destildar = () => {
    setConfirmando(false)
    const antes = useAlmacen.getState().fijos
    useAlmacen.getState().destildarFijo(fijo.id, mes)
    if (useAlmacen.getState().fijos === antes) return // falló: el toast ya avisó
    useToasts.getState().mostrar(`Pendiente: ${fijo.nombre}`)
  }

  const alTocarCheck = () => {
    if (!pagado) {
      const antes = useAlmacen.getState().fijos
      useAlmacen.getState().tildarFijo(fijo.id, mes)
      if (useAlmacen.getState().fijos === antes) return
      useToasts.getState().mostrar(`Pagado: ${fijo.nombre}`)
      return
    }
    if (pago?.movimientoId) setConfirmando(true)
    else destildar()
  }

  return (
    <div className="flex min-h-[56px] items-center rounded-md2 bg-card pl-1 pr-4">
      <button
        type="button"
        aria-label={pagado ? 'Marcar pendiente' : 'Marcar pagado'}
        aria-pressed={pagado}
        onClick={alTocarCheck}
        className="flex h-11 w-11 shrink-0 items-center justify-center"
      >
        <span
          className={`flex h-6 w-6 items-center justify-center rounded-pill border-2 transition duration-150 ${
            pagado ? 'border-neon bg-neon text-neon-ink' : 'border-line'
          }`}
        >
          {pagado ? <Check size={16} strokeWidth={2.5} /> : null}
        </span>
      </button>
      <Link
        to={conMes(`/fijos/${fijo.id}`)}
        className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 py-2 transition duration-150 active:scale-[0.97]"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-card-2 text-text">
          <Icono size={20} strokeWidth={1.75} />
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={`block truncate text-base font-medium ${
              pagado ? 'text-text-2 line-through' : 'text-text'
            }`}
          >
            {fijo.nombre}
          </span>
          {partes.length > 0 ? (
            <span className="block truncate text-sm font-normal text-text-2">
              {partes.join(' · ')}
            </span>
          ) : null}
        </span>
        <span className="tabular shrink-0 text-base font-medium text-text">
          {formatCOP(fijo.monto)}
        </span>
      </Link>
      <Confirmar
        abierta={confirmando}
        titulo="¿Marcar pendiente?"
        texto="Se borrará el gasto que creó este pago."
        etiquetaConfirmar="Marcar pendiente"
        onConfirmar={destildar}
        onCancelar={() => setConfirmando(false)}
      />
    </div>
  )
}

export default memo(FilaFijo)
