// Red de seguridad local: si el dueño deja un respaldo JSON real en test/fixtures/real/ (ignorado por
// git), prueba que la migración v3 -> v4 no cambia las cifras de ningún mes anterior al corte.
import { describe, expect, it } from 'vitest'
import { compararMes } from './fechas'
import { interpretarImportacion } from './exportar'
import { gastadoPorCategoria, esItemTarjeta, totalesMes } from './selectores'
import type { Movimiento } from './tipos'

// Sin @types/node en el proyecto: se leen los respaldos con import.meta.glob de Vite (texto crudo).
const respaldos = import.meta.glob<string>('../../test/fixtures/real/*.json', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const archivos = Object.keys(respaldos).sort()

describe('migración con respaldo real (local)', () => {
  if (archivos.length === 0) {
    it.skip('sin respaldo real en test/fixtures/real/', () => {})
    return
  }

  for (const archivo of archivos) {
    it(archivo.split('/').pop() ?? archivo, () => {
      const texto = respaldos[archivo] ?? ''
      const r = interpretarImportacion(texto, new Date())
      expect(r.ok).toBe(true)
      if (!r.ok) return
      if (r.origen !== 'v3' && r.origen !== 'v4') return

      const crudo = JSON.parse(texto) as { movimientos: Movimiento[] }
      const antes = crudo.movimientos
      const v4 = r.almacen
      console.info(`[real] corteTarjeta=${v4.corteTarjeta} movimientos=${v4.movimientos.length}`)

      expect(v4.movimientos.length).toBe(antes.length)
      expect(v4.pagosTarjeta).toEqual([])

      const meses = [...new Set(antes.map((m) => m.mes))]
      for (const mes of meses) {
        if (compararMes(mes, v4.corteTarjeta) >= 0) continue
        const delMes = antes.filter((m) => m.mes === mes)
        const ingresos = delMes.filter((m) => m.tipo === 'ingreso').reduce((a, m) => a + m.monto, 0)
        const gastos = delMes
          .filter((m) => m.tipo === 'gasto' && !esItemTarjeta(m))
          .reduce((a, m) => a + m.monto, 0)
        expect(totalesMes(v4.movimientos, mes, v4.corteTarjeta)).toEqual({
          ingresos,
          gastos,
          saldo: ingresos - gastos,
        })
        expect(gastadoPorCategoria(v4.movimientos, mes, v4.categorias)).toEqual(
          gastadoPorCategoria(antes, mes, v4.categorias),
        )
      }
    })
  }
})
