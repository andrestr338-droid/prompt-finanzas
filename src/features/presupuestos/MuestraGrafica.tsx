import { categoriasIniciales } from '../../lib/categorias'
import { datosGrafica } from '../../lib/selectores'
import type { Categoria } from '../../lib/tipos'
import { useTemaEfectivo } from '../../lib/useTema'
import { useAlmacen } from '../../store/almacen'
import GraficaPresupuestos from './GraficaPresupuestos'

// SOLO DESARROLLO (/_grafica): banco visual de la gráfica con el ejemplo de la spec §5.6.

function categoriasEjemplo(): Categoria[] {
  const iniciales = categoriasIniciales().map((c) =>
    c.id === 'casa' ? { ...c, presupuesto: 2_000_000 } : c,
  )
  const extra = (
    id: string,
    nombre: string,
    icono: string,
    color: Categoria['color'],
    presupuesto: number,
    orden: number,
  ): Categoria => ({
    id,
    nombre,
    icono,
    color,
    presupuesto,
    avisos: [80, 100],
    sistema: null,
    orden,
  })
  return [
    extra('comida', 'Comida', 'utensils', 'durazno', 700_000, -3),
    ...iniciales,
    extra('transporte', 'Transporte', 'car', 'azul', 200_000, 4),
    extra('salidas', 'Salidas', 'wine', 'rosa', 300_000, 5),
  ]
}

const GASTADO: Record<string, number> = {
  comida: 812_000,
  casa: 1_160_000,
  transporte: 184_000,
  salidas: 105_000,
  varios: 96_000,
  deuda: 1_400_000,
}

export default function MuestraGrafica() {
  const tema = useTemaEfectivo()
  const actualizarConfig = useAlmacen((s) => s.actualizarConfig)
  const categorias = categoriasEjemplo()
  const normal = datosGrafica(categorias, GASTADO, { incluirSinPresupuesto: false })
  const compacta = datosGrafica(categorias, GASTADO, { incluirSinPresupuesto: true })

  const alternar = () => {
    const siguiente = tema === 'oscuro' ? 'claro' : 'oscuro'
    document.documentElement.dataset.tema = siguiente
    actualizarConfig({ tema: siguiente })
  }

  return (
    <div className="min-h-screen bg-bg px-5 pb-10 pt-6 text-text">
      <button
        type="button"
        onClick={alternar}
        className="rounded-pill bg-pill px-4 py-2.5 text-[15px] font-semibold"
        data-prueba="alternar-tema"
      >
        Tema: {tema}
      </button>
      <section className="mt-6" data-prueba="normal">
        <GraficaPresupuestos columnas={normal} />
      </section>
      <section className="mt-8" data-prueba="compacta">
        <GraficaPresupuestos columnas={compacta} compacta />
      </section>
    </div>
  )
}
