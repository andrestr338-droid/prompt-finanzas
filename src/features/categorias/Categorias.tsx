import { Outlet, useNavigate } from 'react-router'
import { BotonPrimario, BotonRedondo, Fila, Pantalla } from '../../components/ui'
import { CATEGORIA_AHORRO, CATEGORIA_DEUDA, CATEGORIA_VARIOS, categoriasElegibles } from '../../lib/categorias'
import { formatCOP } from '../../lib/dinero'
import { ChevronLeft, Plus } from '../../lib/iconos'
import type { Categoria } from '../../lib/tipos'
import { useMes } from '../../routes/useMes'
import { useAlmacen } from '../../store/almacen'
import IconoCategoria from './IconoCategoria'

const SUBTITULO_SISTEMA: Record<string, string> = {
  [CATEGORIA_VARIOS]: 'Recibe lo que no tiene categoría',
  [CATEGORIA_AHORRO]: 'Aportes a metas',
  [CATEGORIA_DEUDA]: 'Cuotas y pago de tarjetas',
}

function subtitulo(c: Categoria): string {
  if (c.presupuesto !== null) return `${formatCOP(c.presupuesto)} al mes`
  return SUBTITULO_SISTEMA[c.id] ?? 'Sin tope'
}

function FilaCategoria({ categoria, to }: { categoria: Categoria; to: string }) {
  const sistema = categoria.sistema !== null
  return (
    <Fila
      inicio={<IconoCategoria categoria={categoria} />}
      titulo={categoria.nombre}
      subtitulo={subtitulo(categoria)}
      to={to}
      chevron={!sistema}
      valor={
        sistema ? <span className="rounded-pill bg-pill px-2 py-1 text-xs font-normal text-text-2">de la app</span> : undefined
      }
    />
  )
}

function Seccion({ titulo, categorias, conMes }: { titulo: string; categorias: Categoria[]; conMes: (to: string) => string }) {
  if (categorias.length === 0) return null
  return (
    <section className="mb-6">
      <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-text-3">{titulo}</h2>
      <div className="flex flex-col gap-2">
        {categorias.map((c) => (
          <FilaCategoria key={c.id} categoria={c} to={conMes(`/categorias/${c.id}`)} />
        ))}
      </div>
    </section>
  )
}

export default function Categorias() {
  const navigate = useNavigate()
  const { conMes } = useMes()
  const categorias = useAlmacen((s) => s.categorias)
  const ordenadas = categoriasElegibles(categorias)
  const con = ordenadas.filter((c) => c.presupuesto !== null)
  const sin = ordenadas.filter((c) => c.presupuesto === null)

  const atras = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) void navigate(-1)
    else void navigate(conMes('/mas'), { replace: true })
  }

  return (
    <>
      <Pantalla
        cabecera={
          <div className="flex items-center gap-3">
            <BotonRedondo icono={ChevronLeft} etiqueta="Atrás" onClick={atras} />
            <h1 className="truncate text-[22px] font-semibold text-text">Categorías</h1>
          </div>
        }
      >
        <Seccion titulo="Con presupuesto" categorias={con} conMes={conMes} />
        <Seccion titulo="Sin presupuesto" categorias={sin} conMes={conMes} />
        <BotonPrimario className="gap-2 rounded-pill" onClick={() => void navigate(conMes('/categorias/nueva'))}>
          <Plus size={20} strokeWidth={1.75} />
          Nueva categoría
        </BotonPrimario>
      </Pantalla>
      <Outlet />
    </>
  )
}
