import { Segmentado } from '../../components/ui'
import { MODOS, descripcionModo } from '../../lib/modo'
import { useAlmacen } from '../../store/almacen'

// Fila "Modo" (Ajustes → Apariencia y arriba de Más). Cambiarlo no toca datos.
export default function FilaModo() {
  const modo = useAlmacen((s) => s.config.modo)
  return (
    <div className="rounded-md2 bg-card p-4">
      <span className="mb-2 block text-sm text-text">Modo</span>
      <Segmentado
        etiqueta="Modo"
        opciones={MODOS.map((m) => ({ id: m.id, nombre: m.nombre }))}
        valor={modo}
        onCambiar={(m) => useAlmacen.getState().actualizarConfig({ modo: m })}
      />
      <p className="mt-2 text-xs text-text-2">{descripcionModo(modo)}</p>
    </div>
  )
}
