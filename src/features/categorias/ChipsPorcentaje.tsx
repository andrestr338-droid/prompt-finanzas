import { Chip } from '../../components/ui'
import { PORCENTAJES_AVISO, type PorcentajeAviso } from '../../lib/tipos'
import { normalizarAvisos } from '../../lib/categorias'

interface ChipsPorcentajeProps {
  valor: PorcentajeAviso[]
  onCambiar: (avisos: PorcentajeAviso[]) => void
  etiqueta?: string
}

// Multi-selección de porcentajes de aviso; el resultado sale ordenado y sin repetidos.
export default function ChipsPorcentaje({ valor, onCambiar, etiqueta = 'Porcentajes de aviso' }: ChipsPorcentajeProps) {
  const alternar = (p: PorcentajeAviso) =>
    onCambiar(normalizarAvisos(valor.includes(p) ? valor.filter((x) => x !== p) : [...valor, p]))
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={etiqueta}>
      {PORCENTAJES_AVISO.map((p) => (
        <Chip key={p} variante="lleno" seleccionado={valor.includes(p)} onClick={() => alternar(p)}>
          {p} %
        </Chip>
      ))}
    </div>
  )
}
