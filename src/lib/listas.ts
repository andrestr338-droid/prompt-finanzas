export const LARGO_MAX_NOMBRE_LISTA = 24
const LARGO_PILDORA = 14

// Nombre para la píldora de Inicio: máx. 14 caracteres y "…" si se recorta.
export function nombreCortoLista(nombre: string): string {
  return nombre.length > LARGO_PILDORA ? `${nombre.slice(0, LARGO_PILDORA)}…` : nombre
}

export function nombreListaValido(nombre: string): boolean {
  const largo = nombre.trim().length
  return largo >= 1 && largo <= LARGO_MAX_NOMBRE_LISTA
}

export interface ConteoLista {
  movimientos: number
  fijos: number
  deudas: number
  metas: number
}

export function fraseEliminarLista(c: ConteoLista): string {
  const n = (k: number, uno: string, varios: string): string => `${k} ${k === 1 ? uno : varios}`
  return `Se borran sus ${n(c.movimientos, 'movimiento', 'movimientos')}, ${n(c.fijos, 'fijo', 'fijos')}, ${n(c.deudas, 'deuda', 'deudas')} y ${n(c.metas, 'meta', 'metas')}.`
}

// Motivo por el que una lista no se puede eliminar, o null si sí se puede.
export function razonNoEliminar(totalListas: number, esActiva: boolean): string | null {
  if (totalListas <= 1) return 'Debe quedar al menos una lista.'
  if (esActiva) return 'Cambia a otra lista para poder eliminar esta.'
  return null
}
