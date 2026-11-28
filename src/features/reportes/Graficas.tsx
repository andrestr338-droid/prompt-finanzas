import { useMemo } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Tarjeta } from '../../components/ui'
import { ETIQUETA_CATEGORIA } from '../../lib/categorias'
import { formatCOP, formatCOPCorto } from '../../lib/dinero'
import { nombreMes, ultimosMeses, type Mes } from '../../lib/fechas'
import { gastadoPorCategoria, totalesMes } from '../../lib/selectores'
import type { Almacen, CategoriaGasto } from '../../lib/tipos'
import { useColoresGrafica } from './useColoresGrafica'

interface GraficasProps {
  mes: Mes
  almacen: Almacen
}

interface PayloadTooltip {
  name?: string | number
  value?: number | string
}

interface TooltipProps {
  active?: boolean
  label?: string | number
  payload?: readonly PayloadTooltip[]
}

function TooltipGrafica({ active, label, payload }: TooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div className="rounded-md2 border border-line bg-card-2 px-3 py-2 text-xs text-text">
      {label !== undefined && label !== '' ? <p className="mb-1 text-text-2">{label}</p> : null}
      {payload.map((p, i) => (
        <p key={i} className="tabular">
          {p.name !== undefined && p.name !== 'valor' ? `${p.name}: ` : ''}
          {formatCOP(Number(p.value ?? 0))}
        </p>
      ))}
    </div>
  )
}

const titulo = 'mb-3 text-base font-semibold text-text'

export default function Graficas({ mes, almacen }: GraficasProps) {
  const colores = useColoresGrafica()
  const tick = { fill: colores.texto2, fontSize: 10 }

  const serie = useMemo(
    () =>
      ultimosMeses(mes, 6).map((m) => {
        const t = totalesMes(almacen.movimientos, m)
        return {
          mes: nombreMes(m, { corto: true }),
          ingresos: t.ingresos,
          gastos: t.gastos,
          saldo: t.saldo,
        }
      }),
    [almacen.movimientos, mes],
  )

  const categorias = useMemo(() => {
    const g = gastadoPorCategoria(almacen.movimientos, mes)
    return (Object.keys(g) as CategoriaGasto[])
      .filter((c) => g[c] > 0)
      .map((c) => ({ nombre: ETIQUETA_CATEGORIA[c], valor: g[c] }))
      .sort((a, b) => b.valor - a.valor)
  }, [almacen.movimientos, mes])

  const tonos = [colores.neon, colores.texto2, colores.texto3, colores.linea]

  return (
    <div className="flex flex-col gap-3">
      <Tarjeta>
        <p className={titulo}>Ingresos vs gastos (6 meses)</p>
        <ResponsiveContainer width="100%" height={120}>
          <BarChart data={serie} barSize={10} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={colores.linea} />
            <XAxis dataKey="mes" tick={tick} axisLine={false} tickLine={false} />
            <YAxis
              tick={tick}
              axisLine={false}
              tickLine={false}
              width={60}
              tickFormatter={formatCOPCorto}
            />
            <Tooltip content={<TooltipGrafica />} cursor={{ fill: colores.card2 }} />
            <Bar dataKey="ingresos" name="Ingresos" fill={colores.texto2} radius={[4, 4, 0, 0]} />
            <Bar dataKey="gastos" name="Gastos" fill={colores.neon} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Tarjeta>

      <Tarjeta>
        <p className={titulo}>Saldo (6 meses)</p>
        <ResponsiveContainer width="100%" height={100}>
          <LineChart data={serie} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={colores.linea} />
            <XAxis dataKey="mes" tick={tick} axisLine={false} tickLine={false} />
            <YAxis
              tick={tick}
              axisLine={false}
              tickLine={false}
              width={60}
              tickFormatter={formatCOPCorto}
            />
            <Tooltip content={<TooltipGrafica />} cursor={{ stroke: colores.linea }} />
            <Line
              type="monotone"
              dataKey="saldo"
              name="Saldo"
              stroke={colores.neon}
              strokeWidth={2}
              dot={{ r: 3, fill: colores.neon, stroke: colores.neon }}
            />
          </LineChart>
        </ResponsiveContainer>
      </Tarjeta>

      <Tarjeta>
        <p className={titulo}>Gasto por categoría ({nombreMes(mes)})</p>
        {categorias.length === 0 ? (
          <p className="text-sm text-text-3">Sin gastos este mes</p>
        ) : (
          <ResponsiveContainer width="100%" height={140}>
            <BarChart
              data={categorias}
              layout="vertical"
              barSize={12}
              margin={{ top: 0, right: 8, bottom: 0, left: 0 }}
            >
              <XAxis type="number" hide />
              <YAxis
                type="category"
                dataKey="nombre"
                tick={tick}
                axisLine={false}
                tickLine={false}
                width={56}
              />
              <Tooltip content={<TooltipGrafica />} cursor={{ fill: colores.card2 }} />
              <Bar dataKey="valor" name="valor" radius={[0, 4, 4, 0]}>
                {categorias.map((c, i) => (
                  <Cell key={c.nombre} fill={tonos[i] ?? colores.texto3} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </Tarjeta>
    </div>
  )
}
