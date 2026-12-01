export type Tema = 'oscuro' | 'claro' | 'auto'
export type TemaEfectivo = 'oscuro' | 'claro'

export const COLOR_BARRA = { oscuro: '#0E0F13', claro: '#FAFAFC' } as const

export function temaEfectivo(tema: Tema, prefiereClaro: boolean): TemaEfectivo {
  if (tema === 'auto') return prefiereClaro ? 'claro' : 'oscuro'
  return tema
}

export function aplicarTema(tema: TemaEfectivo, doc: Document): void {
  doc.documentElement.dataset.tema = tema
  const meta = doc.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (meta) meta.content = COLOR_BARRA[tema]
}
