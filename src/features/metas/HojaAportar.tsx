import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import { BotonPrimario, CampoFecha, CampoMonto, Hoja } from '../../components/ui'
import { esFechaValida, hoy } from '../../lib/fechas'
import { useCerrarHoja } from '../../routes/useCerrarHoja'
import { useAlmacen } from '../../store/almacen'
import { useToasts } from '../../store/toasts'

export default function HojaAportar() {
  const cerrarHoja = useCerrarHoja('/metas')
  const cerrada = useRef(false)
  const cerrar = useCallback(() => {
    if (cerrada.current) return
    cerrada.current = true
    cerrarHoja()
  }, [cerrarHoja])
  const { id } = useParams()
  const meta = useAlmacen((s) => s.metas.find((m) => m.id === id))
  const [monto, setMonto] = useState(0)
  const [fecha, setFecha] = useState(hoy())

  useEffect(() => {
    if (meta === undefined) cerrar()
  }, [meta, cerrar])

  if (!meta) return null

  const valido = monto > 0 && esFechaValida(fecha)

  const guardar = () => {
    if (!valido) return
    const mov = useAlmacen.getState().aportarAMeta(meta.id, monto, fecha)
    if (!mov) return // falló: el toast ya avisó
    useToasts.getState().mostrar('Aporte guardado')
    cerrar()
  }

  return (
    <Hoja abierta onCerrar={cerrar} titulo={`Aportar a ${meta.nombre}`}>
      <div className="flex flex-col gap-4">
        <CampoMonto grande autoFocus valor={monto} onCambiar={setMonto} etiqueta="Monto" />
        <CampoFecha etiqueta="Fecha" valor={fecha} onCambiar={setFecha} />
        <BotonPrimario disabled={!valido} onClick={guardar}>
          Guardar aporte
        </BotonPrimario>
      </div>
    </Hoja>
  )
}
