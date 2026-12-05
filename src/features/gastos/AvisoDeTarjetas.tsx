import { Link } from 'react-router'
import { CreditCard } from '../../lib/iconos'
import type { TextoAviso } from './avisoTarjetas'

export default function AvisoTarjetas({
  aviso,
  to,
  className = '',
}: {
  aviso: TextoAviso
  to?: string
  className?: string
}) {
  if (!aviso) return null
  const color = aviso.tono === 'alerta' ? 'text-alert' : 'text-text-2'
  const contenido = (
    <p className={`flex items-center justify-center gap-1.5 text-[13px] ${color}`}>
      <CreditCard size={16} strokeWidth={1.75} aria-hidden="true" />
      {aviso.texto}
    </p>
  )
  if (!to) return <div className={className}>{contenido}</div>
  return (
    <Link to={to} className={`flex min-h-[44px] items-center justify-center ${className}`}>
      {contenido}
    </Link>
  )
}
