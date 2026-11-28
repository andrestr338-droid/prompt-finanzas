import type { ReactNode } from 'react'

interface TarjetaVidrioProps {
  children: ReactNode
  className?: string
}

// Superficie de vidrio 1 de 3 (DESIGN.md §2): solo la tarjeta del saldo.
export default function TarjetaVidrio({ children, className = '' }: TarjetaVidrioProps) {
  return <div className={`vidrio rounded-xl2 p-5 ${className}`}>{children}</div>
}
