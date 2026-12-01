import { esItemTarjeta } from '../../lib/selectores'
import type { Movimiento } from '../../lib/tipos'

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

export interface FiltroGastos {
  filtro: Filtro
  cat: string | null
}

// ?cat=<id> implica gastos; con filtro=tarjetas|ingresos gana el filtro y cat se descarta.
export function parsearFiltros(params: URLSearchParams): FiltroGastos {
  const filtro = parsearFiltro(params.get('filtro'))
  const cat = params.get('cat')
  if (!cat || filtro === 'tarjetas' || filtro === 'ingresos') return { filtro, cat: null }
  return { filtro: 'gastos', cat }
}

// Escribe `cat` si existe; si no, `filtro` (≠ todo). Conserva el resto de la consulta.
export function conFiltros(to: string, f: FiltroGastos): string {
  const corte = to.indexOf('?')
  const ruta = corte === -1 ? to : to.slice(0, corte)
  const consulta = new URLSearchParams(corte === -1 ? '' : to.slice(corte + 1))
  consulta.delete('filtro')
  consulta.delete('cat')
  if (f.cat !== null) consulta.set('cat', f.cat)
  else if (f.filtro !== 'todo') consulta.set('filtro', f.filtro)
  const texto = consulta.toString()
  return texto === '' ? ruta : `${ruta}?${texto}`
}

// Predicado de la lista de Gastos. Sin `cat`, los ítems de tarjeta no van (viven en el panel de
// Tarjetas). Con `cat`, sí: el tarro y la chip los cuentan, así que la lista también los muestra.
export function filtrarMovimientos(movs: Movimiento[], f: FiltroGastos): Movimiento[] {
  return movs.filter((m) => {
    if (f.cat !== null) return m.tipo === 'gasto' && m.categoriaId === f.cat
    if (esItemTarjeta(m)) return false
    if (f.filtro === 'gastos') return m.tipo === 'gasto'
    if (f.filtro === 'ingresos') return m.tipo === 'ingreso'
    return true
  })
}
