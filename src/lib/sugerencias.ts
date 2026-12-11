// Categoría sugerida por aprendizaje local (spec §11): qué categoría se usó antes con descripciones parecidas.
import { normalizar } from './numerales'
import type { Movimiento } from './tipos'

const VENTANA = 20

const tienePalabra = (texto: string, palabra: string): boolean => ` ${texto} `.includes(` ${palabra} `)

export function sugerirCategoria(texto: string, movimientos: Movimiento[]): string | null {
  const buscado = normalizar(texto)
  if (!buscado) return null
  const palabras = buscado.split(' ').filter((p) => p.length >= 3)

  const gastos = movimientos
    .filter((m) => m.tipo === 'gasto' && m.categoriaId !== null && normalizar(m.descripcion) !== '')
    .map((m) => ({ m, desc: normalizar(m.descripcion) }))

  // 1) descripción igual; 2) la descripción contiene todas las palabras del texto, o el texto contiene la descripción.
  let candidatos = gastos.filter((g) => g.desc === buscado)
  if (candidatos.length === 0) {
    candidatos = gastos.filter(
      (g) =>
        (palabras.length > 0 && palabras.every((p) => tienePalabra(g.desc, p))) ||
        (g.desc.length >= 3 && tienePalabra(buscado, g.desc)),
    )
  }
  if (candidatos.length === 0) return null

  const recientes = candidatos
    .map((g) => g.m)
    .sort((a, b) => (a.creadoEn < b.creadoEn ? 1 : a.creadoEn > b.creadoEn ? -1 : 0))
    .slice(0, VENTANA)

  // Más frecuente; en empate gana la que aparece primero (la más reciente).
  const cuenta = new Map<string, number>()
  for (const m of recientes) cuenta.set(m.categoriaId as string, (cuenta.get(m.categoriaId as string) ?? 0) + 1)
  let mejor: string | null = null
  let max = 0
  for (const m of recientes) {
    const c = cuenta.get(m.categoriaId as string) ?? 0
    if (c > max) {
      max = c
      mejor = m.categoriaId
    }
  }
  return mejor
}
