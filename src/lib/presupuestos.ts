// Avisos de presupuesto por categoría (spec v2.1 §5.3): cruce de porcentajes, mensaje y poda.
import { formatCOP } from './dinero'
import { compararMes, nombreMes, sumarMeses } from './fechas'
import type { Mes } from './fechas'
import type { Almacen, Categoria, PorcentajeAviso } from './tipos'

// Porcentajes de `avisos` cruzados al subir (antes < límite <= despues) y aún no disparados, ascendente.
export function porcentajesCruzados(
  antes: number,
  despues: number,
  presupuesto: number,
  avisos: PorcentajeAviso[],
  yaDisparados: PorcentajeAviso[],
): PorcentajeAviso[] {
  if (presupuesto <= 0 || despues <= antes) return []
  return [...avisos]
    .sort((a, b) => a - b)
    .filter((p) => {
      const limite = (presupuesto * p) / 100
      return antes < limite && limite <= despues && !yaDisparados.includes(p)
    })
}

export function mensajeAviso(
  cat: Categoria,
  p: PorcentajeAviso,
  gastado: number,
  mes: Mes,
): { titulo: string; cuerpo: string } {
  const nombre = nombreMes(mes, { conAño: false }).toLowerCase()
  return {
    titulo: `${cat.nombre} al ${p} %`,
    cuerpo: `Llevas ${formatCOP(gastado)} de ${formatCOP(cat.presupuesto ?? 0)} en ${nombre}`,
  }
}

// Borra los meses anteriores a mesActual − 3; devuelve un objeto nuevo.
export function podarAvisosDisparados(
  x: Almacen['avisosDisparados'],
  mesActual: Mes,
): Almacen['avisosDisparados'] {
  const limite = sumarMeses(mesActual, -3)
  const salida: Almacen['avisosDisparados'] = {}
  for (const mes of Object.keys(x)) {
    const avisos = x[mes]
    if (avisos !== undefined && compararMes(mes, limite) >= 0) salida[mes] = avisos
  }
  return salida
}
