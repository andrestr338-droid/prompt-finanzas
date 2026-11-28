import { useEffect, type ReactNode } from 'react'

interface HojaProps {
  abierta: boolean
  onCerrar: () => void
  titulo?: string
  children: ReactNode
}

export default function Hoja({ abierta, onCerrar, titulo, children }: HojaProps) {
  useEffect(() => {
    if (!abierta) return
    const previo = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar()
    }
    document.addEventListener('keydown', alTeclear)
    return () => {
      document.body.style.overflow = previo
      document.removeEventListener('keydown', alTeclear)
    }
  }, [abierta, onCerrar])

  if (!abierta) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end">
      <div
        className="fondo-hoja absolute inset-0 animate-fade-in"
        onClick={onCerrar}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className="relative flex max-h-[92dvh] w-full animate-slide-up flex-col rounded-t-xl2 bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_32px_var(--sombra-hoja)]"
      >
        <div className="mx-auto mb-1 mt-3 h-1 w-9 shrink-0 rounded-pill bg-line" />
        {titulo ? (
          <h2 className="shrink-0 px-5 pb-2 pt-2 text-[22px] font-semibold text-text">{titulo}</h2>
        ) : null}
        <div className="overflow-y-auto px-5 pb-5 pt-2">{children}</div>
      </div>
    </div>
  )
}
