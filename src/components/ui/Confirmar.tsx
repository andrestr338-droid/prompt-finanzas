import Hoja from './Hoja'
import { BotonPeligro, BotonPrimario, BotonSecundario } from './Boton'

interface ConfirmarProps {
  abierta: boolean
  titulo: string
  texto?: string
  etiquetaConfirmar?: string
  peligro?: boolean
  onConfirmar: () => void
  onCancelar: () => void
}

export default function Confirmar({
  abierta,
  titulo,
  texto,
  etiquetaConfirmar,
  peligro,
  onConfirmar,
  onCancelar,
}: ConfirmarProps) {
  const etiqueta = etiquetaConfirmar ?? 'Confirmar'
  return (
    <Hoja abierta={abierta} onCerrar={onCancelar} titulo={titulo}>
      {texto ? <p className="mb-5 text-sm text-text-2">{texto}</p> : null}
      <div className="flex flex-col gap-3">
        {peligro ? (
          <BotonPeligro onClick={onConfirmar}>{etiqueta}</BotonPeligro>
        ) : (
          <BotonPrimario onClick={onConfirmar}>{etiqueta}</BotonPrimario>
        )}
        <BotonSecundario onClick={onCancelar}>Cancelar</BotonSecundario>
      </div>
    </Hoja>
  )
}
