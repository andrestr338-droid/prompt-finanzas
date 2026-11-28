// Miles con punto, independiente de los datos ICU del runtime (es-CO agrupa solo desde 5 dígitos).
const miles = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')

export function formatCOP(monto: number): string {
  if (!Number.isFinite(monto)) return '$ 0'
  const redondeado = Math.round(monto)
  const texto = `$ ${miles(Math.abs(redondeado))}`
  return redondeado < 0 ? `−${texto}` : texto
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
