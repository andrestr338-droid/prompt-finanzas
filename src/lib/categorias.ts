// Categorías v2: Varios / Casa / Ahorro / Deuda.
import type { CategoriaElegible, CategoriaGasto, CategoriaPresupuesto } from './tipos'

export const CATEGORIAS_ELEGIBLES: readonly CategoriaElegible[] = ['varios', 'casa', 'ahorro', 'deuda']
export const CATEGORIAS_PRESUPUESTO: readonly CategoriaPresupuesto[] = ['varios', 'casa', 'deuda']

export const ETIQUETA_CATEGORIA: Record<CategoriaGasto, string> = {
  varios: 'Varios',
  casa: 'Casa',
  ahorro: 'Ahorro',
  deuda: 'Deuda',
}

// Categoría v1 (comida, vivienda, ...) -> categoría v2.
export function mapearCategoriaV1(cat: unknown): CategoriaGasto {
  if (cat === 'vivienda' || cat === 'servicios') return 'casa'
  if (cat === 'ahorro') return 'ahorro'
  if (cat === 'deuda') return 'deuda'
  return 'varios'
}

export function esCategoriaGasto(x: unknown): x is CategoriaGasto {
  return typeof x === 'string' && (CATEGORIAS_ELEGIBLES as readonly string[]).includes(x)
}

export function esCategoriaPresupuesto(x: unknown): x is CategoriaPresupuesto {
  return typeof x === 'string' && (CATEGORIAS_PRESUPUESTO as readonly string[]).includes(x)
}
