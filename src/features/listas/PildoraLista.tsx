import { Link } from 'react-router'
import { ChevronDown } from '../../lib/iconos'
import { nombreCortoLista } from '../../lib/listas'
import { useMes } from '../../routes/useMes'
import { useAlmacen } from '../../store/almacen'
import IconoLista from './IconoLista'

// Píldora de la lista activa (abre "Tus listas"). Solo aparece con varias listas o en modo Avanzada.
export default function PildoraLista() {
  const { conMes } = useMes()
  const lista = useAlmacen((s) => s.listas.find((l) => l.id === s.listaActiva))
  const visible = useAlmacen((s) => s.listas.length > 1 || s.config.modo === 'avanzada')
  if (!visible || lista === undefined) return null

  return (
    <Link
      to={conMes('/listas')}
      aria-label={`Lista: ${lista.nombre}`}
      className="flex h-11 min-w-0 items-center bg-pill gap-1.5 rounded-pill px-3 text-[15px] font-semibold text-text transition duration-150 active:scale-[0.97]"
    >
      <span className="shrink-0">
        <IconoLista icono={lista.icono} />
      </span>
      <span className="min-w-[4.5rem] truncate">{nombreCortoLista(lista.nombre)}</span>
      <ChevronDown size={16} strokeWidth={1.75} className="shrink-0" />
    </Link>
  )
}
