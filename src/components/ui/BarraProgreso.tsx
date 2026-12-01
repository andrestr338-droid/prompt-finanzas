interface BarraProgresoProps {
  pct: number
  alerta?: boolean
}

export default function BarraProgreso({ pct, alerta }: BarraProgresoProps) {
  const ancho = Math.min(100, Math.max(0, Number.isFinite(pct) ? pct : 0))
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(ancho)}
      className="h-2 w-full overflow-hidden rounded-pill bg-card-2"
    >
      <div
        className={`h-full rounded-pill transition-[width] duration-200 ${alerta ? 'bg-alert' : 'bg-neon'}`}
        style={{ width: `${ancho}%` }}
      />
    </div>
  )
}
