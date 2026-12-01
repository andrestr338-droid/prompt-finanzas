import { useState } from 'react'
import { useMatches } from 'react-router'
import { CreditCard, Pencil, Trash2 } from '../../lib/iconos'
import { BotonPrimario, CampoTexto, Confirmar, Hoja } from '../../components/ui'
import type { Tarjeta } from '../../lib/tipos'
import { useCerrarHoja } from '../../routes/useCerrarHoja'
import { useAlmacen } from '../../store/almacen'
import { useToasts } from '../../store/toasts'

const CLASE_ICONO =
  'flex h-11 w-11 shrink-0 items-center justify-center rounded-pill transition duration-150 active:scale-[0.97]'

function FilaTarjeta({
  tarjeta,
  editando,
  onEditar,
  onTerminar,
  onEliminar,
}: {
  tarjeta: Tarjeta
  editando: boolean
  onEditar: () => void
  onTerminar: () => void
  onEliminar: () => void
}) {
  const [nombre, setNombre] = useState(tarjeta.nombre)

  if (editando) {
    const guardar = () => {
      const antes = useAlmacen.getState().tarjetas
      useAlmacen.getState().editarTarjeta(tarjeta.id, nombre.trim())
      if (useAlmacen.getState().tarjetas === antes) return
      useToasts.getState().mostrar('Tarjeta actualizada')
      onTerminar()
    }
    return (
      <div className="flex flex-col gap-3 rounded-md2 bg-card p-4">
        <CampoTexto
          etiqueta="Nombre de la tarjeta"
          value={nombre}
          autoFocus
          onChange={(e) => setNombre(e.target.value)}
        />
        <BotonPrimario disabled={nombre.trim() === ''} onClick={guardar}>
          Guardar
        </BotonPrimario>
      </div>
    )
  }

  return (
    <div className="flex min-h-[56px] items-center gap-3 rounded-md2 bg-card px-4 py-2">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-card-2 text-text">
        <CreditCard size={20} strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1 truncate text-base font-medium text-text">{tarjeta.nombre}</span>
      <button
        type="button"
        aria-label={`Editar ${tarjeta.nombre}`}
        onClick={onEditar}
        className={`${CLASE_ICONO} text-text-2`}
      >
        <Pencil size={20} strokeWidth={1.75} />
      </button>
      <button
        type="button"
        aria-label={`Eliminar ${tarjeta.nombre}`}
        onClick={onEliminar}
        className={`${CLASE_ICONO} text-alert`}
      >
        <Trash2 size={20} strokeWidth={1.75} />
      </button>
    </div>
  )
}

export default function HojaTarjetas() {
  const matches = useMatches()
  const rutaPadre = matches[matches.length - 2]?.pathname ?? '/ajustes'
  const cerrar = useCerrarHoja(rutaPadre)
  const tarjetas = useAlmacen((s) => s.tarjetas)
  const [nueva, setNueva] = useState('')
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [aEliminar, setAEliminar] = useState<Tarjeta | null>(null)

  const agregar = () => {
    const nombre = nueva.trim()
    if (nombre === '') return
    const antes = useAlmacen.getState().tarjetas
    useAlmacen.getState().agregarTarjeta(nombre)
    if (useAlmacen.getState().tarjetas === antes) return
    setNueva('')
    useToasts.getState().mostrar('Tarjeta agregada')
  }

  const eliminar = () => {
    if (!aEliminar) return
    const id = aEliminar.id
    setAEliminar(null)
    useAlmacen.getState().eliminarTarjeta(id)
    if (useAlmacen.getState().tarjetas.some((t) => t.id === id)) return
    useToasts.getState().mostrar('Tarjeta eliminada')
  }

  return (
    <Hoja abierta onCerrar={cerrar} titulo="Tarjetas">
      <div className="flex flex-col gap-4">
        {tarjetas.length === 0 ? (
          <p className="py-4 text-center text-sm text-text-2">
            Aún no tienes tarjetas. Agrega una para marcar con cuál pagas.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {tarjetas.map((t) => (
              <FilaTarjeta
                key={t.id}
                tarjeta={t}
                editando={editandoId === t.id}
                onEditar={() => setEditandoId(t.id)}
                onTerminar={() => setEditandoId(null)}
                onEliminar={() => setAEliminar(t)}
              />
            ))}
          </div>
        )}
        <CampoTexto
          etiqueta="Nueva tarjeta"
          value={nueva}
          placeholder="Visa, Nu…"
          onChange={(e) => setNueva(e.target.value)}
        />
        <BotonPrimario disabled={nueva.trim() === ''} onClick={agregar}>
          Agregar tarjeta
        </BotonPrimario>
      </div>
      <Confirmar
        abierta={aEliminar !== null}
        titulo={`¿Eliminar '${aEliminar?.nombre ?? ''}'?`}
        texto="Los gastos pagados con ella quedan sin tarjeta."
        etiquetaConfirmar="Eliminar"
        peligro
        onConfirmar={eliminar}
        onCancelar={() => setAEliminar(null)}
      />
    </Hoja>
  )
}
