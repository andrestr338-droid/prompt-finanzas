import Ola from './Ola'

export interface TarroProps {
  alturaTarro: number // 0–1, relativo al área de la gráfica
  alturaAgua: number // 0–1, relativo al tarro
  excedido: boolean
  alerta: boolean // sin efecto en el tarro: solo el porcentaje del caption se pone rojo
  sinPresupuesto: boolean
}

// Tarro de vidrio (tema oscuro): el tarro es el presupuesto y el agua lo gastado.
// Sin backdrop-filter (DESIGN.md §2): va dentro de contenido con scroll.
export default function Tarro({
  alturaTarro,
  alturaAgua,
  excedido,
  sinPresupuesto,
}: TarroProps) {
  const borde = sinPresupuesto
    ? 'border-dashed border-line bg-transparent'
    : `tarro border-glass-line bg-glass${excedido ? ' tarro-excedido' : ''}`
  const agua = sinPresupuesto
    ? 'bg-card-2'
    : excedido
      ? 'agua-roja shadow-glow-agua-alert'
      : 'agua-lima shadow-glow-agua'

  return (
    <div
      className={`relative w-full overflow-hidden rounded-lg2 border-[1.5px] ${borde}`}
      style={{ height: `${alturaTarro * 100}%` }}
    >
      {!sinPresupuesto && (
        <div
          aria-hidden="true"
          className="tarro-reflejo absolute bottom-2 left-1.5 top-2 w-[3px] rounded-pill"
        />
      )}
      <div
        aria-hidden="true"
        className={`absolute bottom-0 left-0 right-0 transition-[height] duration-[400ms] ${agua}`}
        style={{ height: `${alturaAgua * 100}%` }}
      >
        {!sinPresupuesto && alturaAgua > 0 && (
          <>
            <Ola
              className={`ola absolute left-0 top-[-9px] h-3 w-[200%] ${excedido ? 'text-agua-alert' : 'text-agua'}`}
            />
            <Ola
              className={`ola ola-b absolute left-0 top-[-6px] h-3 w-[200%] ${excedido ? 'text-agua-alert-2' : 'text-agua-2'}`}
            />
            <div className="agua-brillo absolute left-[10%] right-[10%] top-[3px] h-px rounded-pill" />
          </>
        )}
      </div>
      {excedido && !sinPresupuesto && (
        <div aria-hidden="true" className="derrame absolute left-0 right-0 top-0 h-[10px]" />
      )}
    </div>
  )
}
