import { useState } from 'react'
import {
  CATEGORIA_VARIOS,
  categoriaPorId,
  normalizarAvisos,
  validarCategoria,
  type DatosCategoria,
} from '../../lib/categorias'
import type { Categoria, ColorCategoria, PorcentajeAviso } from '../../lib/tipos'
import { useAlmacen } from '../../store/almacen'

export type ModoCategoria = 'nueva' | 'editar'

export interface FormCategoria {
  nombre: string
  icono: string
  color: ColorCategoria
  conPresupuesto: boolean
  presupuesto: number
  avisos: PorcentajeAviso[]
}

export interface UsoCategoria {
  movimientos: number
  fijos: number
}

export function formInicial(
  modo: ModoCategoria,
  categoria: Categoria | undefined,
  avisosPorDefecto: PorcentajeAviso[],
): FormCategoria {
  if (modo === 'editar' && categoria) {
    return {
      nombre: categoria.nombre,
      icono: categoria.icono,
      color: categoria.color,
      conPresupuesto: categoria.presupuesto !== null,
      presupuesto: categoria.presupuesto ?? 0,
      avisos: [...categoria.avisos],
    }
  }
  return {
    nombre: '',
    icono: 'receipt',
    color: 'gris',
    conPresupuesto: false,
    presupuesto: 0,
    avisos: [...avisosPorDefecto],
  }
}

export function aDatos(form: FormCategoria): DatosCategoria {
  return {
    nombre: form.nombre,
    icono: form.icono,
    color: form.color,
    presupuesto: form.conPresupuesto ? form.presupuesto : null,
    avisos: normalizarAvisos(form.avisos),
  }
}

export function calcularPuedeGuardar(error: string | null, form: FormCategoria): boolean {
  return error === null && (!form.conPresupuesto || form.presupuesto > 0)
}

const parte = (n: number, singular: string, plural: string): string =>
  n === 1 ? `1 ${singular}` : `${n} ${plural}`

// Frase de la confirmación de borrado: qué pasa con sus gastos y fijos.
export function fraseUso(uso: UsoCategoria): string {
  const { movimientos, fijos } = uso
  const total = movimientos + fijos
  if (total === 0) return 'No tiene gastos.'
  if (total === 1) return movimientos === 1 ? 'Su gasto pasará a Varios.' : 'Su fijo pasará a Varios.'
  const partes: string[] = []
  if (movimientos > 0) partes.push(parte(movimientos, 'gasto', 'gastos'))
  if (fijos > 0) partes.push(parte(fijos, 'fijo', 'fijos'))
  return `Sus ${partes.join(' y ')} pasarán a Varios.`
}

export function useFormularioCategoria(modo: ModoCategoria, id?: string) {
  const categorias = useAlmacen((s) => s.categorias)
  const avisosPorDefecto = useAlmacen((s) => s.config.avisosPorDefecto)
  const categoria = modo === 'editar' && id !== undefined ? categoriaPorId(categorias, id) : undefined
  const movimientos = useAlmacen((s) =>
    id === undefined ? 0 : s.movimientos.filter((m) => m.categoriaId === id).length,
  )
  const fijos = useAlmacen((s) => (id === undefined ? 0 : s.fijos.filter((f) => f.categoriaId === id).length))
  const [form, setForm] = useState<FormCategoria>(() => formInicial(modo, categoria, avisosPorDefecto))

  const esSistema = categoria?.sistema != null
  const esAhorro = categoria?.sistema === 'ahorro'
  const puedeEliminar = modo === 'editar' && categoria !== undefined && !esSistema && categoria.id !== CATEGORIA_VARIOS
  // Ahorro no lleva presupuesto: se fuerza apagado.
  const efectivo: FormCategoria = esAhorro ? { ...form, conPresupuesto: false } : form
  const error = validarCategoria(aDatos(efectivo), categorias, modo === 'editar' ? id : undefined)
  const puedeGuardar = calcularPuedeGuardar(error, efectivo)

  const set = (parcial: Partial<FormCategoria>) => setForm((f) => ({ ...f, ...parcial }))

  const guardar = (): boolean => {
    if (!puedeGuardar) return false
    const datos = aDatos(efectivo)
    if (modo === 'nueva') return useAlmacen.getState().agregarCategoria(datos)
    if (id === undefined) return false
    return useAlmacen.getState().editarCategoria(id, datos)
  }

  const eliminar = (): UsoCategoria | undefined => {
    if (!puedeEliminar || id === undefined) return undefined
    return useAlmacen.getState().eliminarCategoria(id)
  }

  return {
    form: efectivo,
    set,
    error,
    puedeGuardar,
    guardar,
    eliminar,
    uso: { movimientos, fijos },
    categoria,
    esSistema,
    esAhorro,
    puedeEliminar,
  }
}
