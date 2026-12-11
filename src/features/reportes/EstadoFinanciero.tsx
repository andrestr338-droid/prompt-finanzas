import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Copy } from '../../lib/iconos'
import { BotonSecundario, Tarjeta } from '../../components/ui'
import { categoriasElegibles, nombreCategoria } from '../../lib/categorias'
import { formatCOP } from '../../lib/dinero'
import { generarTextoReporte, type Reporte } from '../../lib/reporte'
import { useToasts } from '../../store/toasts'

const micro = 'mb-1 mt-4 text-xs font-medium uppercase tracking-wide text-text-3'

function Titulo({ children }: { children: ReactNode }) {
  return <p className={micro}>{children}</p>
}

function Sep() {
  return <div className="my-1 border-t border-line" />
}

interface LineaProps {
  label: string
  monto: number
  prefijo?: string
  nota?: string
  fuerte?: boolean
}

function Linea({ label, monto, prefijo = '', nota, fuerte = false }: LineaProps) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <span className={`text-sm ${fuerte ? 'font-medium text-text' : 'text-text-2'}`}>
        {label}
        {nota ? <span className="ml-1 text-xs text-text-3">{nota}</span> : null}
      </span>
      <span className="tabular text-sm text-text">
        {prefijo}
        {formatCOP(monto)}
      </span>
    </div>
  )
}

export default function EstadoFinanciero({ reporte }: { reporte: Reporte }) {
  const [copiado, setCopiado] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current)
    },
    [],
  )

  async function copiar() {
    try {
      await navigator.clipboard.writeText(generarTextoReporte(reporte))
      setCopiado(true)
      useToasts.getState().mostrar('Reporte copiado')
      if (timer.current !== null) clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopiado(false), 2000)
    } catch {
      useToasts.getState().mostrar('No se pudo copiar', 'alerta')
    }
  }

  // Por orden de categoría; un id huérfano (sin categoría) va al final como 'Varios'.
  const conGasto = Object.entries(reporte.gastosPorCategoria).filter(([, v]) => v > 0)
  const orden = new Map(categoriasElegibles(reporte.categorias).map((c, i) => [c.id, i]))
  const lineas = conGasto
    .sort(([a], [b]) => (orden.get(a) ?? Infinity) - (orden.get(b) ?? Infinity))
    .map(([id, monto]) => ({ id, nombre: nombreCategoria(reporte.categorias, id), monto }))
  const hayNeto = reporte.saldoNeto >= 0

  return (
    <Tarjeta>
      <div className="flex items-center justify-between gap-3">
        <p className="text-base font-semibold text-text">Estado financiero</p>
        <BotonSecundario
          onClick={() => void copiar()}
          className="!h-11 !w-auto gap-1.5 !px-3 !text-sm"
        >
          <Copy size={16} strokeWidth={1.75} />
          {copiado ? 'Copiado' : 'Copiar'}
        </BotonSecundario>
      </div>

      <Titulo>Ingresos</Titulo>
      <Sep />
      <Linea label="TOTAL INGRESOS" monto={reporte.ingresos} fuerte />

      <Titulo>Gastos</Titulo>
      {lineas.map((l) => (
        <Linea key={l.id} label={l.nombre} monto={l.monto} />
      ))}
      <Sep />
      {reporte.antiguo && reporte.comprasTarjeta > 0 ? (
        <>
          <Linea
            label="Compras con tarjeta (no salen de caja)"
            monto={reporte.comprasTarjeta}
            prefijo="− "
          />
          <Sep />
        </>
      ) : null}
      <Linea
        label={reporte.antiguo ? 'TOTAL GASTOS (caja)' : 'TOTAL GASTOS'}
        monto={reporte.gastos}
        fuerte
      />

      {reporte.tarjetaPendiente > 0 ? (
        <>
          <Titulo>Tarjetas pendientes</Titulo>
          <Linea
            label="Por pagar"
            monto={reporte.tarjetaPendiente}
            nota={
              reporte.tarjetasSinPagar.length > 0
                ? `(${reporte.tarjetasSinPagar.join(', ')})`
                : undefined
            }
          />
        </>
      ) : null}

      {reporte.deudas.length > 0 ? (
        <>
          <Titulo>Servicio de deuda</Titulo>
          {reporte.deudas.map((d) => (
            <Linea
              key={d.id}
              label={d.nombre}
              monto={d.cuotaMes}
              nota={reporte.cuotasPagadasMes < reporte.cuotasDeudaMes ? '(programada)' : undefined}
            />
          ))}
          <Sep />
          <Linea label="TOTAL PAGADO EN DEUDA" monto={reporte.servicioDeuda} fuerte />
          <Linea label="PENDIENTE DEL MES" monto={reporte.deudaPendienteMes} fuerte />
        </>
      ) : null}

      <Titulo>Resultado del mes</Titulo>
      <Linea label="Ingresos" monto={reporte.ingresos} />
      <Linea
        label={reporte.antiguo ? 'Gastos (caja)' : 'Gastos'}
        monto={reporte.gastos}
        prefijo="− "
      />
      <Linea label="Deuda pendiente de pagar" monto={reporte.deudaPendienteMes} prefijo="− " />
      <Sep />
      <div className="flex items-baseline justify-between gap-3 py-1.5">
        <span className="text-sm font-medium text-text">SALDO NETO</span>
        <span
          className={`tabular text-[22px] font-semibold ${hayNeto ? 'text-neon' : 'text-alert'}`}
        >
          {hayNeto ? '' : '−'}
          {formatCOP(Math.abs(reporte.saldoNeto))}
        </span>
      </div>

      {reporte.deudas.length > 0 ? (
        <>
          <Titulo>Estado de deudas</Titulo>
          <Linea label="Total adeudado" monto={reporte.totalDeudas} />
          <Linea label="Pago mensual" monto={reporte.cuotasDeudaMes} />
        </>
      ) : null}

      {reporte.metas.length > 0 ? (
        <>
          <Titulo>Metas</Titulo>
          {reporte.metas.map((m) => (
            <div key={m.id} className="flex items-baseline justify-between gap-3 py-1.5">
              <span className="text-sm text-text-2">{m.nombre}</span>
              <span className="tabular text-sm text-text">{m.pct} %</span>
            </div>
          ))}
        </>
      ) : null}
    </Tarjeta>
  )
}
