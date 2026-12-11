import { describe, expect, it } from 'vitest'
import { aplicarParametros, destinoPegar, leerDesdeTexto, leerParametros, queryDeParametros } from './atajo'
import { interpretarFrase } from './voz'
import type { Categoria, Movimiento, Tarjeta } from './tipos'

const cat = (id: string, nombre: string, orden: number): Categoria => ({
  id,
  nombre,
  icono: 'receipt',
  color: 'gris',
  presupuesto: null,
  avisos: [],
  sistema: id === 'varios' ? 'varios' : null,
  orden,
})
const categorias = [cat('varios', 'Varios', 0), cat('comida', 'Comida', 1), cat('cafe', 'Café', 2)]
const tarjetas: Tarjeta[] = [{ id: 't-visa', nombre: 'Visa' }]
const HOY = '2026-12-11'

function gasto(descripcion: string, categoriaId: string): Movimiento {
  return {
    id: `m-${descripcion}`,
    tipo: 'gasto',
    monto: 1000,
    categoriaId,
    descripcion,
    fecha: '2026-12-01',
    mes: '2026-12',
    metodoPago: 'efectivo',
    tarjetaId: null,
    pagadoCon: null,
    liquidaTarjeta: null,
    abonoCapital: null,
    tipoIngreso: null,
    fuente: null,
    fijoId: null,
    deudaId: null,
    metaId: null,
    creadoEn: '2026-12-01T10:00:00.000Z',
  }
}

const leer = (q: string) => leerParametros(new URLSearchParams(q))
const aplicar = (q: string, movimientos: Movimiento[] = []) =>
  aplicarParametros(leer(q), { categorias, tarjetas, movimientos, hoy: HOY }, interpretarFrase)

describe('leerParametros', () => {
  it('enlace completo de Apple Pay', () => {
    const p = leer('add=gasto&monto=8.700&desc=Starbucks&metodo=tc&tarjeta=visa&auto=1')
    expect(p).toMatchObject({
      add: 'gasto',
      monto: 8700,
      desc: 'Starbucks',
      metodo: 'tc',
      tarjeta: 'visa',
      auto: true,
      voz: null,
      fecha: null,
      cat: null,
      lista: null,
    })
  })
  it('formatos de monto', () => {
    expect(leer('monto=8700,00').monto).toBe(8700)
    expect(leer('monto=8,700.50').monto).toBe(8700)
    expect(leer('monto=8700').monto).toBe(8700)
    expect(leer('monto=1.250.000').monto).toBe(1250000)
  })
  it('monto inválido, negativo o cero es null', () => {
    expect(leer('monto=abc').monto).toBeNull()
    expect(leer('monto=-500').monto).toBeNull()
    expect(leer('monto=0').monto).toBeNull()
    expect(leer('').monto).toBeNull()
  })
  it('metodo, fecha y add inválidos son null', () => {
    expect(leer('metodo=x').metodo).toBeNull()
    expect(leer('fecha=2026-13-01').fecha).toBeNull()
    expect(leer('fecha=2026-12-05').fecha).toBe('2026-12-05')
    expect(leer('add=otro').add).toBeNull()
    expect(leer('auto=0').auto).toBe(false)
  })
})

describe('aplicarParametros', () => {
  it('tarjeta por nombre sin importar mayúsculas: tc con tarjetaId', () => {
    const { interpretacion: i, avisos } = aplicar('add=gasto&monto=8700&metodo=tc&tarjeta=visa')
    expect(i.metodoPago).toBe('tc')
    expect(i.tarjetaId).toBe('t-visa')
    expect(avisos).toEqual([])
  })
  it('tarjeta inexistente: tc sin tarjeta y aviso', () => {
    const { interpretacion: i, avisos } = aplicar('add=gasto&monto=8700&tarjeta=amex')
    expect(i.metodoPago).toBe('tc')
    expect(i.tarjetaId).toBeNull()
    expect(avisos).toEqual(['No encontré la tarjeta "amex": elige una'])
  })
  it('cat por nombre', () => {
    expect(aplicar('add=gasto&cat=comida&desc=Algo').interpretacion.categoriaId).toBe('comida')
    expect(aplicar('add=gasto&cat=CAFE').interpretacion.categoriaId).toBe('cafe')
  })
  it('sin cat: categoría sugerida por el historial, si no Varios', () => {
    const hist = [gasto('Starbucks', 'cafe')]
    const a = aplicar('add=gasto&desc=Starbucks', hist).interpretacion
    expect(a.categoriaId).toBe('cafe')
    expect(a.entendido.categoria).toBe('aprendida')
    expect(aplicar('add=gasto&desc=Nada', hist).interpretacion.categoriaId).toBe('varios')
  })
  it('fecha válida o hoy; descripción recortada a 60', () => {
    expect(aplicar('add=gasto&fecha=2026-12-05').interpretacion.fecha).toBe('2026-12-05')
    expect(aplicar('add=gasto').interpretacion.fecha).toBe(HOY)
    expect(aplicar(`add=gasto&desc=${'a'.repeat(80)}`).interpretacion.descripcion).toHaveLength(60)
  })
  it('ingreso no lleva categoría', () => {
    const i = aplicar('add=ingreso&monto=100000&desc=Nomina').interpretacion
    expect(i.tipo).toBe('ingreso')
    expect(i.categoriaId).toBeNull()
  })
  it('voz usa el intérprete de frases', () => {
    const i = aplicar('voz=cuarenta mil en almuerzo').interpretacion
    expect(i.monto).toBe(40000)
    expect(i.descripcion).toBe('Almuerzo')
    expect(i.tipo).toBe('gasto')
  })
})

describe('leerDesdeTexto (Pegar del atajo)', () => {
  it('lee una URL completa con todos los parámetros', () => {
    const p = leerDesdeTexto('https://dominio/?add=gasto&monto=8700&desc=Starbucks&metodo=tc&tarjeta=Visa&auto=1')
    expect(p).toMatchObject({ add: 'gasto', monto: 8700, desc: 'Starbucks', metodo: 'tc', tarjeta: 'Visa', auto: true })
  })
  it('lee una consulta relativa y normaliza el monto', () => {
    expect(leerDesdeTexto('?add=gasto&monto=8.700')).toMatchObject({ add: 'gasto', monto: 8700 })
  })
  it('lee voz de una ruta relativa', () => {
    expect(leerDesdeTexto('/nuevo?voz=cuarenta%20mil%20en%20almuerzo')?.voz).toBe('cuarenta mil en almuerzo')
  })
  it('una frase cruda con monto se trata como voz con aceptación', () => {
    const p = leerDesdeTexto('cuarenta mil en almuerzo con tarjeta')
    expect(p).toMatchObject({ voz: 'cuarenta mil en almuerzo con tarjeta', auto: true, add: null })
  })
  it('sin monto ni parámetros devuelve null', () => {
    expect(leerDesdeTexto('hola que tal')).toBeNull()
    expect(leerDesdeTexto('')).toBeNull()
    expect(leerDesdeTexto('   \n  ')).toBeNull()
  })
  it('recorta espacios y toma la primera línea no vacía', () => {
    expect(leerDesdeTexto('  https://dominio/?add=ingreso&monto=500000 \n')).toMatchObject({ add: 'ingreso', monto: 500000 })
    expect(leerDesdeTexto('\n\n  ?add=gasto&monto=100\notra línea')).toMatchObject({ monto: 100 })
  })
  it('un enlace sin claves del atajo devuelve null', () => {
    expect(leerDesdeTexto('https://dominio/?x=1')).toBeNull()
  })
})

describe('queryDeParametros', () => {
  it('solo incluye las claves con valor y round-trip con leerParametros', () => {
    const p = leerDesdeTexto('?add=gasto&monto=8700&desc=Café%20Juan&metodo=tc&tarjeta=Visa&auto=1')!
    const q = queryDeParametros(p)
    expect(q).toBe('add=gasto&monto=8700&desc=Caf%C3%A9+Juan&metodo=tc&tarjeta=Visa&auto=1')
    expect(leerParametros(new URLSearchParams(q))).toEqual(p)
  })
  it('voz cruda se conserva', () => {
    const p = leerDesdeTexto('cuarenta mil en almuerzo')!
    expect(queryDeParametros(p)).toBe('voz=cuarenta+mil+en+almuerzo&auto=1')
  })
})

describe('leerDesdeTexto con signo de pregunta', () => {
  it('una frase con ? sigue siendo frase', () => {
    expect(leerDesdeTexto('cuanto? 40 mil')).toMatchObject({ voz: 'cuanto? 40 mil', auto: true })
  })
})

describe('destinoPegar', () => {
  it('desde Inicio apila', () => {
    expect(destinoPegar('/', 'voz=x')).toEqual({ to: '/nuevo?voz=x', replace: false })
  })
  it('desde la hoja abierta reemplaza', () => {
    expect(destinoPegar('/nuevo', 'voz=x')).toEqual({ to: '/nuevo?voz=x', replace: true })
    expect(destinoPegar('/gastos/nuevo', 'voz=x')).toEqual({ to: '/gastos/nuevo?voz=x', replace: true })
  })
})
