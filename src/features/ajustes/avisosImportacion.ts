// Texto de los avisos de una importación (p. ej. "3 movimientos sin categoría pasaron a Varios"),
// unidos con " · ". Sin avisos devuelve null: no hay nada que mostrar.
export function textoAvisosImportacion(avisos: readonly string[]): string | null {
  const limpios = avisos.map((a) => a.trim()).filter((a) => a !== '')
  return limpios.length === 0 ? null : limpios.join(' · ')
}
