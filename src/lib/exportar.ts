// Exportar (JSON y CSV) e importar (v5, v4, v3, v2 y respaldo v1). Funciones puras salvo compartirODescargar.
import { esMesValido, hoy, mesActual } from './fechas'
import {
  CATEGORIA_VARIOS,
  categoriasIniciales,
  esColorCategoria,
  nombreCategoria,
  normalizarAvisos,
} from './categorias'
import {
  type AlmacenV3,
  type AlmacenV4,
  calcularCorteTarjeta,
  esAlmacenV2,
  esPagoTarjeta,
  esRespaldoV1,
  migrarCompleto,
  migrarV2aV3,
  migrarV3aV4,
  migrarV4aV5,
} from './migracion'
import { esItemTarjeta } from './selectores'
import {
  type Almacen,
  type AlmacenArchivo,
  type Categoria,
  type DatosLista,
  type Fijo,
  type Lista,
  VERSION_ALMACEN,
  almacenVacio,
  archivoDesdeVista,
} from './tipos'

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

// origen v1/v2 (respaldos de versiones antiguas) se mantienen además de v3, v4 y v5.
export type Importacion =
  | {
      tipo: 'ok'
      archivo: AlmacenArchivo
      origen: 'v1' | 'v2' | 'v3' | 'v4' | 'v5'
      avisos: string[]
      resumen: ResumenImportacion
    }
  | { tipo: 'error'; mensaje: string }

export const MENSAJE_LISTA_ULTIMA = 'No puedes eliminar la única lista'
export const MENSAJE_LISTA_ACTIVA = 'Cambia a otra lista antes de eliminar esta'

export function exportarJSON(a: Almacen, otras: Record<string, DatosLista>, ahora: Date): Archivo {
  return {
    nombre: `finanzas-cop-${hoy(ahora)}.json`,
    // exportadoEn es un instante, no una fecha de calendario: toISOString es correcto aquí.
    contenido: JSON.stringify(
      { ...archivoDesdeVista(a, otras), exportadoEn: ahora.toISOString() },
      null,
      2,
    ),
  }
}

function escaparCSV(valor: string): string {
  return /[;"\n\r]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor
}

const BOM = String.fromCharCode(0xfeff) // Excel reconoce UTF-8

export function exportarCSV(a: Almacen): Archivo {
  const nombresTarjeta = new Map(a.tarjetas.map((t) => [t.id, t.nombre]))
  const nombreLista = a.listas.find((l) => l.id === a.listaActiva)?.nombre ?? ''
  const cabecera =
    'lista;fecha;mes;tipo;categoria;descripcion;monto;metodoPago;tarjeta;estadoTarjeta'
  const filas = a.movimientos.map((m) => {
    let estado = ''
    if (esItemTarjeta(m)) estado = m.pagadoCon === null ? 'pendiente' : 'pagado'
    else if (m.liquidaTarjeta !== null) estado = 'pago'
    return [
      nombreLista,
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

export function resumenImportacion(
  a: ResumenImportacion | { [K in keyof ResumenImportacion]: readonly unknown[] },
): string {
  const n = (x: number | readonly unknown[]) => (typeof x === 'number' ? x : x.length)
  const parte = (v: number | readonly unknown[], singular: string, plural: string) =>
    `${n(v)} ${n(v) === 1 ? singular : plural}`
  return [
    parte(a.movimientos, 'movimiento', 'movimientos'),
    parte(a.fijos, 'fijo', 'fijos'),
    parte(a.deudas, 'deuda', 'deudas'),
    parte(a.metas, 'meta', 'metas'),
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
  if (sistema !== 'varios' && sistema !== 'ahorro' && sistema !== 'deuda' && sistema !== null)
    return null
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

interface Contadores {
  movs: number
  fijos: number
  invalidas: number
  sinTarjeta: number
  repetidas: number
  sueltas: number
  repuso: boolean
}

function contadoresVacios(): Contadores {
  return { movs: 0, fijos: 0, invalidas: 0, sinTarjeta: 0, repetidas: 0, sueltas: 0, repuso: false }
}

function plural(n: number, uno: string, varios: string): string {
  return n === 1 ? `1 ${uno}` : `${n} ${varios}`
}

function avisosDe(c: Contadores): string[] {
  const avisos: string[] = []
  if (c.repuso) avisos.push(AVISO_CATEGORIAS_REPUESTAS)
  if (c.movs > 0) avisos.push(textoReasignados(c.movs, 'movimiento', 'movimientos'))
  if (c.fijos > 0) avisos.push(textoReasignados(c.fijos, 'fijo', 'fijos'))
  if (c.invalidas > 0) {
    avisos.push(
      plural(
        c.invalidas,
        'pago de tarjeta inválido se descartó',
        'pagos de tarjeta inválidos se descartaron',
      ),
    )
  }
  if (c.sinTarjeta > 0) {
    avisos.push(
      plural(
        c.sinTarjeta,
        'pago de tarjeta sin tarjeta se descartó',
        'pagos de tarjeta sin tarjeta se descartaron',
      ),
    )
  }
  if (c.repetidas > 0) {
    avisos.push(
      plural(
        c.repetidas,
        'pago de tarjeta repetido se descartó',
        'pagos de tarjeta repetidos se descartaron',
      ),
    )
  }
  if (c.sueltas > 0) {
    avisos.push(
      plural(
        c.sueltas,
        'compra con tarjeta volvió a pendiente',
        'compras con tarjeta volvieron a pendientes',
      ),
    )
  }
  return avisos
}

// Datos de una lista (v3 sin pagos de tarjeta, v4 o la de una lista v5): forma mínima, categorías
// normalizadas, categoriaId desconocido → Varios, marcas de tarjeta inválidas, huérfanas o
// repetidas descartadas. Devuelve null si la forma no sirve. Suma sus avisos en `c`.
function validarDatosLista(
  x: Record<string, unknown>,
  ahora: Date,
  c: Contadores,
): (Omit<DatosLista, 'fijos'> & { fijos: Record<string, unknown>[] }) | null {
  for (const clave of MIEMBROS_ARRAY) {
    const lista = x[clave]
    if (!Array.isArray(lista)) return null
    const valido = lista.every((e) => esObjeto(e) && typeof e.id === 'string')
    if (!valido) return null
  }
  const crudas = x.categorias as Record<string, unknown>[]
  const categorias: Categoria[] = []
  for (let i = 0; i < crudas.length; i++) {
    const cat = categoriaValida(crudas[i] as Record<string, unknown>, i)
    if (!cat) return null
    categorias.push(cat)
  }
  const repuestas = reponerCategoriasSistema(categorias)
  if (categorias.length > 0 && repuestas.repuso) c.repuso = true
  const cats = categorias.length > 0 ? repuestas.categorias : categoriasIniciales()
  const ids = new Set(cats.map((k) => k.id))
  const desconocida = (id: unknown) => typeof id === 'string' && !ids.has(id)
  let movimientos = (x.movimientos as DatosLista['movimientos']).map((m) => {
    if (!desconocida(m.categoriaId)) return m
    c.movs++
    return { ...m, categoriaId: CATEGORIA_VARIOS }
  })
  const fijos = (x.fijos as Record<string, unknown>[]).map((f0) => {
    // Un fijo hecho a mano puede venir sin pagos: se completa para que la migración no falle.
    const f = Array.isArray(f0.pagos) ? f0 : { ...f0, pagos: [] }
    if (!desconocida(f.categoriaId)) return f
    c.fijos++
    return { ...f, categoriaId: CATEGORIA_VARIOS }
  })
  const base = {
    movimientos,
    fijos,
    deudas: x.deudas as DatosLista['deudas'],
    metas: x.metas as DatosLista['metas'],
    tarjetas: x.tarjetas as DatosLista['tarjetas'],
    categorias: cats,
    avisosDisparados: (esObjeto(x.avisosDisparados)
      ? x.avisosDisparados
      : {}) as DatosLista['avisosDisparados'],
  }
  const crudos: unknown[] = Array.isArray(x.pagosTarjeta) ? x.pagosTarjeta : []
  const validos = crudos.filter(esPagoTarjeta)
  c.invalidas += crudos.length - validos.length
  const tarjetaIds = new Set(base.tarjetas.map((t) => t.id))
  const vistos = new Set<string>()
  const pagosTarjeta = validos.filter((p) => {
    if (!tarjetaIds.has(p.tarjetaId)) {
      c.sinTarjeta++
      return false
    }
    const llave = `${p.tarjetaId}|${p.mes}`
    if (vistos.has(llave)) {
      c.repetidas++
      return false
    }
    vistos.add(llave)
    return true
  })
  const idsPago = new Set(pagosTarjeta.map((p) => p.id))
  for (const m of movimientos) if (m.liquidaTarjeta !== null) idsPago.add(m.id)
  movimientos = movimientos.map((m) => {
    if (m.pagadoCon === null || m.pagadoCon === 'v1' || idsPago.has(m.pagadoCon)) return m
    c.sueltas++
    return { ...m, pagadoCon: null }
  })
  return {
    ...base,
    movimientos,
    pagosTarjeta,
    corteTarjeta:
      typeof x.corteTarjeta === 'string' && esMesValido(x.corteTarjeta)
        ? x.corteTarjeta
        : calcularCorteTarjeta(movimientos, ahora),
  }
}

// v3 o v4 (forma de la v2.2 o anterior) → v4 normalizado.
function validarAlmacenV3oV4(
  x: Record<string, unknown>,
  ahora: Date,
): { almacen: AlmacenV4; avisos: string[]; origen: 'v3' | 'v4' } | null {
  if ((x.version !== 3 && x.version !== 4) || !esObjeto(x.config)) return null
  const c = contadoresVacios()
  const datos = validarDatosLista(x, ahora, c)
  if (!datos) return null
  const config = { ...almacenVacio().config, ...x.config } as AlmacenV4['config']
  delete (config as { modo?: unknown }).modo
  const v4 = { ...datos, version: x.version, config } as unknown as AlmacenV3 | AlmacenV4
  if (v4.version === 3) {
    return { almacen: migrarV3aV4(v4, ahora), avisos: avisosDe(c), origen: 'v3' }
  }
  return { almacen: v4, avisos: avisosDe(c), origen: 'v4' }
}

function fijoV5(f: Record<string, unknown>, ahora: Date): Fijo {
  const pagos = Array.isArray(f.pagos) ? (f.pagos as Record<string, unknown>[]) : []
  const dia =
    typeof f.dia === 'number' && Number.isInteger(f.dia) && f.dia >= 1 && f.dia <= 31
      ? f.dia
      : null
  // Un automático sin día válido no puede registrar nada: queda manual.
  const automatico = f.automatico === true && dia !== null
  return {
    ...(f as unknown as Fijo),
    pagos: pagos.map((p) => ({
      ...(p as unknown as Fijo['pagos'][number]),
      automatico: p.automatico === true,
    })),
    automatico,
    dia,
    // Un archivo sin "desde" válido nunca rellena el pasado: arranca en el mes actual.
    automaticoDesde:
      typeof f.automaticoDesde === 'string' && esMesValido(f.automaticoDesde)
        ? f.automaticoDesde
        : automatico
          ? mesActual(ahora)
          : null,
    omitidos: Array.isArray(f.omitidos)
      ? f.omitidos.filter((m): m is string => typeof m === 'string' && esMesValido(m))
      : [],
  }
}

function validarArchivoV5(
  x: Record<string, unknown>,
  ahora: Date,
): { archivo: AlmacenArchivo; avisos: string[] } | null {
  if (x.version !== 5 || !esObjeto(x.config) || !esObjeto(x.datos)) return null
  if (!Array.isArray(x.listas) || x.listas.length === 0 || typeof x.listaActiva !== 'string')
    return null
  const listas: Lista[] = []
  for (const l of x.listas as unknown[]) {
    if (
      !esObjeto(l) ||
      typeof l.id !== 'string' ||
      typeof l.nombre !== 'string' ||
      typeof l.icono !== 'string' ||
      typeof l.creadaEn !== 'string' ||
      listas.some((o) => o.id === l.id)
    ) {
      return null
    }
    listas.push({ id: l.id, nombre: l.nombre, icono: l.icono, creadaEn: l.creadaEn })
  }
  if (!listas.some((l) => l.id === x.listaActiva)) return null
  const c = contadoresVacios()
  const datos: Record<string, DatosLista> = {}
  for (const l of listas) {
    const crudo = x.datos[l.id]
    if (!esObjeto(crudo)) return null
    const d = validarDatosLista(crudo, ahora, c)
    if (!d) return null
    datos[l.id] = { ...d, fijos: d.fijos.map((f) => fijoV5(f, ahora)) }
  }
  const base = almacenVacio().config
  const modo =
    x.config.modo === 'simple' || x.config.modo === 'avanzada' ? x.config.modo : base.modo
  return {
    archivo: {
      version: VERSION_ALMACEN,
      listas,
      listaActiva: x.listaActiva,
      datos,
      config: { ...base, ...x.config, modo },
    },
    avisos: avisosDe(c),
  }
}

function resumenDe(a: AlmacenArchivo): ResumenImportacion {
  const r = { movimientos: 0, fijos: 0, deudas: 0, metas: 0 }
  for (const d of Object.values(a.datos)) {
    r.movimientos += d.movimientos.length
    r.fijos += d.fijos.length
    r.deudas += d.deudas.length
    r.metas += d.metas.length
  }
  return r
}

export function interpretarImportacion(texto: string, ahora: Date): Importacion {
  let x: unknown
  try {
    x = JSON.parse(texto)
  } catch {
    return { tipo: 'error', mensaje: 'El archivo no es un JSON válido' }
  }
  const ok = (
    archivo: AlmacenArchivo,
    origen: 'v1' | 'v2' | 'v3' | 'v4' | 'v5',
    avisos: string[],
  ): Importacion => ({ tipo: 'ok', archivo, origen, avisos, resumen: resumenDe(archivo) })
  if (esRespaldoV1(x)) {
    const avisos: string[] = []
    return ok(migrarV4aV5(migrarCompleto(x.datos, ahora, avisos), ahora), 'v1', avisos)
  }
  if (esAlmacenV2(x)) {
    const avisos: string[] = []
    const v4 = migrarV3aV4(migrarV2aV3(x, avisos), ahora)
    return ok(migrarV4aV5(v4, ahora), 'v2', avisos)
  }
  if (esObjeto(x)) {
    if (typeof x.version === 'number' && x.version > VERSION_ALMACEN) {
      return { tipo: 'error', mensaje: 'Este archivo es de una versión más nueva de la app' }
    }
    const v5 = validarArchivoV5(x, ahora)
    if (v5) return ok(v5.archivo, 'v5', v5.avisos)
    const r = validarAlmacenV3oV4(x, ahora)
    if (r) return ok(migrarV4aV5(r.almacen, ahora), r.origen, r.avisos)
  }
  return { tipo: 'error', mensaje: 'El archivo no tiene el formato de FinanzasCOP' }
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
