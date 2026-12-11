import { describe, expect, it } from 'vitest'
import {
  compararMes,
  fechaDe,
  formatDiaMes,
  ultimoDiaDelMes,
  esFechaValida,
  esMesValido,
  formatFechaChip,
  formatFechaCorta,
  formatFechaLarga,
  hoy,
  sumarDias,
  ultimoDiaSemanaPasado,
  listarMeses,
  mesActual,
  mesDe,
  nombreMes,
  rangoMesesSelector,
  sumarMeses,
  ultimosMeses,
} from './fechas'

describe('fechas', () => {
  it('hoy usa getters locales (no UTC): 8 pm sigue siendo el mismo día', () => {
    expect(hoy(new Date(2026, 10, 27, 20, 30))).toBe('2026-11-27')
    expect(hoy(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
  it('mesActual y mesDe', () => {
    expect(mesActual(new Date(2026, 10, 27, 20, 30))).toBe('2026-11')
    expect(mesDe('2026-11-27')).toBe('2026-11')
  })
  it('hoy y mesActual sin argumento devuelven formato válido', () => {
    expect(esFechaValida(hoy())).toBe(true)
    expect(esMesValido(mesActual())).toBe(true)
  })
  it('sumarMeses cruza años', () => {
    expect(sumarMeses('2026-01', 1)).toBe('2026-02')
    expect(sumarMeses('2026-01', -1)).toBe('2025-12')
    expect(sumarMeses('2026-12', 1)).toBe('2027-01')
    expect(sumarMeses('2026-03', -15)).toBe('2024-12')
    expect(sumarMeses('2026-05', 0)).toBe('2026-05')
    expect(sumarMeses('2026-11', 25)).toBe('2028-12')
  })
  it('compararMes', () => {
    expect(compararMes('2026-01', '2026-02')).toBe(-1)
    expect(compararMes('2027-01', '2026-12')).toBe(1)
    expect(compararMes('2026-05', '2026-05')).toBe(0)
  })
  it('esMesValido', () => {
    expect(esMesValido('2026-13')).toBe(false)
    expect(esMesValido('2026-00')).toBe(false)
    expect(esMesValido('hola')).toBe(false)
    expect(esMesValido('2026-11')).toBe(true)
  })
  it('esFechaValida rechaza días imposibles y acepta bisiestos', () => {
    expect(esFechaValida('2026-02-30')).toBe(false)
    expect(esFechaValida('2026-02-28')).toBe(true)
    expect(esFechaValida('2024-02-29')).toBe(true)
    expect(esFechaValida('2026-02-29')).toBe(false)
    expect(esFechaValida('2026-04-31')).toBe(false)
    expect(esFechaValida('2026-11-00')).toBe(false)
    expect(esFechaValida('2026-1-05')).toBe(false)
    expect(esFechaValida('hola')).toBe(false)
  })
  it('nombreMes', () => {
    expect(nombreMes('2026-11')).toBe('Noviembre 2026')
    expect(nombreMes('2026-11', { corto: true })).toBe('Nov')
    expect(nombreMes('2026-11', { conAño: false })).toBe('Noviembre')
    expect(nombreMes('2026-01')).toBe('Enero 2026')
  })
  it('formatFechaCorta', () => {
    expect(formatFechaCorta('2026-11-27')).toBe('Vie 27 nov')
    expect(formatFechaCorta('2026-11-29')).toBe('Dom 29 nov')
    expect(formatFechaCorta('2026-11-25')).toBe('Mié 25 nov')
    expect(formatFechaCorta('2026-11-28')).toBe('Sáb 28 nov')
  })
  it('formatFechaLarga', () => {
    expect(formatFechaLarga('2026-11-27')).toBe('27 de noviembre de 2026')
    expect(formatFechaLarga('2026-01-05')).toBe('5 de enero de 2026')
  })
  it('ultimosMeses', () => {
    expect(ultimosMeses('2026-11', 6)).toEqual([
      '2026-06',
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
    ])
    expect(ultimosMeses('2026-02', 3)).toEqual(['2025-12', '2026-01', '2026-02'])
    expect(ultimosMeses('2026-02', 0)).toEqual([])
  })
  it('rangoMesesSelector', () => {
    expect(rangoMesesSelector('2026-11', [])).toEqual({ desde: '2025-11', hasta: '2027-01' })
    expect(rangoMesesSelector('2026-11', ['2027-03']).hasta).toBe('2027-03')
    expect(rangoMesesSelector('2026-11', ['2025-02', '2026-04'])).toEqual({
      desde: '2025-02',
      hasta: '2027-01',
    })
  })
  it('listarMeses', () => {
    expect(listarMeses('2026-11', '2027-02')).toEqual(['2026-11', '2026-12', '2027-01', '2027-02'])
    expect(listarMeses('2026-11', '2026-11')).toEqual(['2026-11'])
    expect(listarMeses('2026-12', '2026-11')).toEqual([])
  })
  it('formatFechaChip', () => {
    expect(formatFechaChip('2026-11-30')).toBe('30/11/26')
    expect(formatFechaChip('2027-01-05')).toBe('05/01/27')
  })

  it('ultimoDiaDelMes, fechaDe y formatDiaMes', () => {
    expect(ultimoDiaDelMes('2026-02')).toBe(28)
    expect(ultimoDiaDelMes('2028-02')).toBe(29)
    expect(ultimoDiaDelMes('2026-04')).toBe(30)
    expect(fechaDe('2026-02', 31)).toBe('2026-02-28')
    expect(fechaDe('2026-12', 5)).toBe('2026-12-05')
    expect(formatDiaMes('2026-12-05')).toBe('5 dic')
  })
})

describe('sumarDias y ultimoDiaSemanaPasado', () => {
  it('suma y resta días cruzando mes y año', () => {
    expect(sumarDias('2026-12-11', -1)).toBe('2026-12-10')
    expect(sumarDias('2026-12-30', 3)).toBe('2027-01-02')
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28')
  })
  it('el último día de la semana es estrictamente anterior (2026-12-11 cae en viernes)', () => {
    expect(ultimoDiaSemanaPasado('2026-12-11', 1)).toBe('2026-12-07') // lunes
    expect(ultimoDiaSemanaPasado('2026-12-11', 0)).toBe('2026-12-06') // domingo
    expect(ultimoDiaSemanaPasado('2026-12-11', 4)).toBe('2026-12-10') // jueves
    expect(ultimoDiaSemanaPasado('2026-12-11', 5)).toBe('2026-12-04') // viernes: hace 7 días, nunca hoy
  })
})
