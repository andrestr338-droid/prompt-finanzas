// Exportar (JSON y CSV) e importar (v4, v3, v2 y respaldo v1). Funciones puras salvo compartirODescargar.
import { esMesValido, hoy } from './fechas'
import {
  CATEGORIA_VARIOS,
  categoriasIniciales,
  esColorCategoria,
  nombreCategoria,
  normalizarAvisos,
} from './categorias'
import {
  type AlmacenV3,
  calcularCorteTarjeta,
  esAlmacenV2,
  esRespaldoV1,
  migrarCompleto,
  migrarV2aV3,
  migrarV3aV4,
} from './migracion'
import { esItemTarjeta } from './selectores'
import { type Almacen, almacenVacio, type Categoria, type PagoTarjeta, VERSION_ALMACEN } from './tipos'

export interface Archivo {
  nombre: string
  contenido: string
}

export interface ResumenImportacion {
  movimientos: number
  fijos: number
  deudas: number
  metas: number
}

export type Importacion =
  | {
      ok: true
      almacen: Almacen
      origen: 'v1' | 'v2' | 'v3' | 'v4'
      avisos: string[]
      resumen: ResumenImportacion
    }
  | { ok: false; error: string }

export function exportarJSON(a: Almacen, ahora: Date): Archivo {
  return {
    nombre: `finanzas-cop-${hoy(ahora)}.json`,
    // exportadoEn es un instante, no una fecha de calendario: toISOString es correcto aquí.
    contenido: JSON.stringify({ ...a, exportadoEn: ahora.toISOString() }, null, 2),
  }
}

function escaparCSV(valor: string): string {
  return /[;"\n\r]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor
}

const BOM = String.fromCharCode(0xfeff) // Excel reconoce UTF-8

export function exportarCSV(a: Almacen): Archivo {
  const nombresTarjeta = new Map(a.tarjetas.map((t) => [t.id, t.nombre]))
  const cabecera = 'fecha;mes;tipo;categoria;descripcion;monto;metodoPago;tarjeta;estadoTarjeta'
  const filas = a.movimientos.map((m) => {
    let estado = ''
    if (esItemTarjeta(m)) estado = m.pagadoCon === null ? 'pendiente' : 'pagado'
    else if (m.liquidaTarjeta !== null) estado = 'pago'
    return [
      m.fecha,
      m.mes,
      m.tipo,
      nombreCategoria(a.categorias, m.categoriaId),
      m.descripcion,
      String(m.monto),
      m.metodoPago,
      (m.tarjetaId !== null ? nombresTarjeta.get(m.tarjetaId) : undefined) ?? '',
      estado,
    ]
      .map(escaparCSV)
      .join(';')
  })
  return {
    nombre: `finanzas-cop-movimientos-${hoy()}.csv`,
    contenido: `${BOM}${[cabecera, ...filas].join('\r\n')}`,
  }
}

export function resumenImportacion(a: Almacen): string {
  const parte = (n: number, singular: string, plural: string) => `${n} ${n === 1 ? singular : plural}`
  return [
    parte(a.movimientos.length, 'movimiento', 'movimientos'),
    parte(a.fijos.length, 'fijo', 'fijos'),
    parte(a.deudas.length, 'deuda', 'deudas'),
    parte(a.metas.length, 'meta', 'metas'),
  ].join(', ')
}

function esObjeto(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x)
}

const MIEMBROS_ARRAY = [
  'movimientos',
  'fijos',
  'deudas',
  'metas',
  'tarjetas',
  'categorias',
] as const

function categoriaValida(e: Record<string, unknown>, i: number): Categoria | null {
  if (
    typeof e.id !== 'string' ||
    typeof e.nombre !== 'string' ||
    !(e.presupuesto === null || typeof e.presupuesto === 'number') ||
    !Array.isArray(e.avisos)
  ) {
    return null
  }
  const sistema = e.sistema === undefined ? null : e.sistema
  if (sistema !== 'varios' && sistema !== 'ahorro' && sistema !== 'deuda' && sistema !== null) return null
  return {
    id: e.id,
    nombre: e.nombre,
    presupuesto:
      e.presupuesto !== null && Number.isInteger(e.presupuesto) && e.presupuesto > 0
        ? e.presupuesto
        : null,
    avisos: normalizarAvisos(e.avisos),
    icono: typeof e.icono === 'string' ? e.icono : 'receipt',
    color: esColorCategoria(e.color) ? e.color : 'gris',
    sistema,
    orden: typeof e.orden === 'number' ? e.orden : i,
  }
}

function textoReasignados(n: number, singular: string, plural: string): string {
  return n === 1
    ? `1 ${singular} sin categoría pasó a Varios`
    : `${n} ${plural} sin categoría pasaron a Varios`
}

export const AVISO_CATEGORIAS_REPUESTAS = 'Se repusieron las categorías de la app que faltaban'

// Un v3 hecho a mano puede traer categorías sin Varios, Ahorro o Deuda: la app las necesita
// (reasignación, pago de tarjeta, aportes). Agrega las que falten al final; las existentes no se tocan.
function reponerCategoriasSistema(categorias: Categoria[]): {
  categorias: Categoria[]
  repuso: boolean
} {
  const ids = new Set(categorias.map((c) => c.id))
  const faltan = categoriasIniciales().filter((c) => c.sistema !== null && !ids.has(c.id))
  if (faltan.length === 0) return { categorias, repuso: false }
  let orden = categorias.reduce((max, c) => Math.max(max, c.orden), -1)
  const nuevas = faltan.map((c) => ({ ...c, orden: ++orden }))
  return { categorias: [...categorias, ...nuevas], repuso: true }
}

function esPagoTarjeta(e: unknown): e is PagoTarjeta {
  return (
    esObjeto(e) &&
    typeof e.id === 'string' &&
    typeof e.tarjetaId === 'string' &&
    typeof e.mes === 'string' &&
    typeof e.fecha === 'string'
  )
}

// Forma mínima: arrays presentes, config objeto, elementos con id. Normaliza categorías y reasigna a Varios
// los movimientos/fijos con categoriaId desconocido (nunca falla por eso). Acepta v3 (se migra) y v4.
function validarAlmacenV3oV4(
  x: Record<string, unknown>,
  ahora: Date,
): { almacen: Almacen; avisos: string[]; origen: 'v3' | 'v4' } | null {
  if ((x.version !== 3 && x.version !== VERSION_ALMACEN) || !esObjeto(x.config)) return null
  for (const clave of MIEMBROS_ARRAY) {
    const lista = x[clave]
    if (!Array.isArray(lista)) return null
    const valido = lista.every((e) => esObjeto(e) && typeof e.id === 'string')
    if (!valido) return null
  }
  const crudas = x.categorias as Record<string, unknown>[]
  const categorias: Categoria[] = []
  for (let i = 0; i < crudas.length; i++) {
    const c = categoriaValida(crudas[i] as Record<string, unknown>, i)
    if (!c) return null
    categorias.push(c)
  }
  const repuestas = reponerCategoriasSistema(categorias)
  const resto = { ...x }
  delete resto.exportadoEn
  const almacenV3 = {
    ...(resto as unknown as Almacen),
    categorias: categorias.length > 0 ? repuestas.categorias : categoriasIniciales(),
    avisosDisparados: esObjeto(x.avisosDisparados) ? x.avisosDisparados : {},
    config: { ...almacenVacio().config, ...x.config },
  } as Almacen
  const ids = new Set(almacenV3.categorias.map((c) => c.id))
  const desconocida = (id: string | null) => id !== null && !ids.has(id)
  let movs = 0
  let fijos = 0
  almacenV3.movimientos = almacenV3.movimientos.map((m) => {
    if (!desconocida(m.categoriaId)) return m
    movs++
    return { ...m, categoriaId: CATEGORIA_VARIOS }
  })
  almacenV3.fijos = almacenV3.fijos.map((f) => {
    if (!desconocida(f.categoriaId)) return f
    fijos++
    return { ...f, categoriaId: CATEGORIA_VARIOS }
  })
  const avisos: string[] = []
  if (categorias.length > 0 && repuestas.repuso) avisos.push(AVISO_CATEGORIAS_REPUESTAS)
  if (movs > 0) avisos.push(textoReasignados(movs, 'movimiento', 'movimientos'))
  if (fijos > 0) avisos.push(textoReasignados(fijos, 'fijo', 'fijos'))
  if (x.version === 3) {
    return { almacen: migrarV3aV4(almacenV3 as unknown as AlmacenV3, ahora), avisos, origen: 'v3' }
  }
  const crudos: unknown[] = Array.isArray(x.pagosTarjeta) ? x.pagosTarjeta : []
  const pagosTarjeta = crudos.filter(esPagoTarjeta)
  const descartadas = crudos.length - pagosTarjeta.length
  const idsPago = new Set(pagosTarjeta.map((p) => p.id))
  for (const m of almacenV3.movimientos) if (m.liquidaTarjeta !== null) idsPago.add(m.id)
  let sueltas = 0
  almacenV3.movimientos = almacenV3.movimientos.map((m) => {
    if (m.pagadoCon === null || m.pagadoCon === 'v1' || idsPago.has(m.pagadoCon)) return m
    sueltas++
    return { ...m, pagadoCon: null }
  })
  if (descartadas > 0) {
    avisos.push(
      descartadas === 1
        ? '1 pago de tarjeta inválido se descartó'
        : `${descartadas} pagos de tarjeta inválidos se descartaron`,
    )
  }
  if (sueltas > 0) {
    avisos.push(
      sueltas === 1
        ? '1 compra con tarjeta volvió a pendiente'
        : `${sueltas} compras con tarjeta volvieron a pendientes`,
    )
  }
  const almacen: Almacen = {
    ...almacenV3,
    pagosTarjeta,
    corteTarjeta:
      typeof x.corteTarjeta === 'string' && esMesValido(x.corteTarjeta)
        ? x.corteTarjeta
        : calcularCorteTarjeta(almacenV3.movimientos, ahora),
  }
  return { almacen, avisos, origen: 'v4' }
}

function resumenDe(a: Almacen): ResumenImportacion {
  return {
    movimientos: a.movimientos.length,
    fijos: a.fijos.length,
    deudas: a.deudas.length,
    metas: a.metas.length,
  }
}

export function interpretarImportacion(texto: string, ahora: Date): Importacion {
  let x: unknown
  try {
    x = JSON.parse(texto)
  } catch {
    return { ok: false, error: 'El archivo no es un JSON válido' }
  }
  if (esRespaldoV1(x)) {
    const avisos: string[] = []
    const almacen = migrarCompleto(x.datos, ahora, avisos)
    return { ok: true, origen: 'v1', almacen, avisos, resumen: resumenDe(almacen) }
  }
  if (esAlmacenV2(x)) {
    const avisos: string[] = []
    const almacen = migrarV3aV4(migrarV2aV3(x, avisos), ahora)
    return { ok: true, origen: 'v2', almacen, avisos, resumen: resumenDe(almacen) }
  }
  if (esObjeto(x)) {
    if (typeof x.version === 'number' && x.version > VERSION_ALMACEN) {
      return { ok: false, error: 'Este archivo es de una versión más nueva de la app' }
    }
    const r = validarAlmacenV3oV4(x, ahora)
    if (r) {
      return { ok: true, origen: r.origen, almacen: r.almacen, avisos: r.avisos, resumen: resumenDe(r.almacen) }
    }
  }
  return { ok: false, error: 'El archivo no tiene el formato de FinanzasCOP' }
}

// Solo navegador (Web Share / <a download>); verificado a mano, sin prueba unitaria.
export async function compartirODescargar(
  nombre: string,
  contenido: string,
  tipo: 'application/json' | 'text/csv',
): Promise<'compartido' | 'descargado' | 'cancelado'> {
  const archivo = new File([contenido], nombre, { type: tipo })
  if (navigator.canShare?.({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo], title: nombre })
      return 'compartido'
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelado'
      // otro fallo: se cae a la descarga
    }
  }
  const url = URL.createObjectURL(archivo)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
  return 'descargado'
}
