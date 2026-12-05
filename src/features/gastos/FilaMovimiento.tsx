import { memo } from 'react'
import { Fila } from '../../components/ui'
import { categoriaPorId, nombreCategoria } from '../../lib/categorias'
import { formatCOP } from '../../lib/dinero'
import { mesDe, nombreMes } from '../../lib/fechas'
import { ICONO_INGRESO, iconoCategoria } from '../../lib/iconos'
import type { Movimiento, Tarjeta } from '../../lib/tipos'
import { useAlmacen } from '../../store/almacen'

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
  const categorias = useAlmacen((s) => s.categorias)
  const etiqueta = esGasto ? nombreCategoria(categorias, m.categoriaId) : 'Ingreso'
  const icono = esGasto
    ? iconoCategoria(
        (m.categoriaId === null ? undefined : categoriaPorId(categorias, m.categoriaId))?.icono ??
          'receipt',
      )
    : ICONO_INGRESO
  const descripcion = m.descripcion.trim()
  const partes = [etiqueta]
  if (m.mes !== mesDe(m.fecha)) partes.push(`pagado el ${diaYMes(m.fecha)}`)
  if (m.metodoPago === 'tc') {
    const nombre = tarjetas.find((t) => t.id === m.tarjetaId)?.nombre
    const estado = m.pagadoCon === null ? 'sin pagar' : 'pagada'
    partes.push(nombre ? `${nombre} · ${estado}` : estado)
  }
  if (m.liquidaTarjeta !== null) partes.push('Antiguo')
  return (
    <Fila
      icono={icono}
      titulo={descripcion || etiqueta}
      subtitulo={partes.join(' · ')}
      valor={esGasto ? formatCOP(-m.monto) : `+ ${formatCOP(m.monto)}`}
      to={to}
      plana
    />
  )
}

export default memo(FilaMovimiento)
