// Estado del formulario de movimiento: funciones puras + un hook pequeño.
// aDatos valida con las mismas reglas que lib/acciones.ts para deshabilitar Guardar.
import { useCallback, useState } from 'react'
import type { DatosMovimiento } from '../../lib/acciones'
import { CATEGORIA_VARIOS, categoriaPorId } from '../../lib/categorias'
import { esMontoValido } from '../../lib/dinero'
import { esFechaValida, esMesValido, mesDe, sumarMeses } from '../../lib/fechas'
import type { Fecha, Mes } from '../../lib/fechas'
import type { Interpretacion } from '../../lib/voz'
import type { Categoria, MetodoPago, Movimiento, Tarjeta } from '../../lib/tipos'

export type TipoMovimiento = 'gasto' | 'ingreso'

export type Form = {
  tipo: TipoMovimiento
  monto: number
  categoriaId: string
  descripcion: string
  fecha: Fecha
  mes: Mes
  mesManual: boolean
  metodoPago: MetodoPago
  tarjetaId: string | null
  // null: ingreso existente sin tipo elegido (p. ej. migrado de la v1); se conserva al guardar.
  tipoIngreso: 'fijo' | 'variable' | null
  fuente: string
}

// Si el usuario está viendo octubre y agrega, el gasto es de octubre.
export function formInicial(tipo: TipoMovimiento, hoyFecha: Fecha, mesSeleccionado: Mes): Form {
  return {
    tipo,
    monto: 0,
    categoriaId: CATEGORIA_VARIOS,
    descripcion: '',
    fecha: hoyFecha,
    mes: mesSeleccionado,
    mesManual: mesSeleccionado !== mesDe(hoyFecha),
    metodoPago: 'efectivo',
    tarjetaId: null,
    tipoIngreso: 'variable',
    fuente: '',
  }
}

export function formDesdeMovimiento(m: Movimiento): Form {
  return {
    tipo: m.tipo,
    monto: m.monto,
    categoriaId: m.categoriaId ?? CATEGORIA_VARIOS,
    descripcion: m.descripcion,
    fecha: m.fecha,
    mes: m.mes,
    mesManual: m.mes !== mesDe(m.fecha),
    metodoPago: m.metodoPago,
    tarjetaId: m.tarjetaId,
    tipoIngreso: m.tipoIngreso,
    fuente: m.fuente ?? '',
  }
}

// Formulario inicial a partir de una frase dictada o de un enlace de atajo (el usuario confirma).
export function formDesdeInterpretacion(i: Interpretacion, mesSeleccionado: Mes): Form {
  return {
    ...formInicial(i.tipo, i.fecha, mesSeleccionado),
    monto: i.monto ?? 0,
    categoriaId: i.categoriaId ?? CATEGORIA_VARIOS,
    descripcion: i.descripcion,
    metodoPago: i.metodoPago,
    tarjetaId: i.tarjetaId,
  }
}

// Un toque: mes de la fecha ⇄ mes anterior.
export function alternarMesAnterior(f: Form): Form {
  const base = mesDe(f.fecha)
  const mes = f.mes === base ? sumarMeses(base, -1) : base
  return { ...f, mes, mesManual: true }
}

export function alCambiarFecha(f: Form, fecha: Fecha): Form {
  return { ...f, fecha, mes: f.mesManual ? f.mes : mesDe(fecha) }
}

export function aDatos(
  f: Form,
  tarjetas: Tarjeta[],
  categorias: Categoria[],
): DatosMovimiento | { error: string } {
  if (!esMontoValido(f.monto)) return { error: 'Escribe un monto mayor que 0' }
  if (!esFechaValida(f.fecha)) return { error: 'La fecha no es válida' }
  if (!esMesValido(f.mes)) return { error: 'El mes no es válido' }
  const comun = { monto: f.monto, descripcion: f.descripcion.trim(), fecha: f.fecha, mes: f.mes }
  if (f.tipo === 'ingreso') {
    return {
      ...comun,
      tipo: 'ingreso',
      categoriaId: null,
      metodoPago: 'efectivo',
      tarjetaId: null,
      tipoIngreso: f.tipoIngreso,
      fuente: f.fuente.trim() === '' ? null : f.fuente.trim(),
    }
  }
  if (categoriaPorId(categorias, f.categoriaId) === undefined)
    return { error: 'Elige una categoría válida' }
  if (f.metodoPago === 'tc' && !tarjetas.some((t) => t.id === f.tarjetaId)) {
    return { error: 'Elige una tarjeta registrada' }
  }
  return {
    ...comun,
    tipo: 'gasto',
    categoriaId: f.categoriaId,
    metodoPago: f.metodoPago,
    tarjetaId: f.metodoPago === 'tc' ? f.tarjetaId : null,
    tipoIngreso: null,
    fuente: null,
  }
}

export function esError(r: DatosMovimiento | { error: string }): r is { error: string } {
  return 'error' in r
}

export interface UsoFormulario {
  form: Form
  cambiar: (cambios: Partial<Form>) => void
  alternarMes: () => void
  cambiarFecha: (fecha: Fecha) => void
  elegirMes: (mes: Mes) => void
  reemplazar: (f: Form) => void
}

export function useFormularioMovimiento(inicial: Form | (() => Form)): UsoFormulario {
  const [form, setForm] = useState<Form>(inicial)
  const cambiar = useCallback((c: Partial<Form>) => setForm((f) => ({ ...f, ...c })), [])
  const alternarMes = useCallback(() => setForm(alternarMesAnterior), [])
  const cambiarFecha = useCallback((fecha: Fecha) => setForm((f) => alCambiarFecha(f, fecha)), [])
  const elegirMes = useCallback((mes: Mes) => setForm((f) => ({ ...f, mes, mesManual: true })), [])
  const reemplazar = useCallback((f: Form) => setForm(f), [])
  return { form, cambiar, alternarMes, cambiarFecha, elegirMes, reemplazar }
}
