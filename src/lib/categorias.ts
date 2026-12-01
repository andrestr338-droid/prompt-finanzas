// Categorías libres (spec v2.1): funciones puras sobre Categoria[].
import type { Categoria, ColorCategoria, PorcentajeAviso } from './tipos'
// Ciclo tipos.ts <-> categorias.ts: seguro porque ambos lados solo usan lo importado dentro de
// funciones (nunca al evaluar el módulo), cuando los dos módulos ya terminaron de cargarse.
import { PORCENTAJES_AVISO } from './tipos'
import { ICONOS_CATEGORIA } from './iconos'

export const CATEGORIA_VARIOS = 'varios'
export const CATEGORIA_AHORRO = 'ahorro'
export const CATEGORIA_DEUDA = 'deuda'

export const COLORES_CATEGORIA: readonly ColorCategoria[] = [
  'gris',
  'amarillo',
  'durazno',
  'rosa',
  'menta',
  'azul',
  'cian',
]

export interface DatosCategoria {
  nombre: string
  icono: string
  color: ColorCategoria
  presupuesto: number | null
  avisos: PorcentajeAviso[]
}

// Categoría v1 (comida, vivienda, ...) -> id de categoría inicial (la migración v1 la usa).
export function mapearCategoriaV1(cat: unknown): 'varios' | 'casa' | 'ahorro' | 'deuda' {
  if (cat === 'vivienda' || cat === 'servicios') return 'casa'
  if (cat === 'ahorro') return 'ahorro'
  if (cat === 'deuda') return 'deuda'
  return 'varios'
}

// Las cuatro categorías de un almacén nuevo, en orden.
export function categoriasIniciales(avisosEntrada: PorcentajeAviso[] = [80, 100]): Categoria[] {
  const avisos = normalizarAvisos(avisosEntrada)
  const base = (
    id: string,
    nombre: string,
    icono: string,
    color: ColorCategoria,
    sistema: Categoria['sistema'],
    orden: number,
  ): Categoria => ({ id, nombre, icono, color, presupuesto: null, avisos: [...avisos], sistema, orden })
  return [
    base(CATEGORIA_VARIOS, 'Varios', 'receipt', 'gris', 'varios', 0),
    base('casa', 'Casa', 'home', 'amarillo', null, 1),
    base(CATEGORIA_AHORRO, 'Ahorro', 'piggy-bank', 'cian', 'ahorro', 2),
    base(CATEGORIA_DEUDA, 'Deuda', 'credit-card', 'azul', 'deuda', 3),
  ]
}

export function categoriaPorId(cs: Categoria[], id: string): Categoria | undefined {
  return cs.find((c) => c.id === id)
}

// 'Varios' si el id no existe; '' para null (ingresos).
export function nombreCategoria(cs: Categoria[], id: string | null): string {
  if (id === null) return ''
  return categoriaPorId(cs, id)?.nombre ?? 'Varios'
}

export function categoriasElegibles(cs: Categoria[]): Categoria[] {
  return [...cs].sort((a, b) => a.orden - b.orden)
}

export function categoriasConPresupuesto(cs: Categoria[]): Categoria[] {
  return categoriasElegibles(cs).filter((c) => c.presupuesto !== null)
}

export function esColorCategoria(x: unknown): x is ColorCategoria {
  return typeof x === 'string' && (COLORES_CATEGORIA as readonly string[]).includes(x)
}

export function esPorcentajeAviso(x: unknown): x is PorcentajeAviso {
  return typeof x === 'number' && (PORCENTAJES_AVISO as readonly number[]).includes(x)
}

// Filtra lo inválido, ordena ascendente y quita repetidos.
export function normalizarAvisos(xs: unknown): PorcentajeAviso[] {
  if (!Array.isArray(xs)) return []
  const validos = xs.filter(esPorcentajeAviso)
  return [...new Set(validos)].sort((a, b) => a - b)
}

// Mensajes de validarCategoria; la hoja los compara para saber qué campo marcar.
export const MENSAJES_CATEGORIA = {
  nombre: 'El nombre debe tener entre 1 y 24 caracteres',
  repetido: 'Ya hay una categoría con ese nombre',
  icono: 'Elige un icono válido',
  color: 'Elige un color válido',
  presupuesto: 'El presupuesto debe ser un monto entero mayor que cero',
} as const

const clave = (nombre: string): string => nombre.trim().toLocaleLowerCase('es')

// Mensaje de error en español, o null si los datos son válidos. Los avisos se normalizan, no se rechazan.
export function validarCategoria(datos: DatosCategoria, cs: Categoria[], idActual?: string): string | null {
  const nombre = datos.nombre.trim()
  if (nombre.length < 1 || nombre.length > 24) return MENSAJES_CATEGORIA.nombre
  if (cs.some((c) => c.id !== idActual && clave(c.nombre) === clave(nombre))) {
    return MENSAJES_CATEGORIA.repetido
  }
  if (!Object.prototype.hasOwnProperty.call(ICONOS_CATEGORIA, datos.icono)) return MENSAJES_CATEGORIA.icono
  if (!esColorCategoria(datos.color)) return MENSAJES_CATEGORIA.color
  const p = datos.presupuesto
  if (p !== null && !(Number.isInteger(p) && p > 0)) {
    return MENSAJES_CATEGORIA.presupuesto
  }
  return null
}
