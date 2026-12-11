// Fechas de calendario siempre locales. NUNCA toISOString (UTC): en Bogotá
// después de las 7 pm daría el día siguiente (bug real de la v1).

export type Fecha = string // 'YYYY-MM-DD'
export type Mes = string // 'YYYY-MM'

const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

const pad = (n: number, largo = 2): string => String(n).padStart(largo, '0')

function aFecha(d: Date): Fecha {
  return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function partesFecha(fecha: Fecha): { y: number; m: number; d: number } {
  return {
    y: Number(fecha.slice(0, 4)),
    m: Number(fecha.slice(5, 7)),
    d: Number(fecha.slice(8, 10)),
  }
}

function partesMes(mes: Mes): { y: number; m: number } {
  return { y: Number(mes.slice(0, 4)), m: Number(mes.slice(5, 7)) }
}

export function hoy(ahora: Date = new Date()): Fecha {
  return aFecha(ahora)
}

export function mesActual(ahora: Date = new Date()): Mes {
  return hoy(ahora).slice(0, 7)
}

export function mesDe(fecha: Fecha): Mes {
  return fecha.slice(0, 7)
}

export function sumarMeses(mes: Mes, n: number): Mes {
  const { y, m } = partesMes(mes)
  const total = y * 12 + (m - 1) + n
  const año = Math.floor(total / 12)
  const mm = total - año * 12 + 1
  return `${pad(año, 4)}-${pad(mm)}`
}

export function compararMes(a: Mes, b: Mes): -1 | 0 | 1 {
  return a < b ? -1 : a > b ? 1 : 0
}

export function esMesValido(s: string): s is Mes {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(s)
}

function diasEnMes(y: number, m: number): number {
  if (m === 2) return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28
  return [4, 6, 9, 11].includes(m) ? 30 : 31
}

export function esFechaValida(s: string): s is Fecha {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  if (!esMesValido(s.slice(0, 7))) return false
  const { y, m, d } = partesFecha(s)
  return d >= 1 && d <= diasEnMes(y, m)
}

export function nombreMes(mes: Mes, opciones: { corto?: boolean; conAño?: boolean } = {}): string {
  const { y, m } = partesMes(mes)
  const nombre = MESES[m - 1] ?? ''
  if (opciones.corto) return nombre.slice(0, 3)
  return opciones.conAño === false ? nombre : `${nombre} ${y}`
}

function diaSemana({ y, m, d }: { y: number; m: number; d: number }): string {
  return DIAS[new Date(y, m - 1, d).getDay()] ?? ''
}

export function formatFechaCorta(fecha: Fecha): string {
  const p = partesFecha(fecha)
  const mes = (MESES[p.m - 1] ?? '').slice(0, 3).toLowerCase()
  return `${diaSemana(p)} ${p.d} ${mes}`
}

export function formatFechaLarga(fecha: Fecha): string {
  const { y, m, d } = partesFecha(fecha)
  return `${d} de ${(MESES[m - 1] ?? '').toLowerCase()} de ${y}`
}

export function ultimosMeses(desde: Mes, n: number): Mes[] {
  return Array.from({ length: Math.max(0, n) }, (_, i) => sumarMeses(desde, i - n + 1))
}

export function rangoMesesSelector(mesHoy: Mes, meses: Mes[]): { desde: Mes; hasta: Mes } {
  let desde = sumarMeses(mesHoy, -12)
  let hasta = sumarMeses(mesHoy, 2)
  for (const m of meses) {
    if (compararMes(m, desde) < 0) desde = m
    if (compararMes(m, hasta) > 0) hasta = m
  }
  return { desde, hasta }
}

// Meses de desde a hasta, ambos inclusive, en orden ascendente.
export function listarMeses(desde: Mes, hasta: Mes): Mes[] {
  const salida: Mes[] = []
  for (let m = desde; compararMes(m, hasta) <= 0; m = sumarMeses(m, 1)) salida.push(m)
  return salida
}

// DD/MM/YY, por ejemplo 30/11/26.
export function formatFechaChip(fecha: Fecha): string {
  const { y, m, d } = partesFecha(fecha)
  return `${pad(d)}/${pad(m)}/${pad(y % 100)}`
}

// Cuántos días tiene el mes (28..31).
export function ultimoDiaDelMes(mes: Mes): number {
  const { y, m } = partesMes(mes)
  return diasEnMes(y, m)
}

// Fecha del `dia` del mes; un día que el mes no tiene (31 en abril) cae en su último día.
export function fechaDe(mes: Mes, dia: number): Fecha {
  return `${mes}-${pad(Math.min(Math.max(1, Math.trunc(dia)), ultimoDiaDelMes(mes)))}`
}

// '2026-11-05' → '5 nov'
export function formatDiaMes(fecha: Fecha): string {
  return `${Number(fecha.slice(8, 10))} ${nombreMes(mesDe(fecha), { corto: true }).toLowerCase()}`
}

// Suma (o resta, con n negativo) días de calendario, siempre en hora local.
export function sumarDias(fecha: Fecha, n: number): Fecha {
  const { y, m, d } = partesFecha(fecha)
  return aFecha(new Date(y, m - 1, d + n))
}

// Último día de la semana `dia` (0 = domingo … 6 = sábado) estrictamente anterior a `desde`.
export function ultimoDiaSemanaPasado(desde: Fecha, dia: number): Fecha {
  const { y, m, d } = partesFecha(desde)
  const actual = new Date(y, m - 1, d).getDay()
  const atras = ((actual - dia + 6) % 7) + 1 // 1..7, nunca 0
  return sumarDias(desde, -atras)
}
