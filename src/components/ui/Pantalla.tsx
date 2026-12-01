import type { ReactNode } from 'react'

interface PantallaProps {
  titulo?: string
  cabecera?: ReactNode
  accion?: ReactNode
  children: ReactNode
}

export default function Pantalla({ titulo, cabecera, accion, children }: PantallaProps) {
  return (
    <div className="flex h-dvh flex-col">
      <header className="flex min-h-[44px] shrink-0 items-center justify-between gap-3 px-5 pb-3 pt-[max(16px,env(safe-area-inset-top))]">
        <div className="min-w-0 flex-1">
          {cabecera ?? <h1 className="truncate text-[22px] font-semibold text-text">{titulo}</h1>}
        </div>
        {accion ? <div className="shrink-0">{accion}</div> : null}
      </header>
      <main className="flex-1 overflow-y-auto px-5 pb-[calc(100px+env(safe-area-inset-bottom))]">
        {children}
      </main>
    </div>
  )
}
