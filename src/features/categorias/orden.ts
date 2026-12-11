// Reordenar categorías a mano (pantalla Categorías, carga diferida: no engorda el chunk inicial).
function mover(ids: string[], id: string, paso: -1 | 1): string[] {
  const i = ids.indexOf(id)
  const j = i + paso
  if (i === -1 || j < 0 || j >= ids.length) return ids
  const copia = [...ids]
  ;[copia[i], copia[j]] = [copia[j] as string, copia[i] as string]
  return copia
}
export const subirCategoria = (ids: string[], id: string): string[] => mover(ids, id, -1)
export const bajarCategoria = (ids: string[], id: string): string[] => mover(ids, id, 1)
