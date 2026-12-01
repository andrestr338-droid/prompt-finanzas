import { Tarjeta } from '../../components/ui'

const ALTOS = [120, 100, 140]

export default function EsqueletoGraficas() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {ALTOS.map((alto) => (
        <Tarjeta key={alto}>
          <div className="mb-3 h-4 w-1/2 animate-pulse rounded-md2 bg-card-2" />
          <div className="animate-pulse rounded-md2 bg-card-2" style={{ height: alto }} />
        </Tarjeta>
      ))}
    </div>
  )
}
