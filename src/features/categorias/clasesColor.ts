import type { ColorCategoria } from '../../lib/tipos'

// Tailwind no arma `bg-cat-${color}` en tiempo de ejecución: clases literales por color.
export const CLASES_COLOR: Record<ColorCategoria, { fondo: string; tinta: string }> = {
  gris: { fondo: 'bg-cat-gris', tinta: 'text-cat-gris-ink' },
  amarillo: { fondo: 'bg-cat-amarillo', tinta: 'text-cat-amarillo-ink' },
  durazno: { fondo: 'bg-cat-durazno', tinta: 'text-cat-durazno-ink' },
  rosa: { fondo: 'bg-cat-rosa', tinta: 'text-cat-rosa-ink' },
  menta: { fondo: 'bg-cat-menta', tinta: 'text-cat-menta-ink' },
  azul: { fondo: 'bg-cat-azul', tinta: 'text-cat-azul-ink' },
  cian: { fondo: 'bg-cat-cian', tinta: 'text-cat-cian-ink' },
}

export const NOMBRE_COLOR: Record<ColorCategoria, string> = {
  gris: 'Gris',
  amarillo: 'Amarillo',
  durazno: 'Durazno',
  rosa: 'Rosa',
  menta: 'Menta',
  azul: 'Azul',
  cian: 'Cian',
}
