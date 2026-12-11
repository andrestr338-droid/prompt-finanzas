// Intérprete de frases dictadas (spec §10). Puro: convierte una frase en un movimiento propuesto;
// la UI siempre pide confirmar. Las 7 reglas se aplican en orden: monto, tipo, método, fecha,
// categoría, descripción (la 1 es normalizar).
import { CATEGORIA_VARIOS } from './categorias'
import { formatCOP } from './dinero'
import { type Fecha, sumarDias, ultimoDiaSemanaPasado } from './fechas'
import { extraerMonto, normalizar } from './numerales'
import { sugerirCategoria } from './sugerencias'
import type { Categoria, MetodoPago, Movimiento, Tarjeta } from './tipos'

export type Interpretacion = {
  tipo: 'gasto' | 'ingreso'
  monto: number | null
  descripcion: string
  categoriaId: string | null
  metodoPago: MetodoPago
  tarjetaId: string | null
  fecha: Fecha
  entendido: { monto: boolean; categoria: 'nombre' | 'aprendida' | 'ninguna' }
}

type Contexto = { categorias: Categoria[]; tarjetas: Tarjeta[]; movimientos: Movimiento[]; hoy: Fecha }

// Frases (listas de palabras ya normalizadas) de cada regla.
const VERBOS_INGRESO = ['ingreso', 'me pagaron', 'recibi', 'me entro', 'cobre'] // se quitan de la descripción
const SUSTANTIVOS_INGRESO = ['nomina', 'sueldo', 'ganancia'] // marcan ingreso pero describen: se conservan
const METODO_TC = ['tarjeta', 'con tc', 'credito']
const METODO_EFECTIVO = ['efectivo', 'nequi', 'debito', 'transferencia', 'cash']
const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']
const CONECTORES = new Set(['en', 'de', 'del', 'por', 'para', 'un', 'una', 'el', 'la', 'con', 'y', 'pesos', 'gasto', 'gaste', 'pague'])

const frase = (texto: string): string[] => texto.split(' ').filter(Boolean)

// Posición de la frase `buscada` como palabras completas dentro de `palabras`, o -1.
function indiceFrase(palabras: string[], buscada: string[]): number {
  for (let i = 0; i + buscada.length <= palabras.length; i++) {
    if (buscada.every((p, k) => palabras[i + k] === p)) return i
  }
  return -1
}

// Quita la primera aparición de `buscada`; devuelve si estaba.
function quitarFrase(palabras: string[], buscada: string[]): boolean {
  const i = indiceFrase(palabras, buscada)
  if (i < 0) return false
  palabras.splice(i, buscada.length)
  return true
}

const capitalizar = (t: string): string => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t)

export function interpretarFrase(texto: string, ctx: Contexto): Interpretacion {
  // 1. Normalizar.
  const norm = normalizar(texto)

  // 2. Monto: se quita del texto; el resto sigue como lista de palabras.
  const encontrado = extraerMonto(norm)
  const sinMonto = encontrado ? `${norm.slice(0, encontrado.desde)} ${norm.slice(encontrado.hasta)}` : norm
  const palabras = frase(sinMonto)

  // 3. Tipo (los verbos se quitan; nomina/sueldo/ganancia solo marcan el tipo).
  let esIngreso = false
  for (const v of VERBOS_INGRESO) if (quitarFrase(palabras, frase(v))) esIngreso = true
  for (const s of SUSTANTIVOS_INGRESO) if (indiceFrase(palabras, [s]) >= 0) esIngreso = true

  // 4. Método: nombre de tarjeta > palabra de efectivo > palabra de tarjeta; por defecto efectivo.
  let metodoPago: MetodoPago = 'efectivo'
  let tarjetaId: string | null = null
  const tarjeta = ctx.tarjetas.find((t) => indiceFrase(palabras, frase(normalizar(t.nombre))) >= 0 && normalizar(t.nombre) !== '')
  if (tarjeta) {
    quitarFrase(palabras, frase(normalizar(tarjeta.nombre)))
    metodoPago = 'tc'
    tarjetaId = tarjeta.id
  }
  let dijoEfectivo = false
  for (const m of METODO_EFECTIVO) if (quitarFrase(palabras, [m])) dijoEfectivo = true
  let dijoTc = false
  for (const m of METODO_TC) if (quitarFrase(palabras, frase(m))) dijoTc = true
  if (!tarjeta && dijoTc && !dijoEfectivo) metodoPago = 'tc'
  if (esIngreso) {
    metodoPago = 'efectivo'
    tarjetaId = null
  }

  // 5. Fecha: hoy | ayer | antier/anteayer | (el) <día de la semana> -> el último pasado; por defecto hoy.
  let fecha: Fecha = ctx.hoy
  if (quitarFrase(palabras, ['hoy'])) fecha = ctx.hoy
  else if (quitarFrase(palabras, ['ayer'])) fecha = sumarDias(ctx.hoy, -1)
  else if (quitarFrase(palabras, ['antier']) || quitarFrase(palabras, ['anteayer'])) fecha = sumarDias(ctx.hoy, -2)
  else {
    const dia = DIAS_SEMANA.findIndex((d) => indiceFrase(palabras, [d]) >= 0)
    if (dia >= 0) {
      quitarFrase(palabras, [DIAS_SEMANA[dia] ?? ''])
      fecha = ultimoDiaSemanaPasado(ctx.hoy, dia)
    }
  }

  // 6. Categoría (solo gastos): nombre exacto (el más largo gana) > aprendida > Varios.
  let categoriaPorNombre: Categoria | undefined
  for (const c of ctx.categorias) {
    const n = normalizar(c.nombre)
    if (n && indiceFrase(palabras, frase(n)) >= 0 && (!categoriaPorNombre || n.length > normalizar(categoriaPorNombre.nombre).length)) {
      categoriaPorNombre = c
    }
  }
  if (categoriaPorNombre) quitarFrase(palabras, frase(normalizar(categoriaPorNombre.nombre)))

  // 7. Descripción: lo que queda sin conectores, con la primera letra en mayúscula.
  const descripcion = capitalizar(palabras.filter((p) => !CONECTORES.has(p)).join(' '))

  let categoriaId: string | null = null
  let categoria: Interpretacion['entendido']['categoria'] = 'ninguna'
  if (!esIngreso) {
    const aprendida = categoriaPorNombre ? null : sugerirCategoria(descripcion, ctx.movimientos)
    if (categoriaPorNombre) {
      categoriaId = categoriaPorNombre.id
      categoria = 'nombre'
    } else if (aprendida && ctx.categorias.some((c) => c.id === aprendida)) {
      categoriaId = aprendida
      categoria = 'aprendida'
    } else {
      categoriaId = CATEGORIA_VARIOS
    }
  }

  return {
    tipo: esIngreso ? 'ingreso' : 'gasto',
    monto: encontrado ? encontrado.monto : null,
    descripcion,
    categoriaId,
    metodoPago,
    tarjetaId,
    fecha,
    entendido: { monto: encontrado !== null, categoria },
  }
}

// Texto de la franja de confirmación: 'Gasto de $ 40.000 en Comida · Almuerzo · Tarjeta'.
export function resumenInterpretacion(i: Interpretacion, categorias: Categoria[]): string {
  const cabecera = `${capitalizar(i.tipo)}${i.monto === null ? ' sin monto' : ` de ${formatCOP(i.monto)}`}`
  const categoria = i.categoriaId ? categorias.find((c) => c.id === i.categoriaId)?.nombre : undefined
  const partes = [categoria ? `${cabecera} en ${categoria}` : cabecera]
  if (i.descripcion) partes.push(i.descripcion)
  if (i.metodoPago === 'tc') partes.push('Tarjeta')
  return partes.join(' · ')
}
