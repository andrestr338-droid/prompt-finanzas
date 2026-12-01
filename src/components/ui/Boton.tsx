import type { ButtonHTMLAttributes } from 'react'

type BotonProps = ButtonHTMLAttributes<HTMLButtonElement> & { cargando?: boolean }

const base =
  'flex h-[52px] w-full items-center justify-center rounded-md2 px-5 text-base font-medium transition duration-150 active:scale-[0.97] disabled:opacity-50 disabled:active:scale-100'

function Boton({
  cargando,
  disabled,
  className = '',
  children,
  variante,
  ...resto
}: BotonProps & { variante: string }) {
  return (
    <button
      type="button"
      {...resto}
      disabled={disabled || cargando}
      aria-busy={cargando || undefined}
      className={`${base} ${variante} ${className}`}
    >
      {cargando ? (
        <span className="h-5 w-5 animate-spin rounded-pill border-2 border-current border-t-transparent" />
      ) : (
        children
      )}
    </button>
  )
}

export function BotonPrimario(props: BotonProps) {
  return <Boton {...props} variante="bg-neon text-neon-ink" />
}

export function BotonSecundario(props: BotonProps) {
  return <Boton {...props} variante="bg-card-2 text-text" />
}

export function BotonPeligro(props: BotonProps) {
  return <Boton {...props} variante="bg-transparent text-alert" />
}
