import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import {
  BotonPeligro,
  BotonPrimario,
  CampoTexto,
  Confirmar,
  Hoja,
  SelectorIcono,
} from '../../components/ui'
import {
  LARGO_MAX_NOMBRE_LISTA,
  fraseEliminarLista,
  nombreListaValido,
  razonNoEliminar,
} from '../../lib/listas'
import { useCerrarHoja } from '../../routes/useCerrarHoja'
import { useAlmacen } from '../../store/almacen'
import { useToasts } from '../../store/toasts'

interface FormularioProps {
  id: string | undefined
  onCerrar: () => void
}

function FormularioLista({ id, onCerrar }: FormularioProps) {
  const lista = useAlmacen((s) => s.listas.find((l) => l.id === id))
  const totalListas = useAlmacen((s) => s.listas.length)
  const esActiva = useAlmacen((s) => s.listaActiva === id)
  const datos = useAlmacen((s) =>
    id !== undefined && id !== s.listaActiva ? s.otrasListas[id] : s,
  )
  const [nombre, setNombre] = useState(lista?.nombre ?? '')
  const [icono, setIcono] = useState(lista?.icono ?? 'user')
  const [confirmando, setConfirmando] = useState(false)

  const alGuardar = () => {
    // Si falla (nombre repetido) el almacén ya avisó con un toast.
    if (id === undefined) {
      if (useAlmacen.getState().crearLista({ nombre, icono }) === undefined) return
    } else if (!useAlmacen.getState().editarLista(id, { nombre, icono })) return
    useToasts.getState().mostrar('Lista guardada')
    onCerrar()
  }

  const alEliminar = () => {
    setConfirmando(false)
    if (id === undefined || !useAlmacen.getState().eliminarLista(id)) return
    useToasts.getState().mostrar('Lista eliminada')
    onCerrar()
  }

  const razon = id === undefined ? null : razonNoEliminar(totalListas, esActiva)
  const uso = {
    movimientos: datos?.movimientos.length ?? 0,
    fijos: datos?.fijos.length ?? 0,
    deudas: datos?.deudas.length ?? 0,
    metas: datos?.metas.length ?? 0,
  }

  return (
    <div className="flex flex-col gap-4">
      <CampoTexto
        etiqueta="Nombre"
        value={nombre}
        maxLength={LARGO_MAX_NOMBRE_LISTA}
        autoFocus
        placeholder="Personal, Negocio…"
        onChange={(e) => setNombre(e.target.value)}
      />
      <div>
        <span className="mb-2 block text-sm text-text-2">Icono</span>
        <SelectorIcono valor={icono} onCambiar={setIcono} />
      </div>
      <BotonPrimario disabled={!nombreListaValido(nombre)} onClick={alGuardar}>
        Guardar
      </BotonPrimario>
      {id !== undefined ? (
        <>
          <BotonPeligro disabled={razon !== null} onClick={() => setConfirmando(true)}>
            Eliminar lista
          </BotonPeligro>
          {razon !== null ? <p className="-mt-2 text-center text-sm text-text-2">{razon}</p> : null}
          <Confirmar
            abierta={confirmando}
            titulo={`¿Eliminar '${lista?.nombre ?? nombre.trim()}'?`}
            texto={fraseEliminarLista(uso)}
            etiquetaConfirmar="Eliminar"
            peligro
            onConfirmar={alEliminar}
            onCancelar={() => setConfirmando(false)}
          />
        </>
      ) : null}
    </div>
  )
}

export default function HojaLista({ modo }: { modo: 'nueva' | 'editar' }) {
  const cerrarHoja = useCerrarHoja('/listas')
  const cerrada = useRef(false)
  const cerrar = useCallback(() => {
    if (cerrada.current) return
    cerrada.current = true
    cerrarHoja()
  }, [cerrarHoja])
  const { id } = useParams()
  const lista = useAlmacen((s) =>
    modo === 'editar' && id !== undefined ? s.listas.find((l) => l.id === id) : undefined,
  )
  const falta = modo === 'editar' && lista === undefined

  useEffect(() => {
    if (falta) cerrar()
  }, [falta, cerrar])

  if (falta) return null

  return (
    <Hoja abierta onCerrar={cerrar} titulo={lista?.nombre ?? 'Nueva lista'}>
      <FormularioLista key={lista?.id ?? 'nueva'} id={lista?.id} onCerrar={cerrar} />
    </Hoja>
  )
}
