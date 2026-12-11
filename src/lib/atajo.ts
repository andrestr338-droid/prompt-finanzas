// Enlace de entrada de los atajos de iOS (spec §9): lee los parámetros de la URL y los convierte
// en una Interpretacion (la misma forma que produce la voz). Puro, sin React.
import { CATEGORIA_VARIOS } from './categorias'
import { esFechaValida, type Fecha } from './fechas'
import { extraerMonto, normalizar } from './numerales'
import { sugerirCategoria } from './sugerencias'
import type { Categoria, MetodoPago, Movimiento, Tarjeta } from './tipos'
// `voz` se importa solo por tipo: el intérprete (grande) se carga bajo demanda y se pasa a aplicarParametros.
import type { Interpretacion, interpretarFrase } from './voz'

import { CLAVES_ATAJO } from './atajoClaves'

export { CLAVES_ATAJO }

export type ParametrosAtajo = {
  add: 'gasto' | 'ingreso' | null
  voz: string | null
  monto: number | null
  desc: string
  metodo: MetodoPago | null
  tarjeta: string | null
  fecha: Fecha | null
  cat: string | null
  lista: string | null
  auto: boolean
}

type Contexto = { categorias: Categoria[]; tarjetas: Tarjeta[]; movimientos: Movimiento[]; hoy: Fecha }

const LARGO_DESCRIPCION = 60

// '8.700' → 8700, '8700,00' → 8700, '8,700.50' → 8700 (trunca decimales). Negativo, cero o ruido → null.
function leerMonto(texto: string | null): number | null {
  if (texto === null) return null
  const t = texto.trim()
  if (t === '' || !/^[\d.,\s$]+$/.test(t)) return null
  const decimal = /^(.*?)[.,](\d{1,2})$/.exec(t)
  const enteros = (decimal ? (decimal[1] ?? '') : t).replace(/\D/g, '')
  if (enteros === '') return null
  const monto = Number(enteros)
  return Number.isSafeInteger(monto) && monto > 0 ? monto : null
}

const texto = (valor: string | null): string | null => {
  const t = valor?.trim()
  return t ? t : null
}

export function leerParametros(params: URLSearchParams): ParametrosAtajo {
  const add = params.get('add')
  const metodo = params.get('metodo')
  const fecha = params.get('fecha')?.trim() ?? null
  const auto = params.get('auto')
  return {
    add: add === 'gasto' || add === 'ingreso' ? add : null,
    voz: texto(params.get('voz')),
    monto: leerMonto(params.get('monto')),
    desc: params.get('desc')?.trim() ?? '',
    metodo: metodo === 'tc' || metodo === 'efectivo' ? metodo : null,
    tarjeta: texto(params.get('tarjeta')),
    fecha: fecha !== null && esFechaValida(fecha) ? fecha : null,
    cat: texto(params.get('cat')),
    lista: texto(params.get('lista')),
    auto: auto === '1' || auto === 'true',
  }
}

// "Pegar del atajo" (app instalada): el atajo copia el enlace al portapapeles y la app lo lee aquí.
// (a) enlace o consulta con alguna clave del atajo → sus parámetros; (b) frase cruda con monto → voz;
// (c) lo demás → null. Toma la primera línea no vacía.
export function leerDesdeTexto(entrada: string): ParametrosAtajo | null {
  const linea = entrada
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l !== '')
  if (linea === undefined) return null
  const corte = linea.indexOf('?')
  const conClave = new RegExp(`(^|[?&])(${CLAVES_ATAJO.join('|')})=`).test(linea)
  if (/^(https?:|\/|\?)/i.test(linea) || conClave) {
    const consulta = corte === -1 ? '' : (linea.slice(corte + 1).split('#')[0] ?? '')
    const params = new URLSearchParams(consulta)
    return CLAVES_ATAJO.some((k) => params.has(k)) ? leerParametros(params) : null
  }
  if (extraerMonto(linea) === null) return null
  return { ...leerParametros(new URLSearchParams()), voz: linea, auto: true }
}

// Consulta para abrir /nuevo con estos parámetros (solo claves con valor). `lista` no viaja: la
// resuelve RedireccionAtajo al entrar por la raíz, no la hoja.
export function queryDeParametros(p: ParametrosAtajo): string {
  const q = new URLSearchParams()
  if (p.add !== null) q.set('add', p.add)
  if (p.voz !== null) q.set('voz', p.voz)
  if (p.monto !== null) q.set('monto', String(p.monto))
  if (p.desc !== '') q.set('desc', p.desc)
  if (p.metodo !== null) q.set('metodo', p.metodo)
  if (p.tarjeta !== null) q.set('tarjeta', p.tarjeta)
  if (p.fecha !== null) q.set('fecha', p.fecha)
  if (p.cat !== null) q.set('cat', p.cat)
  if (p.auto) q.set('auto', '1')
  return q.toString()
}

// Desde la hoja ya abierta (/nuevo o /gastos/nuevo) se reemplaza la entrada para que la pila no
// quede con una hoja vacía a la que volver; desde otra pantalla (Inicio) se apila.
export function destinoPegar(pathnameActual: string, query: string): { to: string; replace: boolean } {
  const enHoja = /\/nuevo\/?$/.test(pathnameActual)
  // En la hoja se conserva el prefijo (/gastos/nuevo) para no cambiar la pestaña de fondo.
  const ruta = enHoja ? pathnameActual.replace(/\/+$/, '') : '/nuevo'
  return { to: `${ruta}?${query}`, replace: enHoja }
}

export function aplicarParametros(
  p: ParametrosAtajo,
  ctx: Contexto,
  // Con `voz`, el llamador entrega el intérprete (import dinámico de lib/voz); sin él, `voz` se ignora.
  interpretar?: typeof interpretarFrase,
): { interpretacion: Interpretacion; avisos: string[] } {
  if (p.voz !== null && interpretar) return { interpretacion: interpretar(p.voz, ctx), avisos: [] }

  const avisos: string[] = []
  const tipo = p.add ?? 'gasto'
  const descripcion = p.desc.slice(0, LARGO_DESCRIPCION).trim()

  let metodoPago: MetodoPago = p.metodo ?? (p.tarjeta !== null ? 'tc' : 'efectivo')
  let tarjetaId: string | null = null
  if (tipo === 'ingreso') {
    metodoPago = 'efectivo'
  } else if (metodoPago === 'tc' && p.tarjeta !== null) {
    const buscada = normalizar(p.tarjeta)
    tarjetaId = ctx.tarjetas.find((t) => normalizar(t.nombre) === buscada)?.id ?? null
    if (tarjetaId === null) avisos.push(`No encontré la tarjeta "${p.tarjeta}": elige una`)
  }

  let categoriaId: string | null = null
  let categoria: Interpretacion['entendido']['categoria'] = 'ninguna'
  if (tipo === 'gasto') {
    const buscada = p.cat === null ? '' : normalizar(p.cat)
    const porNombre = buscada ? ctx.categorias.find((c) => normalizar(c.nombre) === buscada) : undefined
    const aprendida = porNombre ? null : sugerirCategoria(descripcion, ctx.movimientos)
    if (porNombre) {
      categoriaId = porNombre.id
      categoria = 'nombre'
    } else if (aprendida && ctx.categorias.some((c) => c.id === aprendida)) {
      categoriaId = aprendida
      categoria = 'aprendida'
    } else {
      categoriaId = CATEGORIA_VARIOS
    }
  }

  return {
    interpretacion: {
      tipo,
      monto: p.monto,
      descripcion,
      categoriaId,
      metodoPago,
      tarjetaId,
      fecha: p.fecha ?? ctx.hoy,
      entendido: { monto: p.monto !== null, categoria },
    },
    avisos,
  }
}
