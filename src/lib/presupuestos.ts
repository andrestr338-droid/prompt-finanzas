// Presupuestos por categoría (spec §5): estado, cruce de umbrales y mensaje.
import { ETIQUETA_CATEGORIA } from './categorias'
import { nombreMes } from './fechas'
import type { Mes } from './fechas'
import type { CategoriaPresupuesto, Presupuesto } from './tipos'

export type Umbral = 80 | 100

const UMBRALES: readonly Umbral[] = [100, 80]

export function estadoPresupuesto(
  p: Presupuesto,
  gastado: number,
): { pct: number; alerta: boolean } {
  const pct = p.montoMensual > 0 ? Math.round((gastado / p.montoMensual) * 100) : 0
  return { pct, alerta: pct >= 80 }
}

// El mayor umbral cruzado al subir: antes < umbral% <= despues.
export function cruceUmbral(antes: number, despues: number, montoMensual: number): Umbral | null {
  if (montoMensual <= 0 || despues <= antes) return null
  for (const umbral of UMBRALES) {
    const limite = (montoMensual * umbral) / 100
    if (antes < limite && limite <= despues) return umbral
  }
  return null
}

export function mensajeUmbral(categoria: CategoriaPresupuesto, pct: number, mes: Mes): string {
  const nombre = nombreMes(mes, { conAño: false }).toLowerCase()
  return `${ETIQUETA_CATEGORIA[categoria]}: llevas el ${pct} % del presupuesto de ${nombre}`
}
