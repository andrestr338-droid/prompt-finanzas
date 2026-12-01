import { Chip } from '../../components/ui'
import { categoriasElegibles } from '../../lib/categorias'
import { ICONO_INGRESO, iconoCategoria } from '../../lib/iconos'
import type { Categoria } from '../../lib/tipos'
import type { Filtro, FiltroGastos } from './filtro'

interface FiltrosCategoriaProps {
  categorias: Categoria[]
  gastado: Record<string, number>
  filtro: Filtro
  cat: string | null
  onElegir: (f: FiltroGastos) => void
}

// Fila con scroll: Todos, Ingresos y una chip por categoría con gasto en el mes. La chip de la
// categoría activa va siempre (aunque no tenga gasto), para que el filtro se vea y se pueda quitar.
export default function FiltrosCategoria({
  categorias,
  gastado,
  filtro,
  cat,
  onElegir,
}: FiltrosCategoriaProps) {
  return (
    <div className="sin-barra -mx-5 my-4 flex gap-2 overflow-x-auto px-5">
      <Chip
        variante="lleno"
        seleccionado={filtro === 'todo' && cat === null}
        onClick={() => onElegir({ filtro: 'todo', cat: null })}
      >
        Todos
      </Chip>
      <Chip
        variante="lleno"
        icono={ICONO_INGRESO}
        seleccionado={filtro === 'ingresos'}
        onClick={() => onElegir({ filtro: 'ingresos', cat: null })}
      >
        Ingresos
      </Chip>
      {categoriasElegibles(categorias)
        .filter((c) => c.id === cat || (gastado[c.id] ?? 0) > 0)
        .map((c) => (
          <Chip
            key={c.id}
            variante="lleno"
            icono={iconoCategoria(c.icono)}
            seleccionado={cat === c.id}
            onClick={() => onElegir({ filtro: 'gastos', cat: c.id })}
          >
            {c.nombre}
          </Chip>
        ))}
    </div>
  )
}
