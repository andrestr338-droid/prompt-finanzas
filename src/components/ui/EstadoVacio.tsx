import type { LucideIcon } from '../../lib/iconos'
import { BotonSecundario } from './Boton'

interface EstadoVacioProps {
  icono: LucideIcon
  titulo: string
  texto: string
  accion?: { etiqueta: string; onClick: () => void }
}

export default function EstadoVacio({ icono: Icono, titulo, texto, accion }: EstadoVacioProps) {
  return (
    <div className="flex flex-col items-center px-5 py-10 text-center">
      <Icono size={40} strokeWidth={1.75} className="text-text-3" />
      <h3 className="mt-4 text-base font-medium text-text">{titulo}</h3>
      <p className="mt-1 text-sm text-text-2">{texto}</p>
      {accion ? (
        <div className="mt-5 w-full max-w-[240px]">
          <BotonSecundario onClick={accion.onClick}>{accion.etiqueta}</BotonSecundario>
        </div>
      ) : null}
    </div>
  )
}
