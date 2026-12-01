import { createElement } from 'react'
import { useNavigate } from 'react-router'
import { iconoCategoria } from '../../lib/iconos'
import { useAvisos } from '../../store/avisos'
import { useMes } from '../../routes/useMes'

export default function AvisoFlotante() {
  const aviso = useAvisos((s) => s.actual)
  const navigate = useNavigate()
  const { conMes } = useMes()

  if (!aviso) return null
  const categoriaId = aviso.categoriaId

  function abrir() {
    const [ruta = '/gastos', consulta = ''] = conMes('/gastos').split('?')
    const params = new URLSearchParams(consulta)
    params.set('cat', categoriaId)
    useAvisos.getState().cerrar()
    void navigate(`${ruta}?${params.toString()}`)
  }

  return (
    <div
      role="status"
      style={{ top: 'max(12px, env(safe-area-inset-top))' }}
      className="fixed left-3 right-3 z-[60] animate-slide-down"
    >
      <button
        type="button"
        onClick={abrir}
        className="flex w-full items-center gap-3 rounded-lg2 border border-line bg-card p-3 text-left shadow-[0_8px_32px_var(--sombra-hoja)]"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm2 bg-neon text-neon-ink">
          {createElement(iconoCategoria(aviso.icono), { size: 18, strokeWidth: 1.75 })}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-text">{aviso.titulo}</span>
          <span className="block truncate text-[13px] font-normal text-text-2">{aviso.cuerpo}</span>
        </span>
      </button>
    </div>
  )
}
