import { useState } from 'react'
import { useNavigate } from 'react-router'
import { BotonRedondo, Fila, Hoja } from '../../components/ui'
import { Check, Pencil, Plus } from '../../lib/iconos'
import { useCerrarHoja } from '../../routes/useCerrarHoja'
import { useMes } from '../../routes/useMes'
import { useAlmacen } from '../../store/almacen'
import { useToasts } from '../../store/toasts'
import IconoLista from './IconoLista'

export default function HojaListas() {
  const cerrar = useCerrarHoja('/')
  const navigate = useNavigate()
  const { conMes } = useMes()
  const [editando, setEditando] = useState(false)
  const listas = useAlmacen((s) => s.listas)
  const listaActiva = useAlmacen((s) => s.listaActiva)
  const otrasListas = useAlmacen((s) => s.otrasListas)
  const movimientosActiva = useAlmacen((s) => s.movimientos.length)

  const elegir = (id: string, nombre: string) => {
    if (editando) {
      void navigate(conMes(`/listas/${id}`))
      return
    }
    if (!useAlmacen.getState().cambiarLista(id)) return
    useToasts.getState().mostrar(`Lista: ${nombre}`)
    cerrar()
  }

  return (
    <Hoja abierta onCerrar={cerrar} titulo="Tus listas">
      <div className="mb-3 flex justify-end gap-2">
        <BotonRedondo icono={Plus} etiqueta="Nueva lista" to={conMes('/listas/nueva')} />
        <BotonRedondo
          icono={editando ? Check : Pencil}
          etiqueta={editando ? 'Terminar edición' : 'Editar listas'}
          onClick={() => setEditando((v) => !v)}
        />
      </div>
      <div className="flex flex-col gap-2 pb-4">
        {listas.map((l) => {
          const activa = l.id === listaActiva
          const n = activa ? movimientosActiva : (otrasListas[l.id]?.movimientos.length ?? 0)
          return (
            <Fila
              key={l.id}
              inicio={
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-card-2 text-text">
                  <IconoLista icono={l.icono} />
                </span>
              }
              titulo={l.nombre}
              subtitulo={`${n} ${n === 1 ? 'movimiento' : 'movimientos'}`}
              valor={
                activa ? <Check size={20} strokeWidth={1.75} className="text-neon" /> : undefined
              }
              chevron={editando}
              onClick={() => elegir(l.id, l.nombre)}
            />
          )
        })}
      </div>
    </Hoja>
  )
}
