import { useMemo, useState } from 'react'
import { Link, Outlet, useNavigate } from 'react-router'
import { Chip, EstadoVacio, Pantalla, Tarjeta } from '../../components/ui'
import { formatCOP } from '../../lib/dinero'
import { Plus, Target } from '../../lib/iconos'
import type { MetaConActual } from '../../lib/planMetas'
import { montoActualMeta } from '../../lib/selectores'
import { useMes } from '../../routes/useMes'
import { useAlmacen } from '../../store/almacen'
import FilaMeta from './FilaMeta'
import PlanMetas from './PlanMetas'

const micro = 'text-xs font-medium uppercase tracking-wide text-text-3'

export default function Metas() {
  const { conMes } = useMes()
  const navigate = useNavigate()
  const metas = useAlmacen((s) => s.metas)
  const movimientos = useAlmacen((s) => s.movimientos)
  const [vista, setVista] = useState<'metas' | 'plan'>('metas')

  const conActual: MetaConActual[] = useMemo(
    () =>
      [...metas]
        .sort((a, b) => a.prioridad - b.prioridad)
        .map((m) => ({ ...m, montoActual: montoActualMeta(m, movimientos) })),
    [metas, movimientos],
  )
  const ahorrado = conActual.reduce((s, m) => s + m.montoActual, 0)
  const objetivo = metas.reduce((s, m) => s + m.montoObjetivo, 0)
  const hrefNueva = conMes('/metas/nueva')

  return (
    <>
      <Pantalla
        titulo="Metas"
        accion={
          <Link
            to={hrefNueva}
            aria-label="Agregar meta"
            className="vidrio flex h-11 w-11 items-center justify-center rounded-pill text-text transition duration-150 active:scale-[0.97]"
          >
            <Plus size={20} strokeWidth={1.75} />
          </Link>
        }
      >
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-3">
            <Tarjeta>
              <p className={micro}>Ahorrado</p>
              <p className="tabular mt-1 text-xl font-semibold text-neon">{formatCOP(ahorrado)}</p>
            </Tarjeta>
            <Tarjeta>
              <p className={micro}>Objetivo</p>
              <p className="tabular mt-1 text-xl font-semibold text-text">{formatCOP(objetivo)}</p>
            </Tarjeta>
          </div>
          <div className="flex gap-2" role="group" aria-label="Vista">
            <Chip seleccionado={vista === 'metas'} onClick={() => setVista('metas')}>
              Mis metas
            </Chip>
            <Chip seleccionado={vista === 'plan'} onClick={() => setVista('plan')}>
              Plan
            </Chip>
          </div>
          {vista === 'plan' ? (
            <PlanMetas metas={conActual} />
          ) : conActual.length === 0 ? (
            <EstadoVacio
              icono={Target}
              titulo="Sin metas aún"
              texto="Crea tu primera meta y empieza a ahorrar con un plan claro."
              accion={{ etiqueta: 'Crear meta', onClick: () => void navigate(hrefNueva) }}
            />
          ) : (
            <div className="flex flex-col gap-2">
              {conActual.map((m) => (
                <FilaMeta key={m.id} meta={m} montoActual={m.montoActual} />
              ))}
            </div>
          )}
        </div>
      </Pantalla>
      <Outlet />
    </>
  )
}
