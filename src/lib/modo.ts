import type { Categoria } from './tipos'
import { datosGrafica, type ColumnaGrafica } from './selectores'

export type Modo = 'simple' | 'avanzada'

export const MODOS: { id: Modo; nombre: string; descripcion: string }[] = [
  { id: 'simple', nombre: 'Simple', descripcion: 'Solo te muestra lo que necesitas' },
  {
    id: 'avanzada',
    nombre: 'Avanzada',
    descripcion: 'Presupuestos, avisos, tarjetas y reportes completos',
  },
]

export function descripcionModo(modo: Modo): string {
  return MODOS.find((m) => m.id === modo)?.descripcion ?? ''
}

export function muestraPresupuestos(modo: Modo): boolean {
  return modo === 'avanzada'
}

export function muestraAvisos(modo: Modo): boolean {
  return modo === 'avanzada'
}

export function muestraNotificaciones(modo: Modo): boolean {
  return modo === 'avanzada'
}

const MAX_COLUMNAS = 8
const redondear2 = (n: number): number => Math.round(n * 100) / 100

// Columnas de la gráfica en modo Simple: lo gastado por categoría, con altura proporcional
// a la mayor, sin porcentaje ni aviso. Primero las que más gastaron.
export function columnasSinPresupuesto(
  categorias: Categoria[],
  gastado: Record<string, number>,
): ColumnaGrafica[] {
  const g = (c: Categoria): number => gastado[c.id] ?? 0
  const ordenadas = [...categorias]
    .sort((a, b) => g(b) - g(a) || a.orden - b.orden)
    .slice(0, MAX_COLUMNAS)
  const mayor = Math.max(0, ...ordenadas.map(g))
  const maxValor = mayor > 0 ? mayor : 1
  return ordenadas.map((c) => ({
    categoria: c,
    etiqueta: c.nombre,
    icono: c.icono,
    gastado: g(c),
    presupuesto: null,
    pct: 0,
    alturaTarro: redondear2(g(c) / maxValor),
    alturaAgua: 1,
    alerta: false,
    excedido: false,
    tocable: true,
  }))
}

// Columnas de la gráfica según el modo: Simple solo lo gastado (sin presupuesto); Avanzada, tarros.
export function columnasPorModo(
  modo: Modo,
  categorias: Categoria[],
  gastado: Record<string, number>,
  incluirSinPresupuesto: boolean,
): ColumnaGrafica[] {
  if (muestraPresupuestos(modo)) return datosGrafica(categorias, gastado, { incluirSinPresupuesto })
  return columnasSinPresupuesto(
    categorias.filter((c) => (gastado[c.id] ?? 0) > 0),
    gastado,
  )
}

export interface FrenteAlMesAnterior {
  diferencia: number // gastos del mes menos gastos del mes anterior
  texto: string
}

// Comparación de Reportes en Simple: gastaste más, menos o igual que el mes anterior.
export function frenteAlMesAnterior(
  gastosMes: number,
  gastosAnterior: number,
  formato: (n: number) => string,
): FrenteAlMesAnterior {
  const diferencia = gastosMes - gastosAnterior
  if (gastosAnterior === 0 && gastosMes === 0)
    return { diferencia, texto: 'Sin gastos en este mes ni en el anterior' }
  if (diferencia === 0) return { diferencia, texto: 'Gastaste lo mismo que el mes anterior' }
  const monto = formato(Math.abs(diferencia))
  return {
    diferencia,
    texto:
      diferencia > 0
        ? `Gastaste ${monto} más que el mes anterior`
        : `Gastaste ${monto} menos que el mes anterior`,
  }
}

// "Más opciones" del formulario (Simple) arranca abierto si el movimiento editado ya usa algo de ahí.
export function masOpcionesAbiertas(m: {
  metodoPago: string
  mesManual: boolean
  tipoIngreso: 'fijo' | 'variable' | null
}): boolean {
  return m.metodoPago === 'tc' || m.mesManual || m.tipoIngreso === 'fijo'
}
