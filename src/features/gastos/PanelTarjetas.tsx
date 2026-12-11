import { useState } from 'react'
import { ChevronDown, ChevronUp, CreditCard } from '../../lib/iconos'
import { BotonPrimario, BotonSecundario, Confirmar, EstadoVacio, Tarjeta } from '../../components/ui'
import { formatCOP } from '../../lib/dinero'
import { formatFechaCorta, nombreMes, type Mes } from '../../lib/fechas'
import { esMesAntiguo, itemsTarjetaDelMes, type GrupoTarjeta } from '../../lib/selectores'
import { useMes } from '../../routes/useMes'
import { useAlmacen } from '../../store/almacen'
import { useToasts } from '../../store/toasts'
import FilaMovimiento from './FilaMovimiento'
import { conFiltro } from './filtro'

const microEtiqueta = 'text-xs font-medium uppercase tracking-wide text-text-3'

function GrupoTarjetaVista({
  grupo,
  mes,
  antiguo,
}: {
  grupo: GrupoTarjeta
  mes: Mes
  antiguo: boolean
}) {
  const { conMes } = useMes()
  const tarjetas = useAlmacen((s) => s.tarjetas)
  const [confirmando, setConfirmando] = useState(false)
  const [verPagados, setVerPagados] = useState(false)
  const { tarjeta } = grupo
  const nombreDelMes = nombreMes(mes, { conAño: false }).toLowerCase()
  const Chevron = verPagados ? ChevronUp : ChevronDown

  const ultimo = grupo.pagos[grupo.pagos.length - 1]
  // Pago antiguo (marca o gasto de Deuda) también se muestra al abrir un mes nuevo.
  const fechaPago = ultimo?.fecha ?? grupo.pago?.fecha
  const n = grupo.pendientes.length
  const textoConfirmar = antiguo
    ? `Se registra un gasto de Deuda por ${formatCOP(grupo.totalPendiente)} en ${nombreDelMes}`
    : `Se marcan como pagadas ${n === 1 ? '1 compra' : `${n} compras`} por ${formatCOP(grupo.totalPendiente)}. No se crea ningún gasto.`

  const deshacer = () => {
    if (!ultimo) return
    useAlmacen.getState().deshacerPagoTarjeta(ultimo.id)
    if (!useAlmacen.getState().pagosTarjeta.some((p) => p.id === ultimo.id)) {
      useToasts.getState().mostrar('Pago deshecho')
    }
  }

  const pagar = () => {
    setConfirmando(false)
    if (!tarjeta) return
    const r = useAlmacen.getState().pagarTarjeta(tarjeta.id, mes)
    if (r) useToasts.getState().mostrar('Tarjeta pagada')
  }

  return (
    <Tarjeta>
      <div className="mb-3 flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-card-2 text-text">
          <CreditCard size={20} strokeWidth={1.75} />
        </span>
        <h3 className="truncate text-base font-medium text-text">
          {tarjeta?.nombre ?? 'Sin tarjeta'}
        </h3>
      </div>

      {grupo.pendientes.length > 0 ? (
        <div className="flex flex-col gap-2">
          {grupo.pendientes.map((m) => (
            <FilaMovimiento
              key={m.id}
              movimiento={m}
              tarjetas={tarjetas}
              to={conFiltro(conMes(`/gastos/movimientos/${m.id}`), 'tarjetas')}
            />
          ))}
        </div>
      ) : null}

      {grupo.pendientes.length > 0 ? (
        <div className="mt-4 flex items-baseline justify-between">
          <span className={microEtiqueta}>Acumulado pendiente</span>
          <span className="tabular text-base font-medium text-text">
            {formatCOP(grupo.totalPendiente)}
          </span>
        </div>
      ) : null}

      {tarjeta && grupo.totalPendiente > 0 ? (
        <div className="mt-4">
          <BotonPrimario onClick={() => setConfirmando(true)}>Pagar tarjeta</BotonPrimario>
          <Confirmar
            abierta={confirmando}
            titulo={`Pagar ${tarjeta.nombre}`}
            texto={textoConfirmar}
            etiquetaConfirmar="Pagar tarjeta"
            onConfirmar={pagar}
            onCancelar={() => setConfirmando(false)}
          />
          {antiguo ? (
            <p className="mt-2 text-[13px] text-text-2">
              Mes antiguo: pagar crea el gasto en Deuda, como antes
            </p>
          ) : null}
        </div>
      ) : null}

      {grupo.pagados.length > 0 ? (
        <div className="mt-4">
          <button
            type="button"
            aria-expanded={verPagados}
            onClick={() => setVerPagados(!verPagados)}
            className="flex min-h-[44px] w-full items-center justify-between text-left"
          >
            <span className="text-base font-medium text-text">Pagados</span>
            <Chevron size={20} strokeWidth={1.75} className="text-text-3" />
          </button>
          {verPagados ? (
            <div className="flex flex-col gap-2">
              {grupo.pagados.map((m) => (
                <FilaMovimiento
                  key={m.id}
                  movimiento={m}
                  tarjetas={tarjetas}
                  to={conFiltro(conMes(`/gastos/movimientos/${m.id}`), 'tarjetas')}
                />
              ))}
            </div>
          ) : null}
          <div className="mt-2 flex items-baseline justify-between">
            <span className={microEtiqueta}>Total pagado</span>
            <span className="tabular text-base font-medium text-text">
              {formatCOP(grupo.totalPagado)}
            </span>
          </div>
          {fechaPago ? (
            <p className="mt-1 text-sm text-text-2">Pagada el {formatFechaCorta(fechaPago)}</p>
          ) : null}
          {!antiguo && grupo.pagos.length > 0 ? (
            <BotonSecundario className="mt-2" onClick={deshacer}>
              {grupo.pagos.length > 1 ? 'Deshacer el último pago' : 'Deshacer'}
            </BotonSecundario>
          ) : null}
        </div>
      ) : null}
    </Tarjeta>
  )
}

export default function PanelTarjetas({ mes }: { mes: Mes }) {
  const movimientos = useAlmacen((s) => s.movimientos)
  const tarjetas = useAlmacen((s) => s.tarjetas)
  const pagosTarjeta = useAlmacen((s) => s.pagosTarjeta)
  const corteTarjeta = useAlmacen((s) => s.corteTarjeta)
  const antiguo = esMesAntiguo(corteTarjeta, mes)
  const grupos = itemsTarjetaDelMes(movimientos, tarjetas, mes, pagosTarjeta)
  const nombreDelMes = nombreMes(mes, { conAño: false }).toLowerCase()

  if (grupos.length === 0) {
    return (
      <EstadoVacio
        icono={CreditCard}
        titulo={`Sin gastos con tarjeta en ${nombreDelMes}`}
        texto="Las compras con tarjeta aparecen aquí; al pagar la tarjeta quedan marcadas como pagadas."
      />
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {grupos.map((g) => (
        <GrupoTarjetaVista key={g.tarjeta?.id ?? 'sin-tarjeta'} grupo={g} mes={mes} antiguo={antiguo} />
      ))}
    </div>
  )
}
