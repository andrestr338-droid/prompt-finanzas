import { Link } from 'react-router'
import { useToasts } from '../../store/toasts'

export default function Toast() {
  const actual = useToasts((s) => s.actual)
  const cerrar = () => useToasts.getState().cerrar()
  if (!actual) return null
  const alerta = actual.tipo === 'alerta'
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(88px+env(safe-area-inset-bottom))] z-[60] flex justify-center px-5">
      <div
        key={actual.id}
        role="status"
        className={`animate-fade-in flex items-center gap-3 rounded-pill border bg-card-2 px-5 py-3 text-sm font-medium text-text ${
          alerta ? 'border-alert' : 'border-card-2'
        }`}
      >
        {actual.mensaje}
        {actual.accion ? (
          <Link
            to={actual.accion.to}
            onClick={cerrar}
            className="pointer-events-auto -my-3 -mr-3 flex min-h-[44px] min-w-[44px] items-center justify-center px-3 font-semibold text-neon"
          >
            {actual.accion.texto}
          </Link>
        ) : null}
      </div>
    </div>
  )
}
