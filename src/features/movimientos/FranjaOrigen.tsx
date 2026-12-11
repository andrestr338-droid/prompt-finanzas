import { Info, Mic } from '../../lib/iconos'

// Franja sobre el formulario: de dónde viene lo prellenado ("Llegó del atajo", "Entendí: «…»")
// o lo que se está escuchando. El usuario siempre confirma.
export default function FranjaOrigen({ texto, escuchando = false }: { texto: string; escuchando?: boolean }) {
  const Icono = escuchando ? Mic : Info
  return (
    <p role="status" className="flex items-start gap-2 rounded-md2 bg-card-2 px-4 py-3 text-sm text-text-2">
      <Icono size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" />
      <span>{texto}</span>
    </p>
  )
}
