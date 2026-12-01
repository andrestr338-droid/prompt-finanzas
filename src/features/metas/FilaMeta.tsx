import { memo } from 'react'
import { Link, useNavigate } from 'react-router'
import { BarraProgreso, BotonSecundario } from '../../components/ui'
import { formatCOP } from '../../lib/dinero'
import { ICONOS_META, Target } from '../../lib/iconos'
import { mesesParaMeta } from '../../lib/planMetas'
import type { Meta } from '../../lib/tipos'
import { useMes } from '../../routes/useMes'

interface FilaMetaProps {
  meta: Meta
  montoActual: number
}

function subtitulo(meses: number | null): string {
  if (meses === null) return 'Sin aporte planeado'
  if (meses === 0) return 'Completada'
  return `${meses} ${meses === 1 ? 'mes' : 'meses'} al ritmo actual`
}

function FilaMeta({ meta, montoActual }: FilaMetaProps) {
  const { conMes } = useMes()
  const navigate = useNavigate()
  const Icono = ICONOS_META[meta.icono] ?? Target
  const pct =
    meta.montoObjetivo > 0 ? Math.min(100, Math.round((montoActual / meta.montoObjetivo) * 100)) : 0
  const meses = mesesParaMeta({ ...meta, montoActual })

  // El botón "Aportar" es hermano del enlace (no anidado): dos acciones distintas en la misma tarjeta.
  return (
    <div className="flex items-center gap-3 rounded-lg2 bg-card p-4">
      <Link
        to={conMes(`/metas/${meta.id}`)}
        className="block min-w-0 flex-1 transition duration-150 active:scale-[0.97]"
      >
        <span className="flex min-h-[44px] items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-card-2 text-text">
            <Icono size={20} strokeWidth={1.75} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-medium text-text">{meta.nombre}</span>
            <span className="block truncate text-sm text-text-2">{subtitulo(meses)}</span>
          </span>
        </span>
        <span className="mb-2 mt-3 block">
          <BarraProgreso pct={pct} />
        </span>
        <span className="tabular block text-sm text-text-2">
          {formatCOP(montoActual)} de {formatCOP(meta.montoObjetivo)} · {pct} %
        </span>
      </Link>
      <BotonSecundario
        aria-label={`Aportar a ${meta.nombre}`}
        className="!h-11 !w-auto shrink-0 !px-4"
        onClick={() => void navigate(conMes(`/metas/${meta.id}/aportar`))}
      >
        Aportar
      </BotonSecundario>
    </div>
  )
}

export default memo(FilaMeta)
