import type { Tarjeta } from '../../lib/tipos'

export type TextoAviso = { texto: string; tono: 'alerta' | 'normal' } | null

// Texto del aviso de tarjetas: las sin pagar mandan; si no hay, "pagadas" cuando hubo compras.
export function avisoTarjetas(sinPagar: Tarjeta[], conCompras: Tarjeta[]): TextoAviso {
  if (sinPagar.length > 0) {
    return { texto: `Sin pagar: ${sinPagar.map((t) => t.nombre).join(', ')}`, tono: 'alerta' }
  }
  if (conCompras.length > 0) return { texto: 'Tarjetas pagadas', tono: 'normal' }
  return null
}
