// Enlace de entrada de los atajos de iOS (spec §9): lee los parámetros de la URL y los convierte
// en una Interpretacion (la misma forma que produce la voz). Puro, sin React.
import { CATEGORIA_VARIOS } from './categorias'
import { esFechaValida, type Fecha } from './fechas'
import { normalizar } from './numerales'
import { sugerirCategoria } from './sugerencias'
import type { Categoria, MetodoPago, Movimiento, Tarjeta } from './tipos'
// `voz` se importa solo por tipo: el intérprete (grande) se carga bajo demanda y se pasa a aplicarParametros.
import type { Interpretacion, interpretarFrase } from './voz'

export { CLAVES_ATAJO } from './atajoClaves'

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
