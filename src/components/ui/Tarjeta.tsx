import type { ReactNode } from 'react'

interface TarjetaProps {
  children: ReactNode
  className?: string
  onClick?: () => void
}

export default function Tarjeta({ children, className = '', onClick }: TarjetaProps) {
  const base = `rounded-lg2 bg-card p-4 ${className}`
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${base} block w-full text-left transition duration-150 active:scale-[0.97]`}
      >
        {children}
      </button>
    )
  }
  return <div className={base}>{children}</div>
}
