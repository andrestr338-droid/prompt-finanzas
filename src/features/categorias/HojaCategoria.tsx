import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import {
  BotonPeligro,
  BotonPrimario,
  CampoMonto,
  CampoTexto,
  Confirmar,
  Hoja,
  SelectorIcono,
  Toggle,
} from '../../components/ui'
import { MENSAJES_CATEGORIA, categoriaPorId } from '../../lib/categorias'
import { ChevronDown } from '../../lib/iconos'
import { muestraPresupuestos } from '../../lib/modo'
import { useTemaEfectivo } from '../../lib/useTema'
import { useCerrarHoja } from '../../routes/useCerrarHoja'
import { useAlmacen } from '../../store/almacen'
import { useToasts } from '../../store/toasts'
import ChipsPorcentaje from './ChipsPorcentaje'
import SelectorColor from './SelectorColor'
import { CLASES_COLOR } from './clasesColor'
import { fraseUso, useFormularioCategoria, type ModoCategoria } from './useFormularioCategoria'

const ERRORES_NOMBRE: string[] = [MENSAJES_CATEGORIA.nombre, MENSAJES_CATEGORIA.repetido]

interface FormularioProps {
  modo: ModoCategoria
  id: string | undefined
  onCerrar: () => void
}

function FormularioCategoria({ modo, id, onCerrar }: FormularioProps) {
  const tema = useTemaEfectivo()
  const avanzada = useAlmacen((s) => muestraPresupuestos(s.config.modo))
  const { form, set, error, puedeGuardar, guardar, eliminar, uso, esAhorro, puedeEliminar } =
    useFormularioCategoria(modo, id)
  const [tocado, setTocado] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const errorNombre = tocado && error !== null && ERRORES_NOMBRE.includes(error) ? error : null

  const alGuardar = () => {
    if (!guardar()) return // falló: el almacén ya avisó
    useToasts.getState().mostrar('Categoría guardada')
    onCerrar()
  }

  const alEliminar = () => {
    setConfirmando(false)
    if (eliminar() === undefined) return
    useToasts.getState().mostrar('Categoría eliminada')
    onCerrar()
  }

  const bloquePresupuesto = (
    <>
      <Toggle
        etiqueta="Presupuesto mensual"
        activo={form.conPresupuesto}
        onCambiar={(conPresupuesto) => set({ conPresupuesto })}
      />
      {form.conPresupuesto ? (
        <>
          <CampoMonto
            etiqueta="Presupuesto mensual"
            etiquetaOculta
            grande
            valor={form.presupuesto}
            onCambiar={(presupuesto) => set({ presupuesto })}
          />
          <div>
            <span className="mb-2 block text-sm text-text-2">Avisarme cuando llegue al</span>
            <ChipsPorcentaje
              etiqueta="Avisarme cuando llegue al"
              valor={form.avisos}
              onCambiar={(avisos) => set({ avisos })}
            />
            <p className="mt-2 text-xs text-text-2">
              El aviso sale al registrar el gasto que cruza la línea, con la app abierta.
            </p>
          </div>
        </>
      ) : null}
    </>
  )

  return (
    <div className="flex flex-col gap-4">
      <div>
        <CampoTexto
          etiqueta="Nombre"
          value={form.nombre}
          maxLength={24}
          autoFocus={modo === 'nueva'}
          placeholder="Comida, Transporte…"
          onChange={(e) => {
            setTocado(true)
            set({ nombre: e.target.value })
          }}
        />
        {errorNombre ? <p className="mt-1 text-[13px] text-alert">{errorNombre}</p> : null}
      </div>

      <div>
        <span className="mb-2 block text-sm text-text-2">Icono</span>
        <SelectorIcono
          valor={form.icono}
          claseElegido={
            tema === 'claro'
              ? `${CLASES_COLOR[form.color].fondo} ${CLASES_COLOR[form.color].tinta}`
              : undefined
          }
          onCambiar={(icono) => set({ icono })}
        />
      </div>

      {tema === 'claro' ? (
        <div>
          <span className="mb-2 block text-sm text-text-2">Color</span>
          <SelectorColor valor={form.color} onCambiar={(color) => set({ color })} />
        </div>
      ) : null}

      {esAhorro ? null : avanzada ? (
        bloquePresupuesto
      ) : (
        <details className="group">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 text-base font-medium text-text-2 [&::-webkit-details-marker]:hidden">
            <ChevronDown
              size={20}
              strokeWidth={1.75}
              className="-rotate-90 transition-transform duration-150 group-open:rotate-0"
            />
            Presupuesto (modo Avanzada)
          </summary>
          <div className="mt-4 flex flex-col gap-4">{bloquePresupuesto}</div>
        </details>
      )}

      <BotonPrimario disabled={!puedeGuardar} onClick={alGuardar}>
        Guardar
      </BotonPrimario>
      {puedeEliminar ? (
        <>
          <BotonPeligro onClick={() => setConfirmando(true)}>Eliminar categoría</BotonPeligro>
          <Confirmar
            abierta={confirmando}
            titulo={`¿Eliminar '${form.nombre.trim()}'?`}
            texto={fraseUso(uso)}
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

export default function HojaCategoria({ modo }: { modo: ModoCategoria }) {
  const cerrarHoja = useCerrarHoja('/categorias') // conserva ?mes por su cuenta
  // Eliminar también dispara el cierre por "id inexistente": cerrar una sola vez.
  const cerrada = useRef(false)
  const cerrar = useCallback(() => {
    if (cerrada.current) return
    cerrada.current = true
    cerrarHoja()
  }, [cerrarHoja])
  const { id } = useParams()
  const categoria = useAlmacen((s) =>
    modo === 'editar' && id !== undefined ? categoriaPorId(s.categorias, id) : undefined,
  )
  const falta = modo === 'editar' && categoria === undefined

  useEffect(() => {
    if (falta) cerrar()
  }, [falta, cerrar])

  if (falta) return null

  return (
    <Hoja abierta onCerrar={cerrar} titulo={categoria?.nombre ?? 'Nueva categoría'}>
      <FormularioCategoria key={categoria?.id ?? 'nueva'} modo={modo} id={id} onCerrar={cerrar} />
    </Hoja>
  )
}
