import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import {
  BotonPeligro,
  BotonPrimario,
  CampoFecha,
  CampoMonto,
  CampoTexto,
  Chip,
  Confirmar,
  Hoja,
} from '../../components/ui'
import { esFechaValida } from '../../lib/fechas'
import { ChevronDown, ChevronUp, ETIQUETA_ICONO, ICONOS_META } from '../../lib/iconos'
import type { FrecuenciaAhorro, Meta } from '../../lib/tipos'
import { useCerrarHoja } from '../../routes/useCerrarHoja'
import { useAlmacen } from '../../store/almacen'
import { useToasts } from '../../store/toasts'

const FRECUENCIAS: { id: FrecuenciaAhorro; etiqueta: string }[] = [
  { id: 'mensual', etiqueta: 'Mensual' },
  { id: 'quincenal', etiqueta: 'Quincenal' },
  { id: 'semanal', etiqueta: 'Semanal' },
]

function textoAportes(n: number): string {
  if (n === 0) return 'No tiene aportes.'
  if (n === 1) return 'Su 1 aporte queda como gasto de ahorro.'
  return `Sus ${n} aportes quedan como gastos de ahorro.`
}

interface FormularioMetaProps {
  modo: 'nueva' | 'editar'
  meta: Meta | undefined
  onCerrar: () => void
}

function FormularioMeta({ modo, meta, onCerrar }: FormularioMetaProps) {
  const metas = useAlmacen((s) => s.metas)
  const aportes = useAlmacen((s) =>
    meta ? s.movimientos.filter((m) => m.metaId === meta.id).length : 0,
  )
  const [icono, setIcono] = useState(meta?.icono ?? 'target')
  const [nombre, setNombre] = useState(meta?.nombre ?? '')
  const [objetivo, setObjetivo] = useState(meta?.montoObjetivo ?? 0)
  const [inicial, setInicial] = useState(meta?.montoInicial ?? 0)
  const [aporte, setAporte] = useState(meta?.aporteMensual ?? 0)
  const [frecuencia, setFrecuencia] = useState<FrecuenciaAhorro>(meta?.frecuenciaAhorro ?? 'mensual')
  const [limite, setLimite] = useState<string>(meta?.fechaLimite ?? '')
  const [confirmando, setConfirmando] = useState(false)

  const valido = nombre.trim() !== '' && objetivo > 0 && (limite === '' || esFechaValida(limite))

  const ordenadas = [...metas].sort((a, b) => a.prioridad - b.prioridad)
  const posicion = meta ? ordenadas.findIndex((m) => m.id === meta.id) : -1

  const guardar = () => {
    if (!valido) return
    const antes = useAlmacen.getState().metas
    const datos = {
      nombre: nombre.trim(),
      icono,
      montoObjetivo: objetivo,
      montoInicial: inicial,
      frecuenciaAhorro: frecuencia,
      aporteMensual: aporte,
      fechaLimite: limite === '' ? null : limite,
    }
    if (modo === 'nueva') useAlmacen.getState().agregarMeta(datos)
    else if (meta) useAlmacen.getState().editarMeta(meta.id, datos)
    if (useAlmacen.getState().metas === antes) return // falló: el toast ya avisó
    useToasts.getState().mostrar(modo === 'nueva' ? 'Meta guardada' : 'Cambios guardados')
    onCerrar()
  }

  // Intercambia la prioridad con la vecina: el conjunto 1..n se conserva sin duplicados.
  const mover = (delta: -1 | 1) => {
    if (!meta) return
    const vecina = ordenadas[posicion + delta]
    if (!vecina) return
    const { editarMeta } = useAlmacen.getState()
    editarMeta(meta.id, { prioridad: vecina.prioridad })
    editarMeta(vecina.id, { prioridad: meta.prioridad })
  }

  const eliminar = () => {
    if (!meta) return
    setConfirmando(false)
    useAlmacen.getState().eliminarMeta(meta.id)
    if (useAlmacen.getState().metas.some((m) => m.id === meta.id)) return
    useToasts.getState().mostrar('Meta eliminada')
    onCerrar()
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <span className="mb-1 block text-sm text-text-2">Icono</span>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Icono">
          {Object.entries(ICONOS_META).map(([clave, Icono]) => (
            <button
              key={clave}
              type="button"
              aria-label={ETIQUETA_ICONO[clave] ?? clave}
              aria-pressed={icono === clave}
              onClick={() => setIcono(clave)}
              className={`flex h-11 w-11 items-center justify-center rounded-md2 border bg-card-2 transition duration-150 active:scale-[0.97] ${
                icono === clave ? 'border-neon text-neon' : 'border-card-2 text-text'
              }`}
            >
              <Icono size={20} strokeWidth={1.75} />
            </button>
          ))}
        </div>
      </div>
      <CampoTexto
        etiqueta="Nombre"
        value={nombre}
        placeholder="Viaje, Fondo de emergencia…"
        onChange={(e) => setNombre(e.target.value)}
      />
      <CampoMonto valor={objetivo} onCambiar={setObjetivo} etiqueta="Objetivo" />
      <CampoMonto
        valor={inicial}
        onCambiar={setInicial}
        etiqueta={modo === 'editar' ? 'Ahorro inicial' : 'Ya tengo ahorrado'}
      />
      <CampoMonto valor={aporte} onCambiar={setAporte} etiqueta="Aporte planeado" />
      <div>
        <span className="mb-1 block text-sm text-text-2">Frecuencia</span>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Frecuencia">
          {FRECUENCIAS.map((f) => (
            <Chip key={f.id} seleccionado={frecuencia === f.id} onClick={() => setFrecuencia(f.id)}>
              {f.etiqueta}
            </Chip>
          ))}
        </div>
      </div>
      <div>
        <CampoFecha etiqueta="Fecha límite (opcional)" valor={limite} onCambiar={setLimite} />
        {limite !== '' ? (
          <button
            type="button"
            onClick={() => setLimite('')}
            className="mt-1 flex min-h-[44px] items-center text-sm font-medium text-text-2"
          >
            Quitar fecha límite
          </button>
        ) : null}
      </div>
      {modo === 'editar' && meta ? (
        <div className="flex min-h-[56px] items-center gap-2 rounded-md2 bg-card-2 pl-4 pr-1">
          <span className="min-w-0 flex-1 text-base text-text">Prioridad</span>
          <span className="tabular text-base font-medium text-text">
            {posicion + 1} de {ordenadas.length}
          </span>
          <button
            type="button"
            aria-label="Subir prioridad"
            disabled={posicion <= 0}
            onClick={() => mover(-1)}
            className="flex h-11 w-11 items-center justify-center text-text disabled:opacity-40"
          >
            <ChevronUp size={20} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            aria-label="Bajar prioridad"
            disabled={posicion >= ordenadas.length - 1}
            onClick={() => mover(1)}
            className="flex h-11 w-11 items-center justify-center text-text disabled:opacity-40"
          >
            <ChevronDown size={20} strokeWidth={1.75} />
          </button>
        </div>
      ) : null}
      <BotonPrimario disabled={!valido} onClick={guardar}>
        Guardar
      </BotonPrimario>
      {modo === 'editar' ? (
        <>
          <BotonPeligro onClick={() => setConfirmando(true)}>Eliminar</BotonPeligro>
          <Confirmar
            abierta={confirmando}
            titulo={`¿Eliminar '${meta?.nombre ?? ''}'?`}
            texto={textoAportes(aportes)}
            etiquetaConfirmar="Eliminar"
            peligro
            onConfirmar={eliminar}
            onCancelar={() => setConfirmando(false)}
          />
        </>
      ) : null}
    </div>
  )
}

export default function HojaMeta({ modo }: { modo: 'nueva' | 'editar' }) {
  const cerrarHoja = useCerrarHoja('/metas')
  // Eliminar también dispara el cierre por "id inexistente": cerrar una sola vez.
  const cerrada = useRef(false)
  const cerrar = useCallback(() => {
    if (cerrada.current) return
    cerrada.current = true
    cerrarHoja()
  }, [cerrarHoja])
  const { id } = useParams()
  const meta = useAlmacen((s) => (modo === 'editar' ? s.metas.find((m) => m.id === id) : undefined))
  const falta = modo === 'editar' && meta === undefined

  useEffect(() => {
    if (falta) cerrar()
  }, [falta, cerrar])

  if (falta) return null

  return (
    <Hoja abierta onCerrar={cerrar} titulo={modo === 'nueva' ? 'Nueva meta' : 'Editar meta'}>
      <FormularioMeta key={meta?.id ?? 'nueva'} modo={modo} meta={meta} onCerrar={cerrar} />
    </Hoja>
  )
}
