export type Filtro = 'todo' | 'gastos' | 'ingresos' | 'tarjetas'

// ?filtro=gastos|ingresos|tarjetas; ausente o inválido = todo.
export function parsearFiltro(param: string | null): Filtro {
  return param === 'gastos' || param === 'ingresos' || param === 'tarjetas' ? param : 'todo'
}
