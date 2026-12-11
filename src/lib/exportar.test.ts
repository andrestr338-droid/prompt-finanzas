import { describe, expect, it } from 'vitest'
import mezcladaJson from '../../test/fixtures/v1-demo-mezclada.json'
import {
  AVISO_CATEGORIAS_REPUESTAS,
  exportarCSV,
  exportarJSON,
  interpretarImportacion,
  resumenImportacion,
} from './exportar'
import {
  type Almacen,
  type AlmacenArchivo,
  type Movimiento,
  almacenVacio,
  datosDeVista,
  datosListaVacios,
  vistaDesdeArchivo,
} from './tipos'
import type { Importacion } from './exportar'

const AHORA = new Date(2026, 10, 27, 10, 30, 0)

// La lista activa de una importación exitosa, como vista.
function vista(r: Importacion): Almacen {
  if (r.tipo !== 'ok') throw new Error('debía importar')
  return vistaDesdeArchivo(r.archivo)
}

// Texto de un respaldo v4 (el formato de la v2.2): una sola lista, sin modo.
function v4(a: Almacen): Record<string, unknown> {
  const { modo: _modo, ...config } = a.config
  void _modo
  return { version: 4, ...datosDeVista(a), config }
}
// Lo que debe salir de importar un v4 hecho con `a`: una lista Personal y modo avanzada.
function comoImportado(a: Almacen, r: Importacion): Almacen {
  return {
    ...a,
    listas: vista(r).listas,
    config: { ...a.config, modo: 'avanzada' },
  }
}
function v4Texto(a: Almacen): string {
  return JSON.stringify(v4(a))
}

function mov(parcial: Partial<Movimiento>): Movimiento {
  return {
    id: 'm1',
    tipo: 'gasto',
    monto: 28000,
    categoriaId: 'varios',
    descripcion: 'Almuerzo',
    fecha: '2026-11-27',
    mes: '2026-11',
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
    creadoEn: '2026-11-27T15:30:00.000Z',
    ...parcial,
  }
}

function almacenConDatos(): Almacen {
  const a = almacenVacio(AHORA)
  a.tarjetas = [{ id: 't1', nombre: 'Visa Bancolombia' }]
  a.movimientos = [
    mov({ id: 'm1' }),
    mov({
      id: 'm2',
      descripcion: 'Netflix',
      monto: 30000,
      metodoPago: 'tc',
      tarjetaId: 't1',
      pagadoCon: null,
    }),
    mov({
      id: 'm3',
      descripcion: 'Spotify',
      monto: 20000,
      metodoPago: 'tc',
      tarjetaId: 't1',
      pagadoCon: 'm4',
    }),
    mov({
      id: 'm4',
      descripcion: 'Pago tarjeta',
      monto: 20000,
      categoriaId: 'deuda',
      tarjetaId: 't1',
      liquidaTarjeta: '2026-10',
    }),
    mov({
      id: 'm5',
      tipo: 'ingreso',
      categoriaId: null,
      descripcion: 'Salario',
      monto: 5000000,
      tipoIngreso: 'fijo',
    }),
    mov({ id: 'm6', descripcion: 'Pan; leche y "queso"' }),
  ]
  return a
}

describe('exportarJSON', () => {
  it('nombre con la fecha local y contenido con exportadoEn', () => {
    const a = almacenConDatos()
    const r = exportarJSON(a, {}, AHORA)
    expect(r.nombre).toBe('finanzas-cop-2026-11-27.json')
    const parsed = JSON.parse(r.contenido) as Record<string, unknown>
    expect(parsed.exportadoEn).toBe(AHORA.toISOString())
    expect(parsed.version).toBe(5)
  })

  it('exporta el AlmacenArchivo con todas las listas, pagosTarjeta y corteTarjeta', () => {
    const a = {
      ...almacenConDatos(),
      listas: [
        ...almacenVacio(AHORA).listas,
        { id: 'empresa', nombre: 'Empresa', icono: 'briefcase', creadaEn: AHORA.toISOString() },
      ],
    }
    const otras = { empresa: datosListaVacios(AHORA) }
    const parsed = JSON.parse(exportarJSON(a, otras, AHORA).contenido) as AlmacenArchivo
    expect(parsed.listas.map((l) => l.id)).toEqual(['personal', 'empresa'])
    expect(parsed.listaActiva).toBe('personal')
    expect(Object.keys(parsed.datos)).toEqual(['empresa', 'personal'])
    expect(parsed.datos.personal?.corteTarjeta).toBe(a.corteTarjeta)
    expect(parsed.datos.personal?.pagosTarjeta).toEqual([])
    expect(parsed.config.modo).toBe('simple')
  })
})

describe('exportarCSV', () => {
  const r = exportarCSV(almacenConDatos())
  const lineas = r.contenido.split('\r\n')

  it('nombre con la fecha de hoy', () => {
    expect(r.nombre).toMatch(/^finanzas-cop-movimientos-\d{4}-\d{2}-\d{2}\.csv$/)
  })

  it('empieza con BOM y cabecera', () => {
    expect(r.contenido.startsWith('﻿')).toBe(true)
    expect(lineas[0]).toBe(
      '﻿lista;fecha;mes;tipo;categoria;descripcion;monto;metodoPago;tarjeta;estadoTarjeta',
    )
  })

  it('línea de un gasto en efectivo', () => {
    expect(lineas[1]).toBe('Personal;2026-11-27;2026-11;gasto;Varios;Almuerzo;28000;efectivo;;')
  })

  it('item tc pendiente y pagado', () => {
    expect(lineas[2]?.endsWith(';Visa Bancolombia;pendiente')).toBe(true)
    expect(lineas[3]?.endsWith(';Visa Bancolombia;pagado')).toBe(true)
  })

  it('movimiento de pago de tarjeta', () => {
    expect(lineas[4]?.endsWith(';efectivo;Visa Bancolombia;pago')).toBe(true)
  })

  it('ingreso con categoría vacía', () => {
    expect(lineas[5]).toBe('Personal;2026-11-27;2026-11;ingreso;;Salario;5000000;efectivo;;')
  })

  it('descripción con ; o comillas va entre comillas', () => {
    expect(lineas[6]).toBe(
      'Personal;2026-11-27;2026-11;gasto;Varios;"Pan; leche y ""queso""";28000;efectivo;;',
    )
  })
})

describe('interpretarImportacion', () => {
  it('respaldo v1 se migra', () => {
    const texto = JSON.stringify({ formato: 'fc-respaldo-v1', datos: mezcladaJson })
    const r = interpretarImportacion(texto, AHORA)
    expect(r.tipo).toBe('ok')
    if (r.tipo === 'ok') {
      expect(r.origen).toBe('v1')
      expect(vista(r).version).toBe(5)
      expect(r.resumen.movimientos).toBe(vista(r).movimientos.length)
    }
  })

  it('JSON v4 exportado vuelve igual, sin exportadoEn', () => {
    const a = almacenConDatos()
    const r = interpretarImportacion(v4Texto(a), AHORA)
    expect(r.tipo).toBe('ok')
    if (r.tipo === 'ok') {
      expect(r.origen).toBe('v4')
      expect(vista(r)).toStrictEqual(comoImportado(a, r))
      expect('exportadoEn' in vista(r)).toBe(false)
      expect(r.resumen).toStrictEqual({ movimientos: 6, fijos: 0, deudas: 0, metas: 0 })
    }
  })

  it('importar un JSON v3 → origen v3, version 4, corteTarjeta "2026-11" y pagosTarjeta []', () => {
    const { pagosTarjeta, corteTarjeta, ...resto } = almacenConDatos()
    expect(pagosTarjeta).toEqual([])
    expect(corteTarjeta).toBe('2026-11')
    const r = interpretarImportacion(JSON.stringify({ ...resto, version: 3 }), AHORA)
    expect(r.tipo).toBe('ok')
    if (r.tipo === 'ok') {
      expect(r.origen).toBe('v3')
      expect(vista(r).version).toBe(5)
      expect(vista(r).corteTarjeta).toBe('2026-11')
      expect(vista(r).pagosTarjeta).toEqual([])
    }
  })

  it('un v4 con corteTarjeta inválido o sin pagosTarjeta se normaliza con `ahora`', () => {
    const base = v4(almacenConDatos())
    const sinPagos = { ...base }
    delete sinPagos.pagosTarjeta
    const r1 = interpretarImportacion(JSON.stringify({ ...sinPagos, corteTarjeta: 'ayer' }), AHORA)
    const r2 = interpretarImportacion(
      JSON.stringify({ ...base, corteTarjeta: 5, pagosTarjeta: [{ id: 1 }, 'x'] }),
      AHORA,
    )
    for (const r of [r1, r2]) {
      expect(r.tipo).toBe('ok')
      if (r.tipo === 'ok') {
        expect(r.origen).toBe('v4')
        expect(vista(r).corteTarjeta).toBe('2026-11')
        expect(vista(r).pagosTarjeta).toEqual([])
      }
    }
  })

  it('un v4 con pagosTarjeta válidos los conserva', () => {
    const a = almacenConDatos()
    a.pagosTarjeta = [{ id: 'p1', tarjetaId: 't1', mes: '2026-12', fecha: '2026-12-05' }]
    a.corteTarjeta = '2026-12'
    const r = interpretarImportacion(v4Texto(a), AHORA)
    expect(r.tipo === 'ok' && vista(r)).toStrictEqual(comoImportado(a, r))
  })

  it('un v4 con una marca inválida conserva las válidas y suelta las compras huérfanas', () => {
    const a = almacenConDatos()
    a.movimientos = [
      mov({ id: 'c1', metodoPago: 'tc', tarjetaId: 't1', mes: '2026-12', pagadoCon: 'p1' }),
      mov({ id: 'c2', metodoPago: 'tc', tarjetaId: 't1', mes: '2026-12', pagadoCon: 'p2' }),
    ]
    a.pagosTarjeta = [{ id: 'p1', tarjetaId: 't1', mes: '2026-12', fecha: '2026-12-05' }]
    a.corteTarjeta = '2026-12'
    const crudo = v4(a)
    crudo.pagosTarjeta = [
      { id: 'p1', tarjetaId: 't1', mes: '2026-12', fecha: '2026-12-05' },
      { id: 'p2', mes: '2026-12', fecha: '2026-12-06' },
    ]
    const r = interpretarImportacion(JSON.stringify(crudo), AHORA)
    expect(r.tipo).toBe('ok')
    if (r.tipo === 'ok') {
      expect(vista(r).pagosTarjeta.map((p) => p.id)).toEqual(['p1'])
      expect(vista(r).movimientos.map((m) => m.pagadoCon)).toEqual(['p1', null])
      expect(r.avisos).toContain('1 pago de tarjeta inválido se descartó')
      expect(r.avisos).toContain('1 compra con tarjeta volvió a pendiente')
    }
  })

  it('un v4 con pagosTarjeta completos no genera avisos ni cambios', () => {
    const a = almacenConDatos()
    a.movimientos = [
      mov({ id: 'c1', metodoPago: 'tc', tarjetaId: 't1', mes: '2026-12', pagadoCon: 'p1' }),
    ]
    a.pagosTarjeta = [{ id: 'p1', tarjetaId: 't1', mes: '2026-12', fecha: '2026-12-05' }]
    a.corteTarjeta = '2026-12'
    const r = interpretarImportacion(v4Texto(a), AHORA)
    expect(r.tipo === 'ok' && r.avisos).toEqual([])
    expect(r.tipo === 'ok' && vista(r)).toStrictEqual(comoImportado(a, r))
  })

  it('un v4 no toca compras con pagadoCon "v1" ni enlazadas a un pago antiguo', () => {
    const a = almacenConDatos()
    a.movimientos = [
      mov({ id: 'c1', metodoPago: 'tc', tarjetaId: 't1', pagadoCon: 'v1' }),
      mov({ id: 'c2', metodoPago: 'tc', tarjetaId: 't1', pagadoCon: 'pa' }),
      mov({ id: 'pa', categoriaId: 'deuda', liquidaTarjeta: '2026-11' }),
    ]
    a.pagosTarjeta = []
    const r = interpretarImportacion(v4Texto(a), AHORA)
    expect(r.tipo === 'ok' && r.avisos).toEqual([])
    expect(r.tipo === 'ok' && vista(r).movimientos.map((m) => m.pagadoCon)).toEqual([
      'v1',
      'pa',
      null,
    ])
  })

  it('versión más nueva', () => {
    expect(interpretarImportacion('{"version":6}', AHORA)).toStrictEqual({
      tipo: 'error',
      mensaje: 'Este archivo es de una versión más nueva de la app',
    })
  })

  it('no JSON', () => {
    expect(interpretarImportacion('no json', AHORA)).toStrictEqual({
      tipo: 'error',
      mensaje: 'El archivo no es un JSON válido',
    })
  })

  it('formato desconocido', () => {
    const esperado = { tipo: 'error', mensaje: 'El archivo no tiene el formato de FinanzasCOP' }
    expect(interpretarImportacion('[]', AHORA)).toStrictEqual(esperado)
    expect(interpretarImportacion('"hola"', AHORA)).toStrictEqual(esperado)
    expect(interpretarImportacion('{"version":2}', AHORA)).toStrictEqual(esperado)
    expect(interpretarImportacion('{"version":1}', AHORA)).toStrictEqual(esperado)
  })

  it('v2 con forma inválida', () => {
    const a = { ...v4(almacenVacio()), movimientos: [{ monto: 5 }] }
    const r = interpretarImportacion(JSON.stringify(a), AHORA)
    expect(r.tipo).toBe('error')
    const b = { ...v4(almacenVacio()), categorias: [{ nombre: 'sin id' }] }
    expect(interpretarImportacion(JSON.stringify(b), AHORA).tipo).toBe('error')
    const c = { ...v4(almacenVacio()), config: [] }
    expect(interpretarImportacion(JSON.stringify(c), AHORA).tipo).toBe('error')
  })
})

describe('importar v2 y categorías desconocidas', () => {
  it('JSON v2 válido se migra a v3', () => {
    const v2 = {
      version: 2,
      movimientos: [{ ...mov({}), categoria: 'comida', categoriaId: undefined }],
      fijos: [],
      deudas: [],
      metas: [],
      tarjetas: [],
      presupuestos: [],
      avisosDisparados: {},
      config: { ...almacenVacio().config },
    }
    const r = interpretarImportacion(JSON.stringify(v2), AHORA)
    expect(r.tipo).toBe('ok')
    if (r.tipo === 'ok') {
      expect(r.origen).toBe('v2')
      expect(vista(r).version).toBe(5)
      expect(vista(r).categorias.length).toBeGreaterThan(0)
      expect(vista(r).movimientos[0]?.categoriaId).toBe('varios')
    }
  })

  it('categoriaId desconocido pasa a varios con aviso (singular y plural)', () => {
    const a = almacenConDatos()
    a.movimientos = [mov({ id: 'a', categoriaId: 'zzz' })]
    const r = interpretarImportacion(v4Texto(a), AHORA)
    expect(r.tipo).toBe('ok')
    if (r.tipo === 'ok') {
      expect(vista(r).movimientos[0]?.categoriaId).toBe('varios')
      expect(r.avisos).toContain('1 movimiento sin categoría pasó a Varios')
    }
    a.movimientos = [mov({ id: 'a', categoriaId: 'zzz' }), mov({ id: 'b', categoriaId: 'yyy' })]
    const r2 = interpretarImportacion(v4Texto(a), AHORA)
    if (r2.tipo === 'ok')
      expect(r2.avisos).toContain('2 movimientos sin categoría pasaron a Varios')
    else throw new Error('debía importar')
  })

  it('CSV escribe el nombre de la categoría', () => {
    const a = almacenConDatos()
    a.categorias = [
      ...a.categorias,
      {
        id: 'c1',
        nombre: 'Comida',
        icono: 'receipt',
        color: 'gris',
        presupuesto: null,
        avisos: [],
        sistema: null,
        orden: 9,
      },
    ]
    a.movimientos = [mov({ categoriaId: 'c1' })]
    const linea = exportarCSV(a).contenido.split('\r\n')[1]
    expect(linea).toBe('Personal;2026-11-27;2026-11;gasto;Comida;Almuerzo;28000;efectivo;;')
  })
})

describe('validador v3: defaults y normalización', () => {
  function importar(cambios: Record<string, unknown>) {
    const base = v4(almacenVacio())
    const r = interpretarImportacion(JSON.stringify({ ...base, ...cambios }), AHORA)
    if (r.tipo === 'error') throw new Error(r.mensaje)
    return r
  }
  const cat = (extra: Record<string, unknown>) => ({
    id: 'x',
    nombre: 'X',
    presupuesto: null,
    avisos: [],
    ...extra,
  })

  it('defaults de categoría', () => {
    const r = importar({ categorias: [cat({ color: 'fucsia' }), cat({ id: 'y' })] })
    const [a, b] = vista(r).categorias
    expect(a?.icono).toBe('receipt')
    expect(a?.color).toBe('gris')
    expect(a?.sistema).toBeNull()
    expect(a?.orden).toBe(0)
    expect(b?.orden).toBe(1)
  })

  it('presupuesto inválido pasa a null', () => {
    const r = importar({
      categorias: [
        cat({ id: 'a', presupuesto: -5 }),
        cat({ id: 'b', presupuesto: 0.5 }),
        cat({ id: 'c', presupuesto: 1000 }),
      ],
    })
    // Las 3 primeras son las del archivo; después van las de sistema repuestas.
    expect(
      vista(r)
        .categorias.slice(0, 3)
        .map((c) => c.presupuesto),
    ).toStrictEqual([null, null, 1000])
  })

  it('repone Varios, Ahorro y Deuda si faltan, al final y avisando', () => {
    const r = importar({
      categorias: [
        cat({ id: 'comida', nombre: 'Comida', presupuesto: 500000, orden: 4 }),
        cat({ id: 'ahorro', nombre: 'Mi ahorro', color: 'menta', sistema: 'ahorro', orden: 7 }),
      ],
      movimientos: [mov({ id: 'm1', categoriaId: 'perdida' })],
    })
    const cs = vista(r).categorias
    expect(cs.map((c) => c.id)).toEqual(['comida', 'ahorro', 'varios', 'deuda'])
    // Las existentes no se tocan.
    expect(cs[0]).toMatchObject({ nombre: 'Comida', presupuesto: 500000, orden: 4 })
    expect(cs[1]).toMatchObject({ nombre: 'Mi ahorro', color: 'menta', orden: 7 })
    // Las repuestas siguen el orden y traen su marca de sistema.
    expect(cs[2]).toMatchObject({ sistema: 'varios', orden: 8 })
    expect(cs[3]).toMatchObject({ sistema: 'deuda', orden: 9 })
    // La reasignación apunta a una Varios que ahora sí existe.
    expect(vista(r).movimientos[0]?.categoriaId).toBe('varios')
    expect(r.avisos).toEqual([
      AVISO_CATEGORIAS_REPUESTAS,
      '1 movimiento sin categoría pasó a Varios',
    ])
  })

  it('con las de sistema completas no repone ni avisa', () => {
    const r = importar({
      categorias: [cat({ id: 'varios' }), cat({ id: 'ahorro' }), cat({ id: 'deuda' })],
    })
    expect(vista(r).categorias.map((c) => c.id)).toEqual(['varios', 'ahorro', 'deuda'])
    expect(r.avisos).toEqual([])
  })

  it('presupuesto 0 pasa a null', () => {
    const r = importar({ categorias: [cat({ presupuesto: 0 })] })
    expect(vista(r).categorias[0]?.presupuesto).toBeNull()
  })

  it('un sistema presente pero inválido rechaza la importación', () => {
    const base = v4(almacenVacio())
    const r = interpretarImportacion(
      JSON.stringify({ ...base, categorias: [cat({ sistema: 'otro' })] }),
      AHORA,
    )
    expect(r.tipo).toBe('error')
  })

  it('avisos se normalizan', () => {
    const r = importar({ categorias: [cat({ avisos: [80, 80, 99] })] })
    expect(vista(r).categorias[0]?.avisos).toStrictEqual([80])
  })

  it('categorias vacías usan las iniciales', () => {
    const r = importar({ categorias: [] })
    expect(vista(r).categorias.map((c) => c.id)).toStrictEqual([
      'varios',
      'casa',
      'ahorro',
      'deuda',
    ])
  })

  it('avisosDisparados y config con defaults', () => {
    const base = v4(almacenVacio())
    delete base.avisosDisparados
    base.config = {}
    const r = interpretarImportacion(JSON.stringify(base), AHORA)
    expect(r.tipo).toBe('ok')
    if (r.tipo === 'ok') {
      expect(vista(r).avisosDisparados).toStrictEqual({})
      expect(vista(r).config.tema).toBe('oscuro')
      expect(vista(r).config.avisosPorDefecto).toStrictEqual([80, 100])
    }
  })

  it('fijo con categoriaId desconocido pasa a varios con aviso', () => {
    const r = importar({ fijos: [{ id: 'f1', categoriaId: 'zzz' }] })
    expect(vista(r).fijos[0]?.categoriaId).toBe('varios')
    expect(r.avisos).toContain('1 fijo sin categoría pasó a Varios')
  })
})

describe('resumenImportacion', () => {
  it('plural', () => {
    const a = almacenVacio()
    a.movimientos = Array.from({ length: 412 }, (_, i) => mov({ id: `m${i}` }))
    a.fijos = Array.from({ length: 6 }, (_, i) => ({ id: `f${i}` }) as Almacen['fijos'][number])
    a.deudas = Array.from({ length: 2 }, (_, i) => ({ id: `d${i}` }) as Almacen['deudas'][number])
    a.metas = Array.from({ length: 3 }, (_, i) => ({ id: `g${i}` }) as Almacen['metas'][number])
    expect(resumenImportacion(a)).toBe('412 movimientos, 6 fijos, 2 deudas, 3 metas')
  })

  it('singular', () => {
    const a = almacenVacio()
    a.movimientos = [mov({})]
    a.fijos = [{ id: 'f' } as Almacen['fijos'][number]]
    a.deudas = [{ id: 'd' } as Almacen['deudas'][number]]
    a.metas = [{ id: 'g' } as Almacen['metas'][number]]
    expect(resumenImportacion(a)).toBe('1 movimiento, 1 fijo, 1 deuda, 1 meta')
  })
})

// Un archivo v5 como JSON suelto, para romperlo a mano en las pruebas.
interface Crudo {
  listas: unknown[]
  listaActiva: string
  datos: { personal: Record<string, unknown> }
  config: Record<string, unknown>
}

describe('importar v5', () => {
  function conDosListas(): {
    a: Almacen
    otras: Record<string, ReturnType<typeof datosListaVacios>>
  } {
    const a = {
      ...almacenConDatos(),
      listas: [
        ...almacenVacio(AHORA).listas,
        { id: 'empresa', nombre: 'Empresa', icono: 'briefcase', creadaEn: AHORA.toISOString() },
      ],
    }
    const empresa = { ...datosListaVacios(AHORA), tarjetas: [{ id: 'te', nombre: 'Amex' }] }
    return { a, otras: { empresa } }
  }

  it('un v5 exportado vuelve con todas las listas y origen v5', () => {
    const { a, otras } = conDosListas()
    const r = interpretarImportacion(exportarJSON(a, otras, AHORA).contenido, AHORA)
    expect(r.tipo).toBe('ok')
    if (r.tipo !== 'ok') return
    expect(r.origen).toBe('v5')
    expect(r.avisos).toEqual([])
    expect(r.archivo.listas.map((l) => l.nombre)).toEqual(['Personal', 'Empresa'])
    expect(r.archivo.listaActiva).toBe('personal')
    expect(r.archivo.datos.personal?.movimientos).toHaveLength(6)
    expect(r.archivo.datos.empresa?.tarjetas).toEqual([{ id: 'te', nombre: 'Amex' }])
    expect(r.archivo.config.modo).toBe('simple')
    expect('exportadoEn' in r.archivo).toBe(false)
    expect(r.resumen).toStrictEqual({ movimientos: 6, fijos: 0, deudas: 0, metas: 0 })
  })

  it('v3 y v4 importan una lista Personal en modo avanzada', () => {
    const a = almacenConDatos()
    for (const [texto, origen] of [
      [
        JSON.stringify({ ...v4(a), version: 3, pagosTarjeta: undefined, corteTarjeta: undefined }),
        'v3',
      ],
      [v4Texto(a), 'v4'],
    ] as const) {
      const r = interpretarImportacion(texto, AHORA)
      expect(r.tipo).toBe('ok')
      if (r.tipo !== 'ok') return
      expect(r.origen).toBe(origen)
      expect(r.archivo.listas.map((l) => l.nombre)).toEqual(['Personal'])
      expect(r.archivo.config.modo).toBe('avanzada')
    }
  })

  function exportadoConPagos(pagos: unknown[], movimientos: Movimiento[] = []): string {
    const { a, otras } = conDosListas()
    a.movimientos = movimientos
    a.corteTarjeta = '2026-12'
    const crudo = JSON.parse(exportarJSON(a, otras, AHORA).contenido) as AlmacenArchivo
    crudo.datos.personal!.pagosTarjeta = pagos as AlmacenArchivo['datos'][string]['pagosTarjeta']
    return JSON.stringify(crudo)
  }

  it('dos marcas de la misma tarjeta y mes → se descarta una, con aviso', () => {
    const r = interpretarImportacion(
      exportadoConPagos([
        { id: 'p1', tarjetaId: 't1', mes: '2026-12', fecha: '2026-12-05' },
        { id: 'p2', tarjetaId: 't1', mes: '2026-12', fecha: '2026-12-06' },
      ]),
      AHORA,
    )
    expect(r.tipo).toBe('ok')
    if (r.tipo !== 'ok') return
    expect(r.archivo.datos.personal?.pagosTarjeta.map((p) => p.id)).toEqual(['p1'])
    expect(r.avisos).toContain('1 pago de tarjeta repetido se descartó')
  })

  it('marca con tarjetaId inexistente → se descarta y sus compras vuelven a pendiente', () => {
    const compra = mov({
      id: 'c1',
      metodoPago: 'tc',
      tarjetaId: 't1',
      mes: '2026-12',
      pagadoCon: 'p9',
    })
    const r = interpretarImportacion(
      exportadoConPagos(
        [{ id: 'p9', tarjetaId: 'fantasma', mes: '2026-12', fecha: '2026-12-05' }],
        [compra],
      ),
      AHORA,
    )
    expect(r.tipo).toBe('ok')
    if (r.tipo !== 'ok') return
    expect(r.archivo.datos.personal?.pagosTarjeta).toEqual([])
    expect(r.archivo.datos.personal?.movimientos[0]?.pagadoCon).toBeNull()
    expect(r.avisos).toContain('1 pago de tarjeta sin tarjeta se descartó')
    expect(r.avisos).toContain('1 compra con tarjeta volvió a pendiente')
  })

  it('plural de los avisos de marcas', () => {
    const r = interpretarImportacion(
      exportadoConPagos([
        { id: 'a', tarjetaId: 'x', mes: '2026-12', fecha: '2026-12-05' },
        { id: 'b', tarjetaId: 'y', mes: '2026-12', fecha: '2026-12-05' },
      ]),
      AHORA,
    )
    expect(r.tipo === 'ok' && r.avisos).toContain('2 pagos de tarjeta sin tarjeta se descartaron')
  })

  it('un v5 sin la lista activa o con una lista sin datos no se importa', () => {
    const { a, otras } = conDosListas()
    const crudo = JSON.parse(exportarJSON(a, otras, AHORA).contenido) as Crudo
    const sinDatos = { ...crudo, datos: { personal: crudo.datos.personal } }
    expect(interpretarImportacion(JSON.stringify(sinDatos), AHORA).tipo).toBe('error')
    const sinActiva = { ...crudo, listaActiva: 'otra' }
    expect(interpretarImportacion(JSON.stringify(sinActiva), AHORA).tipo).toBe('error')
  })

  it('completa los campos nuevos de un fijo de un v5 incompleto', () => {
    const { a, otras } = conDosListas()
    const crudo = JSON.parse(exportarJSON(a, otras, AHORA).contenido) as Crudo
    crudo.datos.personal.fijos = [
      {
        id: 'f1',
        categoriaId: 'varios',
        pagos: [{ mes: '2026-11', movimientoId: null, fecha: '2026-11-03' }],
      },
    ]
    const r = interpretarImportacion(JSON.stringify(crudo), AHORA)
    expect(r.tipo).toBe('ok')
    if (r.tipo !== 'ok') return
    const f = r.archivo.datos.personal?.fijos[0]
    expect(f).toMatchObject({ automatico: false, dia: null, automaticoDesde: null, omitidos: [] })
    expect(f?.pagos[0]?.automatico).toBe(false)
  })

  it('un fijo automático de un v5 con día inválido pasa a manual; sin "desde" arranca hoy', () => {
    const { a, otras } = conDosListas()
    const crudo = JSON.parse(exportarJSON(a, otras, AHORA).contenido) as Crudo
    crudo.datos.personal.fijos = [
      { id: 'f1', categoriaId: 'varios', automatico: true, dia: 45, automaticoDesde: '2020-01' },
      { id: 'f2', categoriaId: 'varios', automatico: true, dia: 5, automaticoDesde: null },
      { id: 'f3', categoriaId: 'varios', automatico: true, dia: 5, automaticoDesde: 'basura' },
    ]
    const r = interpretarImportacion(JSON.stringify(crudo), AHORA)
    expect(r.tipo).toBe('ok')
    if (r.tipo !== 'ok') return
    const [f1, f2, f3] = r.archivo.datos.personal?.fijos ?? []
    expect(f1).toMatchObject({ automatico: false, dia: null })
    const mes = '2026-11'
    expect(f2).toMatchObject({ automatico: true, dia: 5, automaticoDesde: mes })
    expect(f3).toMatchObject({ automatico: true, automaticoDesde: mes })
  })
})
