// Exportar (JSON y CSV) e importar (v2 y respaldo v1). Funciones puras salvo compartirODescargar.
import { hoy } from './fechas'
import { esRespaldoV1, migrarDesdeV1 } from './migracion'
import { esItemTarjeta } from './selectores'
import { type Almacen, VERSION_ALMACEN } from './tipos'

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
  | { ok: true; almacen: Almacen; origen: 'v2' | 'v1'; resumen: ResumenImportacion }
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
      m.categoria ?? '',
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
  'presupuestos',
] as const

// Forma mínima: arrays presentes, config objeto, elementos con id (o categoría+monto en presupuestos).
function validarAlmacenV2(x: Record<string, unknown>): Almacen | null {
  if (x.version !== VERSION_ALMACEN || !esObjeto(x.config)) return null
  for (const clave of MIEMBROS_ARRAY) {
    const lista = x[clave]
    if (!Array.isArray(lista)) return null
    const valido = lista.every((e) =>
      clave === 'presupuestos'
        ? esObjeto(e) && typeof e.categoria === 'string' && typeof e.montoMensual === 'number'
        : esObjeto(e) && typeof e.id === 'string',
    )
    if (!valido) return null
  }
  const resto = { ...x }
  delete resto.exportadoEn
  return resto as unknown as Almacen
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
    const almacen = migrarDesdeV1(x.datos, ahora)
    return { ok: true, origen: 'v1', almacen, resumen: resumenDe(almacen) }
  }
  if (esObjeto(x)) {
    if (typeof x.version === 'number' && x.version > VERSION_ALMACEN) {
      return { ok: false, error: 'Este archivo es de una versión más nueva de la app' }
    }
    const almacen = validarAlmacenV2(x)
    if (almacen) return { ok: true, origen: 'v2', almacen, resumen: resumenDe(almacen) }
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
