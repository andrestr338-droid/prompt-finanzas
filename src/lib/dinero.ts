// Miles con punto, independiente de los datos ICU del runtime (es-CO agrupa solo desde 5 dígitos).
const miles = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')

export function formatCOP(monto: number): string {
  if (!Number.isFinite(monto)) return '$ 0'
  const redondeado = Math.round(monto)
  const texto = `$ ${miles(Math.abs(redondeado))}`
  return redondeado < 0 ? `−${texto}` : texto
}

// Con signo explícito y espacio: '+ $ 1.000' / '− $ 1.000' (U+2212).
export const formatConSigno = (monto: number): string =>
  `${monto < 0 ? '−' : '+'} ${formatCOP(Math.abs(monto))}`

// Solo dígitos con miles, sin '$ ' ni signo: '1.284.500'.
export const sinSigno = (monto: number): string => formatCOP(monto).replace(/^−?\$\s?/, '')

// Abreviado para tarjetas pequeñas: '$ 11,2 M', '$ 850 mil'; bajo 10.000 es formatCOP.
export function formatCOPCorto(monto: number): string {
  if (!Number.isFinite(monto)) return '$ 0'
  const abs = Math.abs(Math.round(monto))
  if (abs < 10_000) return formatCOP(monto)
  const signo = monto < 0 ? '−' : ''
  const miles = Math.round(abs / 1000)
  if (abs < 1_000_000 && miles < 1000) return `${signo}$ ${miles} mil`
  const millones = Math.round(abs / 100_000) / 10
  return `${signo}$ ${String(millones).replace('.', ',')} M`
}

// Compacto sin símbolo para chips y barras: '950', '812k', '1,16M', '1M'.
export function formatCorto(monto: number): string {
  if (!Number.isFinite(monto)) return '0'
  const abs = Math.abs(Math.round(monto))
  const signo = monto < 0 ? '−' : ''
  if (abs < 1000) return `${signo}${miles(abs)}`
  const k = Math.round(abs / 1000)
  if (k < 1000) return `${signo}${k}k`
  const millones = Math.round(abs / 10_000) / 100
  return `${signo}${String(millones).replace('.', ',')}M`
}

export function formatCOPInput(raw: string): string {
  const digitos = raw.replace(/\D/g, '')
  if (digitos === '') return ''
  return miles(Number(digitos))
}

export function parseCOP(str: string): number {
  const digitos = str.replace(/\D/g, '')
  return digitos === '' ? 0 : Number(digitos)
}

export function esMontoValido(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n > 0
}
