import { describe, expect, it } from 'vitest'
import corruptoJson from '../../test/fixtures/v1-corrupto.json'
import mezcladaJson from '../../test/fixtures/v1-demo-mezclada.json'
import puraJson from '../../test/fixtures/v1-demo-pura.json'
import vacioJson from '../../test/fixtures/v1-vacio.json'
import {
  type AlmacenV2,
  CLAVES_V1,
  type DatosV1,
  esAlmacenV2,
  esAlmacenV3,
  esRespaldoV1,
  hayDatosV1,
  leerDatosV1,
  calcularCorteTarjeta,
  type AlmacenV4,
  esAlmacenArchivoV5,
  esAlmacenV4,
  esPagoTarjeta,
  migrarV4aV5,
  migrarCompleto,
  migrarDesdeV1,
  migrarV2aV3,
  migrarV3aV4,
} from './migracion'
import { almacenVacio, datosListaVacios } from './tipos'

const AHORA = new Date(2026, 10, 27, 10, 30, 0)

// El almacén vacío de la v2.2 (lo que produce migrarCompleto sin datos).
function vacioV4(): AlmacenV4 {
  const { modo: _modo, ...config } = almacenVacio(AHORA).config
  void _modo
  return { version: 4, ...datosListaVacios(AHORA), config }
}
const DIC = new Date(2026, 11, 6, 10, 0)
const pura = puraJson as DatosV1
const mezclada = mezcladaJson as DatosV1
const vacio = vacioJson as DatosV1
const corrupto = corruptoJson as DatosV1

const ID = {
  arriendo1102: '8b3c4d50-6e7f-4a81-9cad-2e3f4a5b6c04',
  arriendo1103: '8b3c4d50-6e7f-4a81-9cad-2e3f4a5b6c01',
  comida: '8b3c4d50-6e7f-4a81-9cad-2e3f4a5b6c02',
  salario: '8b3c4d50-6e7f-4a81-9cad-2e3f4a5b6c03',
  pagoTarjeta: '8b3c4d50-6e7f-4a81-9cad-2e3f4a5b6c05',
  fijoArriendo: '9c4d5e60-7f80-4b92-adbe-3f4a5b6c7d01',
  deudaTc: 'ad5e6f70-8091-4ca3-becf-4a5b6c7d8e01',
  fijoDeudaTc: 'ad5e6f70-8091-4ca3-becf-4a5b6c7d8e02',
  gtComidaOct: 'be6f7080-91a2-4db4-8fd0-5b6c7d8e9f01',
  gtRopaOct: 'be6f7080-91a2-4db4-8fd0-5b6c7d8e9f02',
  gtComidaNov: 'be6f7080-91a2-4db4-8fd0-5b6c7d8e9f03',
}

function migrar(datos: DatosV1) {
  const avisos: string[] = []
  return { almacen: migrarCompleto(datos, AHORA, avisos), avisos }
}

function storageFalso(valores: Record<string, string>): Pick<Storage, 'getItem'> {
  return { getItem: (k: string) => (k in valores ? (valores[k] ?? null) : null) }
}

describe('migrarDesdeV1: demo pura', () => {
  it('elimina toda la demo y sus restos UUID', () => {
    const { almacen, avisos } = migrar(pura)
    expect(almacen.movimientos).toEqual([])
    expect(almacen.deudas).toEqual([])
    expect(almacen.metas).toEqual([])
    expect(almacen.fijos).toEqual([])
    expect(avisos).toEqual([])
  })
})

describe('migrarDesdeV1: demo mezclada con datos reales', () => {
  const { almacen, avisos } = migrar(mezclada)
  const mov = (id: string) => almacen.movimientos.find((m) => m.id === id)

  it('conserva exactamente los 5 movimientos reales de fc_transacciones (+3 de tarjeta)', () => {
    const deTransacciones = almacen.movimientos.filter((m) => m.metodoPago !== 'tc')
    expect(deTransacciones.map((m) => m.id).sort()).toEqual(
      [ID.arriendo1102, ID.arriendo1103, ID.comida, ID.salario, ID.pagoTarjeta].sort(),
    )
    expect(almacen.movimientos).toHaveLength(8)
    expect(avisos).toEqual([])
  })

  it('migra el fijo manual Arriendo con desde = mes de migración − 1 y pagos enlazados', () => {
    const manuales = almacen.fijos.filter((f) => f.origen === 'manual')
    expect(manuales).toHaveLength(1)
    const arriendo = manuales[0]!
    expect(arriendo.id).toBe(ID.fijoArriendo)
    expect(arriendo.nombre).toBe('Arriendo')
    expect(arriendo.categoriaId).toBe('casa')
    expect(arriendo.desde).toBe('2026-10')
    expect(arriendo.hasta).toBeNull()
    expect(arriendo.pagos).toHaveLength(2)
    expect(arriendo.pagos.every((p) => p.movimientoId !== null)).toBe(true)
    expect(arriendo.pagos).toEqual([
      { mes: '2026-10', movimientoId: ID.arriendo1102, fecha: '2026-11-02' },
      { mes: '2026-11', movimientoId: ID.arriendo1103, fecha: '2026-11-03' },
    ])
    // Los demo d1/d2 se van; queda además el fijo de la deuda real
    expect(almacen.fijos.map((f) => f.id).sort()).toEqual([ID.fijoArriendo, ID.fijoDeudaTc].sort())
  })

  it('el pago tildado en octubre pero hecho en noviembre cuenta en octubre', () => {
    expect(mov(ID.arriendo1102)).toMatchObject({ mes: '2026-10', fijoId: ID.fijoArriendo })
    expect(mov(ID.arriendo1103)).toMatchObject({ mes: '2026-11', fijoId: ID.fijoArriendo })
  })

  it('mapea categorías: vivienda → casa, comida → varios, ingreso → null', () => {
    expect(mov(ID.arriendo1103)?.categoriaId).toBe('casa')
    expect(mov(ID.comida)?.categoriaId).toBe('varios')
    expect(mov(ID.salario)).toMatchObject({
      tipo: 'ingreso',
      categoriaId: null,
      metodoPago: 'efectivo',
      tipoIngreso: 'fijo',
      fuente: 'Empresa',
    })
  })

  it('movimientos: creadoEn, mes y campos nuevos por defecto', () => {
    expect(mov(ID.comida)).toMatchObject({
      fecha: '2026-11-12',
      mes: '2026-11',
      creadoEn: '2026-11-12T12:00:00',
      metodoPago: 'efectivo',
      tarjetaId: null,
      pagadoCon: null,
      liquidaTarjeta: null,
      abonoCapital: null,
      fijoId: null,
      deudaId: null,
      metaId: null,
    })
  })

  it('deuda: saldoRegistrado = saldoActual v1, saldoRegistradoEn = instante de la migración', () => {
    expect(almacen.deudas).toHaveLength(1)
    expect(almacen.deudas[0]).toMatchObject({
      id: ID.deudaTc,
      saldoRegistrado: 2550000,
      saldoRegistradoEn: AHORA.toISOString(),
      saldoTotal: 3000000,
    })
  })

  it('config: banner, notificaciones, onboarding y tarjetas', () => {
    expect(almacen.config.bannerInstalarCerrado).toBe(true)
    expect(almacen.config.notificacionesPresupuesto).toBe(false)
    expect(almacen.config.onboardingCompleto).toBe(true)
    expect(almacen.config.nombreUsuario).toBe('Andrés')
    expect(almacen.tarjetas).toEqual([{ id: 't1', nombre: 'Visa Bancolombia' }])
  })

  it('tarjeta: items v1 → movimientos tc; los de octubre los liquida el "Pago tarjeta"', () => {
    for (const id of [ID.gtComidaOct, ID.gtRopaOct, ID.gtComidaNov]) {
      expect(mov(id)).toMatchObject({ tipo: 'gasto', metodoPago: 'tc', tarjetaId: 't1' })
    }
    expect(mov(ID.pagoTarjeta)).toMatchObject({
      categoriaId: 'deuda',
      liquidaTarjeta: '2026-10',
      tarjetaId: 't1',
      metodoPago: 'efectivo',
    })
    expect(mov(ID.gtComidaOct)?.pagadoCon).toBe(ID.pagoTarjeta)
    expect(mov(ID.gtRopaOct)?.pagadoCon).toBe(ID.pagoTarjeta)
    expect(mov(ID.gtComidaNov)?.pagadoCon).toBeNull()
    expect(mov(ID.gtRopaOct)?.categoriaId).toBe('varios')
    expect(mov(ID.gtComidaOct)).toMatchObject({ mes: '2026-10', creadoEn: '2026-10-14T12:00:00' })
  })

  it('presupuesto v2: suma por categoría en orden varios, casa, deuda; sin ahorro', () => {
    const v2 = migrarDesdeV1(mezclada, AHORA)
    expect(v2.version).toBe(2)
    expect(v2.presupuestos).toEqual([
      { categoria: 'varios', montoMensual: 700000 },
      { categoria: 'casa', montoMensual: 1500000 },
    ])
  })

  it('presupuesto v3: pasa a las categorías; ahorro y deuda sin presupuesto', () => {
    expect(almacen.version).toBe(4)
    expect(almacen).not.toHaveProperty('presupuestos')
    expect(almacen.categorias.map((c) => [c.id, c.presupuesto])).toEqual([
      ['varios', 700000],
      ['casa', 1500000],
      ['ahorro', null],
      ['deuda', null],
    ])
    expect(almacen.movimientos.every((m) => !('categoria' in m))).toBe(true)
    expect(almacen.fijos.every((f) => !('categoria' in f))).toBe(true)
  })

  it('cuotaManejo: la deuda tarjeta la conserva y su fijo suma cuota + manejo', () => {
    expect(almacen.deudas[0]?.cuotaManejo).toBe(32000)
    const fijo = almacen.fijos.find((f) => f.id === ID.fijoDeudaTc)
    expect(fijo).toMatchObject({
      origen: 'deuda',
      deudaId: ID.deudaTc,
      categoriaId: 'deuda',
      monto: 482000,
    })
  })

  it('nunca toca las claves v1 (no muta la entrada)', () => {
    const copia = structuredClone(mezclada)
    migrarCompleto(copia, AHORA)
    expect(copia).toEqual(mezclada)
  })
})

describe('migrarDesdeV1: casos sueltos', () => {
  it('fijo de deuda cuya deuda no existe: se quita, sus pagos quedan como gastos y avisa', () => {
    const { almacen, avisos } = migrar({
      fc_transacciones: [
        {
          id: 'c1',
          tipo: 'gasto',
          monto: 200000,
          categoria: 'deuda',
          descripcion: 'Préstamo tío',
          fecha: '2026-10-05',
        },
      ],
      fc_gastos_fijos: [
        {
          id: 'fh',
          nombre: 'Préstamo tío',
          monto: 200000,
          tipo: 'deuda',
          categoria: 'deuda',
          deudaId: 'deuda-borrada',
          pagos: ['2026-10'],
        },
        {
          id: 'fm',
          nombre: 'Internet',
          monto: 90000,
          tipo: 'manual',
          categoria: 'casa',
          pagos: [],
        },
      ],
    })
    expect(almacen.fijos.map((f) => f.id)).toEqual(['fm'])
    expect(almacen.movimientos).toHaveLength(1)
    expect(almacen.movimientos[0]).toMatchObject({ id: 'c1', fijoId: null, deudaId: null })
    expect(avisos).toContain(
      'Se quitó el fijo "Préstamo tío" porque su deuda ya no existe; sus pagos quedan como gastos',
    )
  })

  it('item de tarjeta pagado sin "Pago tarjeta" enlazable → pagadoCon "v1"', () => {
    const { almacen } = migrar({
      fc_tarjetas: [{ id: 't1', nombre: 'Visa' }],
      fc_gastos_tarjeta: [
        {
          id: 'g1',
          pagado: true,
          tipo: 'gasto',
          monto: 50000,
          categoria: 'comida',
          descripcion: 'Cena',
          fecha: '2026-09-10',
          metodoPago: 'tc',
          tcId: 't1',
          tcNombre: 'Visa',
        },
      ],
    })
    expect(almacen.movimientos[0]?.pagadoCon).toBe('v1')
  })

  it('"Pago tarjeta" de una tarjeta que no existe → tarjetaId null, no liquida items', () => {
    const { almacen } = migrar({
      fc_transacciones: [
        {
          id: 'p1',
          tipo: 'gasto',
          monto: 10000,
          categoria: 'deuda',
          descripcion: 'Pago tarjeta Otra — septiembre 2026',
          fecha: '2026-10-02',
        },
      ],
      fc_gastos_tarjeta: [
        {
          id: 'g1',
          pagado: true,
          monto: 10000,
          categoria: 'comida',
          fecha: '2026-09-10',
          tcId: 't9',
        },
      ],
    })
    const pago = almacen.movimientos.find((m) => m.id === 'p1')
    expect(pago).toMatchObject({ liquidaTarjeta: '2026-09', tarjetaId: null })
    expect(almacen.movimientos.find((m) => m.id === 'g1')?.pagadoCon).toBe('v1')
  })

  it('meta: icono target y montoInicial = montoActual cuando no hay aportes', () => {
    const { almacen } = migrar({
      fc_metas: [
        {
          id: 'meta-real',
          nombre: 'Moto',
          emoji: '🎯',
          montoObjetivo: 8000000,
          montoActual: 1500000,
          frecuenciaAhorro: 'mensual',
          aporteMensual: 300000,
          fechaLimite: null,
          prioridad: 1,
        },
      ],
    })
    expect(almacen.metas[0]).toMatchObject({
      id: 'meta-real',
      icono: 'target',
      montoInicial: 1500000,
      montoObjetivo: 8000000,
    })
    expect(almacen.metas[0]).not.toHaveProperty('emoji')
  })

  it('meta: montoInicial descuenta los aportes ya registrados (mínimo 0)', () => {
    const aporte = (id: string, monto: number) => ({
      id,
      tipo: 'gasto',
      monto,
      categoria: 'otros',
      descripcion: 'Aporte a meta',
      fecha: '2026-11-01',
      metaId: 'mt',
    })
    const meta = { id: 'mt', nombre: 'Viaje', montoObjetivo: 1000000, montoActual: 500000 }
    const { almacen } = migrar({ fc_metas: [meta], fc_transacciones: [aporte('a1', 200000)] })
    expect(almacen.metas[0]?.montoInicial).toBe(300000)
    expect(almacen.movimientos[0]?.metaId).toBe('mt')
    const otra = migrar({ fc_metas: [meta], fc_transacciones: [aporte('a1', 900000)] })
    expect(otra.almacen.metas[0]?.montoInicial).toBe(0)
  })

  it('cuota de deuda enlazada: deudaId, fijoId y abonoCapital null (v1 era todo capital)', () => {
    const { almacen } = migrar({
      fc_deudas: [
        {
          id: 'dx',
          nombre: 'Mastercard',
          tipo: 'tarjeta',
          saldoTotal: 2000000,
          saldoActual: 1500000,
          tasaInteres: 2,
          cuotaMensual: 300000,
          cuotaManejo: 20000,
          fechaInicio: '2026-01-01',
          notas: '',
        },
      ],
      fc_gastos_fijos: [
        {
          id: 'fx',
          nombre: 'Mastercard',
          monto: 300000,
          categoria: 'deuda',
          tipo: 'deuda',
          deudaId: 'dx',
          pagos: ['2026-10', '2026-11'],
        },
      ],
      fc_transacciones: [
        {
          id: 'cx',
          tipo: 'gasto',
          monto: 300000,
          categoria: 'deuda',
          descripcion: 'Mastercard',
          fecha: '2026-10-15',
        },
      ],
    })
    expect(almacen.movimientos[0]).toMatchObject({
      fijoId: 'fx',
      deudaId: 'dx',
      mes: '2026-10',
      abonoCapital: null,
    })
    expect(almacen.fijos[0]?.monto).toBe(320000)
    expect(almacen.fijos[0]?.pagos).toEqual([
      { mes: '2026-10', movimientoId: 'cx', fecha: '2026-10-15' },
      { mes: '2026-11', movimientoId: null, fecha: '2026-11-01' },
    ])
  })

  describe('enlace en orden cronológico y sin duplicados', () => {
    const arriendo = (id: string, fecha: string) => ({
      id,
      tipo: 'gasto',
      monto: 1200000,
      categoria: 'vivienda',
      descripcion: 'Arriendo',
      fecha,
    })
    const fijo = (pagos: string[]) => ({
      id: 'fa',
      nombre: 'Arriendo',
      monto: 1200000,
      categoria: 'vivienda',
      tipo: 'manual',
      pagos,
    })
    const txs = [arriendo('t-oct', '2026-10-02'), arriendo('t-nov', '2026-11-01')]

    it('meses tildados al revés: octubre enlaza 10-02 y noviembre 11-01', () => {
      const { almacen } = migrar({
        fc_gastos_fijos: [fijo(['2026-11', '2026-10'])],
        fc_transacciones: txs,
      })
      expect(almacen.fijos[0]?.pagos).toEqual([
        { mes: '2026-10', movimientoId: 't-oct', fecha: '2026-10-02' },
        { mes: '2026-11', movimientoId: 't-nov', fecha: '2026-11-01' },
      ])
    })

    it('septiembre tildado después de octubre no deja noviembre suelto', () => {
      const { almacen } = migrar({
        fc_gastos_fijos: [fijo(['2026-10', '2026-09'])],
        fc_transacciones: txs,
      })
      expect(almacen.fijos[0]?.pagos).toEqual([
        { mes: '2026-09', movimientoId: 't-oct', fecha: '2026-10-02' },
        { mes: '2026-10', movimientoId: 't-nov', fecha: '2026-11-01' },
      ])
      expect(almacen.movimientos.every((m) => m.fijoId === 'fa')).toBe(true)
    })

    it('meses duplicados producen un solo Pago', () => {
      const { almacen } = migrar({
        fc_gastos_fijos: [fijo(['2026-10', '2026-10', '2026-11', '2026-10'])],
        fc_transacciones: txs,
      })
      expect(almacen.fijos[0]?.pagos.map((p) => p.mes)).toEqual(['2026-10', '2026-11'])
    })
  })

  it('deuda demo editada por el usuario: se conservan la deuda y su fijo', () => {
    const { almacen } = migrar({
      fc_deudas: [
        {
          id: 'd1',
          nombre: 'Mi tarjeta',
          tipo: 'tarjeta',
          saldoTotal: 8500000,
          saldoActual: 5200000,
          cuotaMensual: 450000,
        },
      ],
      fc_gastos_fijos: [
        {
          id: 'f-d1',
          nombre: 'Mi tarjeta',
          monto: 450000,
          categoria: 'deuda',
          tipo: 'deuda',
          deudaId: 'd1',
          pagos: [],
        },
      ],
    })
    expect(almacen.deudas.map((d) => d.id)).toEqual(['d1'])
    expect(almacen.fijos).toHaveLength(1)
    expect(almacen.fijos[0]).toMatchObject({ id: 'f-d1', origen: 'deuda', deudaId: 'd1' })
  })

  it('deuda antigua sin saldoActual ni cuotaManejo usa valores por defecto', () => {
    const { almacen } = migrar({
      fc_deudas: [{ id: 'dv', nombre: 'Préstamo', tipo: 'personal', saldoTotal: 900000 }],
    })
    expect(almacen.deudas[0]).toMatchObject({
      saldoRegistrado: 900000,
      cuotaManejo: 0,
      cuotaMensual: 0,
      tasaInteres: 0,
      notas: '',
    })
  })

  it('un registro demo con el contenido editado se conserva (id + contenido)', () => {
    const { almacen } = migrar({
      fc_transacciones: [
        {
          id: '3',
          tipo: 'gasto',
          monto: 1100000,
          categoria: 'vivienda',
          descripcion: 'Arriendo',
          fecha: '2026-11-03',
        },
      ],
      fc_metas: [{ id: 'm1', nombre: 'Fondo propio', montoObjetivo: 100, montoActual: 0 }],
    })
    expect(almacen.movimientos.map((m) => m.id)).toEqual(['3'])
    expect(almacen.metas.map((m) => m.id)).toEqual(['m1'])
  })

  it('vacío → almacén vacío', () => {
    const { almacen, avisos } = migrar(vacio)
    expect(almacen).toEqual(vacioV4())
    expect(avisos).toEqual([])
  })

  it('corrupto → movimientos vacíos, un aviso, el resto migra', () => {
    const { almacen, avisos } = migrar(corrupto)
    expect(almacen.movimientos).toEqual([])
    expect(avisos).toHaveLength(1)
    expect(avisos[0]).toContain('fc_transacciones')
    expect(almacen.deudas).toHaveLength(1)
    expect(almacen.fijos).toHaveLength(1)
    expect(almacen.tarjetas).toHaveLength(1)
    expect(almacen.config.estrategiaDeuda).toBe('avalancha')
  })

  it('determinismo: dos migraciones con el mismo ahora dan el mismo JSON', () => {
    expect(JSON.stringify(migrarCompleto(mezclada, AHORA))).toBe(
      JSON.stringify(migrarCompleto(mezclada, AHORA)),
    )
  })
})

describe('leerDatosV1 / hayDatosV1', () => {
  it('sin ninguna clave → null / false', () => {
    const s = storageFalso({ otra: '1' })
    expect(leerDatosV1(s)).toBeNull()
    expect(hayDatosV1(s)).toBe(false)
  })

  it('con una sola clave → objeto con esa clave parseada', () => {
    const s = storageFalso({ fc_tarjetas: '[{"id":"t1","nombre":"Visa"}]' })
    expect(leerDatosV1(s)).toEqual({ fc_tarjetas: [{ id: 't1', nombre: 'Visa' }] })
    expect(hayDatosV1(s)).toBe(true)
  })

  it('JSON inválido se conserva como string crudo', () => {
    const s = storageFalso({ fc_transacciones: '{no es json' })
    expect(leerDatosV1(s)).toEqual({ fc_transacciones: '{no es json' })
  })

  it('conoce las 9 claves v1', () => {
    expect(CLAVES_V1).toHaveLength(9)
    expect(CLAVES_V1).toContain('fc_banner_dismissed')
  })
})

describe('esRespaldoV1', () => {
  it('acepta el formato fc-respaldo-v1 y rechaza lo demás', () => {
    expect(esRespaldoV1({ formato: 'fc-respaldo-v1', datos: {} })).toBe(true)
    expect(
      esRespaldoV1({ formato: 'fc-respaldo-v1', exportadoEn: 'x', datos: { fc_config: null } }),
    ).toBe(true)
    expect(esRespaldoV1({})).toBe(false)
    expect(esRespaldoV1(null)).toBe(false)
    expect(esRespaldoV1({ formato: 'fc-respaldo-v1', datos: [] })).toBe(false)
  })

  it('un respaldo con claves null migra igual que si faltaran', () => {
    const datos: DatosV1 = { fc_transacciones: null, fc_config: null }
    expect(migrarCompleto(datos, AHORA)).toEqual(vacioV4())
  })
})

// Respaldo real del iPhone: solo existe en el PC (fuera de git). Si no está, se omite.
const reales = import.meta.glob<unknown>('../../test/fixtures/v1-real.json', {
  eager: true,
  import: 'default',
})
const real = Object.values(reales)[0]
describe.skipIf(real === undefined)('respaldo real (solo local, fuera de git)', () => {
  it('migra v1 → v2 → v3 sin lanzar y deja avisos vacíos', () => {
    const datos = esRespaldoV1(real) ? real.datos : (real as DatosV1)
    const avisos: string[] = []
    const almacen = migrarCompleto(datos, AHORA, avisos)
    expect(almacen.version).toBe(4)
    expect(almacen.categorias).toHaveLength(4)
    expect(almacen.categorias.find((c) => c.id === 'varios')?.presupuesto).toBe(700000)
    expect(almacen.movimientos).toHaveLength(752)
    const ids = new Set(almacen.categorias.map((c) => c.id))
    for (const m of almacen.movimientos) {
      expect(m).toHaveProperty('categoriaId')
      expect(m).not.toHaveProperty('categoria')
      if (m.categoriaId !== null) expect(ids.has(m.categoriaId)).toBe(true)
    }
    expect(avisos).toEqual([])
  })
})

// ---------- v2 → v3 ----------

function movV2(id: string, categoria: string | null): AlmacenV2['movimientos'][number] {
  return {
    id,
    tipo: categoria === null ? 'ingreso' : 'gasto',
    monto: 1000,
    categoria: categoria as AlmacenV2['movimientos'][number]['categoria'],
    descripcion: id,
    fecha: '2026-11-02',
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
    creadoEn: '2026-11-02T12:00:00',
  }
}

function almacenV2(): AlmacenV2 {
  return {
    version: 2,
    movimientos: [
      movV2('mv', 'varios'),
      movV2('mc', 'casa'),
      movV2('ma', 'ahorro'),
      movV2('md', 'deuda'),
      movV2('mi', null),
    ],
    fijos: [
      {
        id: 'f1',
        nombre: 'Arriendo',
        monto: 950000,
        categoria: 'casa',
        origen: 'manual',
        deudaId: null,
        desde: '2026-10',
        hasta: null,
        pagos: [],
      },
    ],
    deudas: [],
    metas: [],
    tarjetas: [{ id: 't1', nombre: 'Visa' }],
    presupuestos: [
      { categoria: 'varios', montoMensual: 700000 },
      { categoria: 'casa', montoMensual: 2000000 },
    ],
    config: {
      nombreUsuario: 'Ana',
      ingresoMensualRef: 5000000,
      estrategiaDeuda: 'avalancha',
      onboardingCompleto: true,
      bannerInstalarCerrado: true,
      notificacionesPresupuesto: true,
    },
  }
}

describe('migrarV2aV3', () => {
  const avisos: string[] = []
  const v3 = migrarV2aV3(almacenV2(), avisos)

  it('4 categorías iniciales con los presupuestos de la v2 (ahorro y deuda null)', () => {
    expect(v3.categorias.map((c) => [c.id, c.presupuesto, c.avisos])).toEqual([
      ['varios', 700000, [80, 100]],
      ['casa', 2000000, [80, 100]],
      ['ahorro', null, [80, 100]],
      ['deuda', null, [80, 100]],
    ])
    expect(v3).not.toHaveProperty('presupuestos')
  })

  it('movimientos: categoriaId = categoria anterior, sin la propiedad vieja', () => {
    expect(v3.movimientos.map((m) => [m.id, m.categoriaId])).toEqual([
      ['mv', 'varios'],
      ['mc', 'casa'],
      ['ma', 'ahorro'],
      ['md', 'deuda'],
      ['mi', null],
    ])
    for (const m of v3.movimientos) expect(m).not.toHaveProperty('categoria')
    expect(v3.movimientos[0]).toMatchObject({ monto: 1000, fecha: '2026-11-02', mes: '2026-11' })
  })

  it('fijos: categoriaId = categoria anterior, sin la propiedad vieja', () => {
    expect(v3.fijos[0]).toMatchObject({ id: 'f1', categoriaId: 'casa', monto: 950000 })
    expect(v3.fijos[0]).not.toHaveProperty('categoria')
  })

  it('version 3, avisosDisparados vacío, config con los tres campos nuevos, sin avisos', () => {
    expect(v3.version).toBe(3)
    expect(v3.avisosDisparados).toEqual({})
    expect(v3.config).toEqual({
      nombreUsuario: 'Ana',
      ingresoMensualRef: 5000000,
      estrategiaDeuda: 'avalancha',
      onboardingCompleto: true,
      bannerInstalarCerrado: true,
      notificacionesPresupuesto: true,
      avisosPorDefecto: [80, 100],
      sonidoAvisos: true,
      tema: 'oscuro',
    })
    expect(v3.tarjetas).toEqual([{ id: 't1', nombre: 'Visa' }])
    expect(avisos).toEqual([])
  })

  it('presupuesto deuda se conserva; montoMensual <= 0 cuenta como sin presupuesto', () => {
    const a = almacenV2()
    a.presupuestos = [
      { categoria: 'varios', montoMensual: 0 },
      { categoria: 'deuda', montoMensual: 450000 },
    ]
    const r = migrarV2aV3(a, [])
    expect(r.categorias.map((c) => c.presupuesto)).toEqual([null, null, null, 450000])
  })

  it('categoría desconocida → varios y un solo aviso con el total', () => {
    const a = almacenV2()
    a.movimientos.push(movV2('x1', 'comida'))
    const unAviso: string[] = []
    const r = migrarV2aV3(a, unAviso)
    expect(r.movimientos.find((m) => m.id === 'x1')?.categoriaId).toBe('varios')
    expect(unAviso).toEqual(['1 movimiento con categoría desconocida pasó a Varios'])

    a.movimientos.push(movV2('x2', 'ropa'))
    const dosAvisos: string[] = []
    migrarV2aV3(a, dosAvisos)
    expect(dosAvisos).toEqual(['2 movimientos con categoría desconocida pasaron a Varios'])
  })

  it('fijo con categoría desconocida → varios', () => {
    const a = almacenV2()
    const f = a.fijos[0]!
    a.fijos[0] = { ...f, categoria: 'otra' as typeof f.categoria }
    expect(migrarV2aV3(a, []).fijos[0]?.categoriaId).toBe('varios')
  })

  it('no muta la entrada', () => {
    const a = almacenV2()
    const copia = structuredClone(a)
    migrarV2aV3(a, [])
    expect(a).toEqual(copia)
  })
})

describe('esAlmacenV2', () => {
  it('acepta la forma mínima de un almacén v2', () => {
    expect(esAlmacenV2(almacenV2())).toBe(true)
    expect(esAlmacenV2(migrarDesdeV1(mezclada, AHORA))).toBe(true)
  })

  it('rechaza otras versiones, colecciones faltantes y no-objetos', () => {
    expect(esAlmacenV2(almacenVacio())).toBe(false)
    expect(esAlmacenV2({ ...almacenV2(), version: 4 })).toBe(false)
    expect(esAlmacenV2({ ...almacenV2(), presupuestos: undefined })).toBe(false)
    expect(esAlmacenV2({ ...almacenV2(), config: null })).toBe(false)
    expect(esAlmacenV2(null)).toBe(false)
    expect(esAlmacenV2([])).toBe(false)
  })
})

describe('calcularCorteTarjeta', () => {
  it.each([
    [[], '2026-12'],
    [[{ liquidaTarjeta: '2026-10' }, { liquidaTarjeta: null }], '2026-12'],
    [[{ liquidaTarjeta: '2026-11' }], '2026-12'],
    [[{ liquidaTarjeta: '2026-12' }], '2027-01'],
    [[{ liquidaTarjeta: '2027-02' }, { liquidaTarjeta: '2026-12' }], '2027-03'],
  ])('%j → %s', (movs, esperado) => {
    expect(calcularCorteTarjeta(movs, DIC)).toBe(esperado)
  })
})

describe('migrarV3aV4', () => {
  it('añade pagosTarjeta vacío y corteTarjeta sin tocar ningún movimiento', () => {
    const v3 = migrarV2aV3(migrarDesdeV1(mezclada, AHORA), []) // trae un pago con liquidaTarjeta '2026-10'
    const v4 = migrarV3aV4(v3, DIC)
    expect(v4.version).toBe(4)
    expect(v4.pagosTarjeta).toEqual([])
    expect(v4.corteTarjeta).toBe('2026-12')
    expect(v4.movimientos).toStrictEqual(v3.movimientos)
    expect(v4.fijos).toStrictEqual(v3.fijos)
    expect(v4.avisosDisparados).toStrictEqual(v3.avisosDisparados)
  })
  it('migrarCompleto termina en v4', () => {
    expect(migrarCompleto(mezclada, AHORA).version).toBe(4)
  })
  it('esAlmacenV3 reconoce un v3 y rechaza un v4 y un v2', () => {
    const v3 = migrarV2aV3(migrarDesdeV1(mezclada, AHORA), [])
    expect(esAlmacenV3(v3)).toBe(true)
    expect(esAlmacenV3(migrarV3aV4(v3, DIC))).toBe(false)
    expect(esAlmacenV3(migrarDesdeV1(mezclada, AHORA))).toBe(false)
  })
})

// ---------- v4 → v5 ----------

function v4ConDatos(): AlmacenV4 {
  const base = vacioV4()
  const mov = (id: string, extra: object = {}) => ({
    id,
    tipo: 'gasto' as const,
    monto: 1000,
    categoriaId: 'varios',
    descripcion: '',
    fecha: '2026-11-03',
    mes: '2026-11',
    metodoPago: 'efectivo' as const,
    tarjetaId: null,
    pagadoCon: null,
    liquidaTarjeta: null,
    abonoCapital: null,
    tipoIngreso: null,
    fuente: null,
    fijoId: null,
    deudaId: null,
    metaId: null,
    creadoEn: '2026-11-03T10:00:00.000Z',
    ...extra,
  })
  return {
    ...base,
    movimientos: [mov('m1'), mov('m2', { creadoEn: '2026-11-02T10:00:00.000Z' })],
    fijos: [
      {
        id: 'f1',
        nombre: 'Arriendo',
        monto: 900000,
        categoriaId: 'casa',
        origen: 'manual',
        deudaId: null,
        desde: '2026-10',
        hasta: null,
        pagos: [{ mes: '2026-11', movimientoId: 'm1', fecha: '2026-11-03' }],
      },
    ],
    tarjetas: [{ id: 't1', nombre: 'Visa' }],
    pagosTarjeta: [{ id: 'pt1', tarjetaId: 't1', mes: '2026-10', fecha: '2026-11-05' }],
    corteTarjeta: '2026-11',
  }
}

describe('migrarV4aV5', () => {
  it('una lista Personal con todos los datos y los campos nuevos en su valor neutro', () => {
    const r = migrarV4aV5(v4ConDatos())
    expect(r.version).toBe(5)
    expect(r.listas).toHaveLength(1)
    expect(r.listas[0]).toMatchObject({ id: 'personal', nombre: 'Personal', icono: 'user' })
    expect(r.listaActiva).toBe('personal')
    expect(r.datos.personal?.movimientos).toHaveLength(2)
    const f = r.datos.personal?.fijos[0]
    expect(f?.automatico).toBe(false)
    expect(f?.dia).toBeNull()
    expect(f?.automaticoDesde).toBeNull()
    expect(f?.omitidos).toEqual([])
    expect(f?.pagos[0]?.automatico).toBe(false)
    expect(r.datos.personal?.tarjetas).toHaveLength(1)
    expect(r.datos.personal?.pagosTarjeta).toHaveLength(1)
    expect(r.datos.personal?.corteTarjeta).toBe('2026-11')
    expect(r.config.modo).toBe('avanzada')
  })
  it('es idempotente y no muta la entrada', () => {
    const v4 = v4ConDatos()
    const antes = JSON.stringify(v4)
    expect(JSON.stringify(migrarV4aV5(v4))).toBe(JSON.stringify(migrarV4aV5(v4)))
    expect(JSON.stringify(v4)).toBe(antes)
  })
  it('creadaEn: el instante dado o, sin él, el primer movimiento', () => {
    expect(migrarV4aV5(v4ConDatos()).listas[0]?.creadaEn).toBe('2026-11-02T10:00:00.000Z')
    expect(migrarV4aV5(v4ConDatos(), DIC).listas[0]?.creadaEn).toBe(DIC.toISOString())
  })
})

describe('esAlmacenV4', () => {
  it('acepta un v4 y rechaza v3, v5 y un v4 sin corteTarjeta', () => {
    const v4 = v4ConDatos()
    expect(esAlmacenV4(v4)).toBe(true)
    expect(esAlmacenV4({ ...v4, version: 3 })).toBe(false)
    expect(esAlmacenV4(migrarV4aV5(v4))).toBe(false)
    expect(esAlmacenV4({ ...v4, corteTarjeta: undefined })).toBe(false)
  })
})

describe('esAlmacenArchivoV5', () => {
  const valido = () =>
    JSON.parse(JSON.stringify(migrarV4aV5(v4ConDatos()))) as {
      listas: unknown[]
      listaActiva: string
      datos: { personal: Record<string, unknown> }
      config: Record<string, unknown>
    }
  it('acepta el resultado de migrarV4aV5 y un almacén vacío', () => {
    expect(esAlmacenArchivoV5(migrarV4aV5(v4ConDatos()))).toBe(true)
    expect(esAlmacenArchivoV5(migrarV4aV5(vacioV4()))).toBe(true)
  })
  it('rechaza corteTarjeta undefined', () => {
    const x = valido()
    x.datos.personal.corteTarjeta = undefined
    expect(esAlmacenArchivoV5(x)).toBe(false)
  })
  it('rechaza un pagosTarjeta mal formado', () => {
    const x = valido()
    x.datos.personal.pagosTarjeta = [{ id: 1 }]
    expect(esAlmacenArchivoV5(x)).toBe(false)
  })
  it('rechaza una lista sin categorias', () => {
    const x = valido()
    delete x.datos.personal.categorias
    expect(esAlmacenArchivoV5(x)).toBe(false)
  })
  it('rechaza listaActiva inexistente, lista sin datos y modo inválido', () => {
    const a = valido()
    a.listaActiva = 'otra'
    expect(esAlmacenArchivoV5(a)).toBe(false)
    const b = valido()
    b.listas.push({ id: 'x', nombre: 'X', icono: 'user', creadaEn: '2026-01-01T00:00:00.000Z' })
    expect(esAlmacenArchivoV5(b)).toBe(false)
    const c = valido()
    c.config.modo = 'otro'
    expect(esAlmacenArchivoV5(c)).toBe(false)
  })
})

describe('esPagoTarjeta', () => {
  it('exige id, tarjetaId, mes y fecha de texto', () => {
    expect(esPagoTarjeta({ id: 'a', tarjetaId: 't', mes: '2026-10', fecha: '2026-10-05' })).toBe(
      true,
    )
    expect(esPagoTarjeta({ id: 'a' })).toBe(false)
    expect(esPagoTarjeta(null)).toBe(false)
  })
})
