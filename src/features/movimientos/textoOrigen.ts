import type { Interpretacion } from '../../lib/voz'

export const NO_ENTENDI_MONTO = 'No entendí el monto'

// Texto de la franja tras interpretar una frase (dictado o enlace ?voz=).
export function textoOrigen(i: Pick<Interpretacion, 'monto'>, frase: string): string {
  return i.monto === null ? NO_ENTENDI_MONTO : `Entendí: «${frase}»`
}
