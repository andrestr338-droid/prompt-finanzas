import { useCallback } from 'react'
import { useSearchParams } from 'react-router'
import { esMesValido, mesActual as calcularMesActual, type Mes } from '../lib/fechas'

// El mes visible vive en la URL (?mes=YYYY-MM); si falta o es inválido, es el mes actual.
export function parsearMes(param: string | null, mesHoy: Mes): Mes {
  return param !== null && esMesValido(param) ? param : mesHoy
}

export interface UsoMes {
  mes: Mes
  mesActual: Mes
  irA: (mes: Mes) => void
  conMes: (to: string) => string
}

export function useMes(): UsoMes {
  const [params, setParams] = useSearchParams()
  const mesActual = calcularMesActual()
  const mes = parsearMes(params.get('mes'), mesActual)

  const irA = useCallback(
    (destino: Mes) => {
      setParams(
        (previos) => {
          const nuevos = new URLSearchParams(previos)
          if (destino === mesActual) nuevos.delete('mes')
          else nuevos.set('mes', destino)
          return nuevos
        },
        { replace: true },
      )
    },
    [setParams, mesActual],
  )

  const conMes = useCallback(
    (to: string) => {
      if (mes === mesActual) return to
      const corte = to.indexOf('?')
      const ruta = corte === -1 ? to : to.slice(0, corte)
      const consulta = new URLSearchParams(corte === -1 ? '' : to.slice(corte + 1))
      consulta.set('mes', mes)
      return `${ruta}?${consulta.toString()}`
    },
    [mes, mesActual],
  )

  return { mes, mesActual, irA, conMes }
}

// URL con el mes cambiado, conservando ruta y el resto de la consulta. Sin `mes` si es el actual.
export function urlConMes(pathname: string, search: string, destino: Mes, mesHoy: Mes): string {
  const consulta = new URLSearchParams(search)
  if (destino === mesHoy) consulta.delete('mes')
  else consulta.set('mes', destino)
  const texto = consulta.toString()
  return texto === '' ? pathname : `${pathname}?${texto}`
}
