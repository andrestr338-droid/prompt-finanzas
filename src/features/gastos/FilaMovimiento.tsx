import { memo } from 'react'
import { Fila } from '../../components/ui'
import { ETIQUETA_CATEGORIA } from '../../lib/categorias'
import { formatCOP } from '../../lib/dinero'
import { mesDe, nombreMes } from '../../lib/fechas'
import { ICONO_CATEGORIA, ICONO_INGRESO } from '../../lib/iconos'
import type { Movimiento, Tarjeta } from '../../lib/tipos'

// '2026-11-03' → '3 nov'
function diaYMes(fecha: string): string {
  return `${Number(fecha.slice(8, 10))} ${nombreMes(mesDe(fecha), { corto: true }).toLowerCase()}`
}

interface FilaMovimientoProps {
  movimiento: Movimiento
  tarjetas: Tarjeta[]
  to: string
}

function FilaMovimiento({ movimiento: m, tarjetas, to }: FilaMovimientoProps) {
  const esGasto = m.tipo === 'gasto'
  const categoria = esGasto ? m.categoria : null
  const etiqueta = categoria ? ETIQUETA_CATEGORIA[categoria] : 'Ingreso'
  const descripcion = m.descripcion.trim()
  const partes = [etiqueta]
  if (m.mes !== mesDe(m.fecha)) partes.push(`pagado el ${diaYMes(m.fecha)}`)
  if (m.metodoPago === 'tc') {
    const nombre = tarjetas.find((t) => t.id === m.tarjetaId)?.nombre
    if (nombre) partes.push(nombre)
  }
  return (
    <Fila
      icono={categoria ? ICONO_CATEGORIA[categoria] : ICONO_INGRESO}
      titulo={descripcion || etiqueta}
      subtitulo={partes.join(' · ')}
      valor={esGasto ? formatCOP(-m.monto) : `+ ${formatCOP(m.monto)}`}
      to={to}
    />
  )
}

export default memo(FilaMovimiento)
