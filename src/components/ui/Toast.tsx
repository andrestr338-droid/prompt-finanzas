import { useToasts } from '../../store/toasts'

export default function Toast() {
  const actual = useToasts((s) => s.actual)
  if (!actual) return null
  const alerta = actual.tipo === 'alerta'
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(88px+env(safe-area-inset-bottom))] z-[60] flex justify-center px-5">
      <div
        key={actual.id}
        role="status"
        className={`animate-fade-in rounded-pill border bg-card-2 px-5 py-3 text-sm font-medium text-text ${
          alerta ? 'border-alert' : 'border-card-2'
        }`}
      >
        {actual.mensaje}
      </div>
    </div>
  )
}
