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
import { formatCOP, formatCOPCorto } from '../../lib/dinero'
import { nombreMes, ultimosMeses, type Mes } from '../../lib/fechas'
import { gastadoPorCategoria, totalesMes } from '../../lib/selectores'
import type { Almacen } from '../../lib/tipos'
import { useTemaEfectivo } from '../../lib/useTema'
import { useColoresGrafica } from './useColoresGrafica'

interface GraficasProps {
  mes: Mes
  almacen: Almacen
  // Modo Simple: solo "Gasto por categoría".
  soloCategorias?: boolean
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

export default function Graficas({ mes, almacen, soloCategorias = false }: GraficasProps) {
  const colores = useColoresGrafica()
  const tick = { fill: colores.texto2, fontSize: 10 }

  const serie = useMemo(
    () =>
      ultimosMeses(mes, 6).map((m) => {
        const t = totalesMes(almacen.movimientos, m, almacen.corteTarjeta)
        return {
          mes: nombreMes(m, { corto: true }),
          ingresos: t.ingresos,
          gastos: t.gastos,
          saldo: t.saldo,
        }
      }),
    [almacen.movimientos, almacen.corteTarjeta, mes],
  )

  const categorias = useMemo(() => {
    const g = gastadoPorCategoria(almacen.movimientos, mes, almacen.categorias)
    return almacen.categorias
      .filter((c) => (g[c.id] ?? 0) > 0)
      .map((c) => ({ id: c.id, nombre: c.nombre, color: c.color, valor: g[c.id] ?? 0 }))
      .sort((a, b) => b.valor - a.valor)
  }, [almacen.movimientos, almacen.categorias, mes])

  // Claro: la tinta de cada categoría a 55 % (el fondo -bg, sobre todo el gris de Varios, casi no
  // se veía en la tarjeta blanca). Oscuro: escala de 4 tonos por
  // rango; el cuarto y siguientes son --text-3 a media opacidad (--line casi no se veía).
  const claro = useTemaEfectivo() === 'claro'
  const tonos = [colores.neon, colores.texto2, colores.texto3]
  const relleno = (color: string, i: number): { fill: string; fillOpacity: number } =>
    claro
      ? { fill: `var(--cat-${color}-ink)`, fillOpacity: 0.55 }
      : { fill: tonos[i] ?? colores.texto3, fillOpacity: i < tonos.length ? 1 : 0.5 }

  return (
    <div className="flex flex-col gap-3">
      {soloCategorias ? null : (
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
              <Tooltip content={<TooltipGrafica />} cursor={{ fill: 'var(--line)' }} />
              <Bar dataKey="ingresos" name="Ingresos" fill={colores.texto2} radius={[4, 4, 0, 0]} />
              <Bar dataKey="gastos" name="Gastos" fill={colores.neon} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Tarjeta>
      )}

      {soloCategorias ? null : (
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
      )}

      <Tarjeta>
        <p className={titulo}>Gasto por categoría ({nombreMes(mes)})</p>
        {categorias.length === 0 ? (
          <p className="text-sm text-text-3">Sin gastos este mes</p>
        ) : (
          <ResponsiveContainer width="100%" height={Math.max(140, categorias.length * 24)}>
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
              <Tooltip content={<TooltipGrafica />} cursor={{ fill: 'var(--line)' }} />
              <Bar dataKey="valor" name="valor" radius={[0, 4, 4, 0]}>
                {categorias.map((c, i) => (
                  <Cell key={c.id} {...relleno(c.color, i)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </Tarjeta>
    </div>
  )
}
