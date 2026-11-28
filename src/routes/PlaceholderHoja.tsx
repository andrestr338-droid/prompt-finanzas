import { useMatches } from 'react-router'
import { Hoja } from '../components/ui'
import { useCerrarHoja } from './useCerrarHoja'

// Hoja provisional; las Tareas 14–21 la reemplazan por las reales.
export default function PlaceholderHoja({ nombre }: { nombre: string }) {
  const matches = useMatches()
  const padre = matches[matches.length - 2]?.pathname ?? '/'
  const cerrar = useCerrarHoja(padre)
  return (
    <Hoja abierta onCerrar={cerrar} titulo={nombre}>
      <p className="text-sm text-text-2">Próximamente.</p>
    </Hoja>
  )
}
