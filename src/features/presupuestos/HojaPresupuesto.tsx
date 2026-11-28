import { useEffect, useState } from 'react'
import { useMatches, useParams } from 'react-router'
import { BotonPeligro, BotonPrimario, CampoMonto, Hoja } from '../../components/ui'
import { esCategoriaPresupuesto, ETIQUETA_CATEGORIA } from '../../lib/categorias'
import { useCerrarHoja } from '../../routes/useCerrarHoja'
import { useAlmacen } from '../../store/almacen'
import { useToasts } from '../../store/toasts'

export default function HojaPresupuesto() {
  const matches = useMatches()
  const rutaPadre = matches[matches.length - 2]?.pathname ?? '/'
  const cerrar = useCerrarHoja(rutaPadre)
  const { categoria } = useParams()
  const valida = esCategoriaPresupuesto(categoria)
  const actual = useAlmacen((s) => s.presupuestos.find((p) => p.categoria === categoria))
  const [monto, setMonto] = useState(actual?.montoMensual ?? 0)

  useEffect(() => {
    if (!valida) cerrar()
  }, [valida, cerrar])

  if (!valida) return null

  const guardar = () => {
    useAlmacen.getState().fijarPresupuesto(categoria, monto)
    useToasts.getState().mostrar('Presupuesto guardado')
    cerrar()
  }
  const quitar = () => {
    useAlmacen.getState().fijarPresupuesto(categoria, 0)
    useToasts.getState().mostrar('Presupuesto quitado')
    cerrar()
  }

  return (
    <Hoja abierta onCerrar={cerrar} titulo={`Presupuesto de ${ETIQUETA_CATEGORIA[categoria]}`}>
      <div className="flex flex-col gap-4">
        <CampoMonto grande autoFocus valor={monto} onCambiar={setMonto} etiqueta="Monto mensual" />
        <p className="text-sm text-text-2">Mismo valor cada mes hasta que lo cambies</p>
        <BotonPrimario disabled={monto <= 0} onClick={guardar}>Guardar</BotonPrimario>
        {actual ? <BotonPeligro onClick={quitar}>Quitar presupuesto</BotonPeligro> : null}
      </div>
    </Hoja>
  )
}
