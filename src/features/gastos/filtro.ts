export type Filtro = 'todo' | 'gastos' | 'ingresos' | 'tarjetas'

// ?filtro=gastos|ingresos|tarjetas; ausente o inválido = todo.
export function parsearFiltro(param: string | null): Filtro {
  return param === 'gastos' || param === 'ingresos' || param === 'tarjetas' ? param : 'todo'
}

// Agrega ?filtro=... a una ruta (respetando su consulta); 'todo' no se escribe.
export function conFiltro(to: string, filtro: Filtro): string {
  if (filtro === 'todo') return to
  const corte = to.indexOf('?')
  const ruta = corte === -1 ? to : to.slice(0, corte)
  const consulta = new URLSearchParams(corte === -1 ? '' : to.slice(corte + 1))
  consulta.set('filtro', filtro)
  return `${ruta}?${consulta.toString()}`
}

// Ruta de la hoja de presupuesto bajo `base` ('/' → '/presupuestos/x', sin doble barra).
export function rutaPresupuesto(base: string, categoria: string): string {
  return `${base.replace(/\/$/, '')}/presupuestos/${categoria}`
}
