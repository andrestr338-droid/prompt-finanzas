import { Share, X } from '../../lib/iconos'
import { Tarjeta } from '../../components/ui'
import { useAlmacen } from '../../store/almacen'

function esIOSNavegador(): boolean {
  if (typeof navigator === 'undefined' || !/iphone|ipad|ipod/i.test(navigator.userAgent)) {
    return false
  }
  const standalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches
  return !standalone
}

export default function BannerInstalar() {
  const cerrado = useAlmacen((s) => s.config.bannerInstalarCerrado)
  const actualizarConfig = useAlmacen((s) => s.actualizarConfig)
  if (cerrado || !esIOSNavegador()) return null

  return (
    <div className="fixed inset-x-5 bottom-[calc(88px+env(safe-area-inset-bottom))] z-30">
      <Tarjeta className="flex items-center gap-3 !py-3">
        <Share size={20} strokeWidth={1.75} className="shrink-0 text-neon" />
        <div className="min-w-0 flex-1">
          <p className="text-base font-medium text-text">Instala esta app en tu iPhone</p>
          <p className="text-sm text-text-2">Toca Compartir y luego Añadir a pantalla de inicio</p>
        </div>
        <button
          type="button"
          aria-label="Cerrar"
          onClick={() => actualizarConfig({ bannerInstalarCerrado: true })}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-pill text-text-2"
        >
          <X size={20} strokeWidth={1.75} />
        </button>
      </Tarjeta>
    </div>
  )
}
