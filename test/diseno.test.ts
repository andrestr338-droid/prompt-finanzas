import { describe, expect, it } from 'vitest'

const componentes = import.meta.glob<string>('/src/components/**/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const features = import.meta.glob<string>('/src/features/**/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const rutas = import.meta.glob<string>('/src/routes/**/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const archivos: Record<string, string> = { ...componentes, ...features, ...rutas }

const PERMITE_VIDRIO = ['CabeceraMes.tsx', 'BarraInferior.tsx']

// Quita comentarios de bloque y de línea conservando los saltos de línea,
// para que el número de línea reportado sea el real.
function sinComentarios(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`])\/\/.*$/gm, '$1')
}

function hallazgos(): string[] {
  const out: string[] = []
  for (const [ruta, src] of Object.entries(archivos)) {
    const nombre = ruta.split('/').pop() ?? ruta
    const lineas = sinComentarios(src).split('\n')
    lineas.forEach((l, i) => {
      const donde = `${ruta}:${i + 1}`
      if (/#[0-9a-fA-F]{3,8}\b/.test(l)) out.push(`${donde} color hex`)
      if (/rgba?\(/.test(l)) out.push(`${donde} rgb()/rgba()`)
      if (/backdrop-filter|backdrop-blur/.test(l) && !PERMITE_VIDRIO.includes(nombre))
        out.push(`${donde} backdrop-filter fuera de las 3 superficies de vidrio`)
      if (/\bvidrio\b/.test(l) && !PERMITE_VIDRIO.includes(nombre))
        out.push(`${donde} clase vidrio fuera de CabeceraMes y BarraInferior`)
      if (/\p{Extended_Pictographic}/u.test(l)) out.push(`${donde} emoji`)
    })
  }
  return out
}

describe('reglas de DESIGN.md en componentes', () => {
  it('sin hex, rgb(), backdrop ni clase vidrio fuera de sus superficies, ni emojis', () => {
    expect(hallazgos()).toEqual([])
  })
})
