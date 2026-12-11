// Hoja de agregar / editar movimiento: cableado de ruta y datos.
// El formulario (presentacional) vive en FormularioMovimiento.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useMatches, useParams, useSearchParams } from 'react-router'
import { Confirmar, Hoja } from '../../components/ui'
import type { DatosMovimiento } from '../../lib/acciones'
import { CLAVES_ATAJO } from '../../lib/atajoClaves'
import { formatDiaMes, hoy, nombreMes } from '../../lib/fechas'
import { esItemTarjeta } from '../../lib/selectores'
import type { Movimiento, Tarjeta } from '../../lib/tipos'
import { useCerrarHoja } from '../../routes/useCerrarHoja'
import { useMes } from '../../routes/useMes'
import { useAlmacen, type EstadoAlmacen } from '../../store/almacen'
import { useToasts } from '../../store/toasts'
import FormularioMovimiento from './FormularioMovimiento'
import { textoOrigen } from './textoOrigen'
import { formDesdeInterpretacion, formDesdeMovimiento, formInicial, type Form } from './useFormularioMovimiento'

// Campos que no se pueden cambiar en un item ya pagado o en un pago de tarjeta.
const CAMPOS_BLOQUEADOS = ['monto', 'mes', 'metodoPago', 'tarjetaId'] as const

function estaBloqueado(m: Movimiento): boolean {
  return (esItemTarjeta(m) && m.pagadoCon !== null) || m.liquidaTarjeta !== null
}

// Un item de tarjeta incluido en un pago real no se puede borrar (acciones.ts).
function sePuedeEliminar(m: Movimiento): boolean {
  return !(esItemTarjeta(m) && m.pagadoCon !== null && m.pagadoCon !== 'v1')
}

function notasDe(m: Movimiento, e: EstadoAlmacen): string[] {
  const notas: string[] = []
  const fijo = m.fijoId === null ? undefined : e.fijos.find((f) => f.id === m.fijoId)
  if (fijo) notas.push(`Viene del fijo ${fijo.nombre}`)
  const meta = m.metaId === null ? undefined : e.metas.find((x) => x.id === m.metaId)
  if (meta) notas.push(`Aporte a ${meta.nombre}`)
  if (esItemTarjeta(m) && m.pagadoCon !== null) {
    const marca = e.pagosTarjeta.find((x) => x.id === m.pagadoCon)
    const pago = marca ? undefined : e.movimientos.find((x) => x.id === m.pagadoCon)
    notas.push(
      marca
        ? `Pagado el ${formatDiaMes(marca.fecha)}. Para cambiarlo o borrarlo, deshaz ese pago en Tarjetas.`
        : pago
          ? `Pagado en el pago de tarjeta del ${formatDiaMes(pago.fecha)}. Para cambiarlo o borrarlo, borra primero ese pago.`
          : 'Pagado en la versión anterior de la app',
    )
  }
  if (m.liquidaTarjeta !== null) {
    const tarjeta = e.tarjetas.find((t) => t.id === m.tarjetaId)?.nombre ?? 'Tarjeta'
    notas.push(
      `Antiguo · Pago de tarjeta ${tarjeta} — ${nombreMes(m.liquidaTarjeta)}: al borrarlo sus compras vuelven a pendientes`,
    )
  }
  return notas
}

function efectoAlBorrar(m: Movimiento, e: EstadoAlmacen): string {
  const efectos: string[] = []
  const fijo = m.fijoId === null ? undefined : e.fijos.find((f) => f.id === m.fijoId)
  if (fijo) efectos.push(`El fijo ${fijo.nombre} quedará pendiente en ${nombreMes(m.mes)}.`)
  const meta = m.metaId === null ? undefined : e.metas.find((x) => x.id === m.metaId)
  if (meta) efectos.push(`La meta ${meta.nombre} bajará ese aporte.`)
  if (m.liquidaTarjeta !== null) {
    const n = e.movimientos.filter((x) => x.pagadoCon === m.id).length
    efectos.push(
      n === 1 ? 'Su compra vuelve a pendiente.' : `Sus ${n} compras vuelven a pendientes.`,
    )
  }
  return efectos.length > 0 ? efectos.join(' ') : 'No se puede deshacer.'
}

function cambiosDe(datos: DatosMovimiento, bloqueado: boolean): Partial<DatosMovimiento> {
  if (!bloqueado) return datos
  const c: Partial<DatosMovimiento> = { ...datos }
  for (const k of CAMPOS_BLOQUEADOS) delete c[k]
  return c
}

// Muestra el toast de éxito salvo que la acción ya haya mostrado una alerta (umbral de
// presupuesto o error): un solo toast a la vez y el aviso coral no se debe tapar.
function avisarExito(mensaje: string, previo: ReturnType<typeof useToasts.getState>['actual']) {
  const actual = useToasts.getState().actual
  if (actual !== previo && actual?.tipo === 'alerta') return
  useToasts.getState().mostrar(mensaje)
}

// Lo que trae el enlace de un atajo (spec §9/§10), calculado una sola vez al abrir la hoja.
type Atajo = { inicial: Form; origen: string | null; aceptar: boolean; avisos: string[] }

const AVISO_TARJETA = /^No encontré la tarjeta/

// lib/atajo y lib/voz se importan bajo demanda: solo pesan cuando llega un enlace de atajo.
async function atajoDe(params: URLSearchParams, mes: string): Promise<Atajo> {
  const [{ aplicarParametros, leerParametros }, { interpretarFrase }] = await Promise.all([
    import('../../lib/atajo'),
    import('../../lib/voz'),
  ])
  const p = leerParametros(params)
  const e = useAlmacen.getState()
  const { interpretacion, avisos } = aplicarParametros(
    p,
    { categorias: e.categorias, tarjetas: e.tarjetas, movimientos: e.movimientos, hoy: hoy() },
    interpretarFrase,
  )
  const origen = p.voz !== null ? textoOrigen(interpretacion, p.voz) : 'Llegó del atajo'
  return { inicial: formDesdeInterpretacion(interpretacion, mes), origen, aceptar: p.auto || p.voz !== null, avisos }
}

function quitarClaves(previos: URLSearchParams): URLSearchParams {
  const nuevos = new URLSearchParams(previos)
  for (const k of CLAVES_ATAJO) nuevos.delete(k)
  return nuevos
}

// Pegar del atajo estando ya en /nuevo no cambia de ruta: la hoja se vuelve a montar para consumir el
// enlace nuevo por el mismo camino (consumo único + Aceptar) que cualquier otro.
export default function HojaMovimiento({ modo }: { modo: 'nuevo' | 'editar' }) {
  const pegado = (useLocation().state as { pegado?: number } | null)?.pegado
  const visto = useRef(pegado)
  const [clave, setClave] = useState(0)
  useEffect(() => {
    if (pegado === undefined || pegado === visto.current) return
    visto.current = pegado
    setClave((c) => c + 1)
  }, [pegado])
  return <HojaMovimientoInterna key={clave} modo={modo} />
}

function HojaMovimientoInterna({ modo }: { modo: 'nuevo' | 'editar' }) {
  const matches = useMatches()
  const rutaPadre = matches[matches.length - 2]?.pathname ?? '/'
  const cerrarHoja = useCerrarHoja(rutaPadre)
  // Borrar el movimiento también dispara el cierre por "id inexistente": cerrar una sola vez.
  const cerrada = useRef(false)
  const cerrar = useCallback(() => {
    if (cerrada.current) return
    cerrada.current = true
    cerrarHoja()
  }, [cerrarHoja])
  const { mes, mesActual, conMes } = useMes()
  const [params, setParams] = useSearchParams()
  const { id } = useParams()
  // Consumo único del enlace: se calcula al abrir (antes de pintar el formulario) y se conserva
  // aunque después se quiten los parámetros de la URL. 'cargando' mientras llegan los módulos.
  const [consulta] = useState(() => params.toString())
  const [atajo, setAtajo] = useState<Atajo | null | 'cargando'>(() =>
    modo === 'nuevo' && CLAVES_ATAJO.some((k) => params.has(k)) ? 'cargando' : null,
  )
  useEffect(() => {
    if (atajo !== 'cargando') return
    let vivo = true
    void atajoDe(new URLSearchParams(consulta), mes)
      .then((a) => {
        if (vivo) setAtajo(a)
      })
      .catch(() => {
        if (!vivo) return
        // No cargó el módulo: se abre el formulario vacío y se limpia la URL.
        setParams(quitarClaves, { replace: true })
        useToasts.getState().mostrar('No se pudo cargar el atajo', 'alerta')
        setAtajo(null)
      })
    return () => {
      vivo = false
    }
  }, [atajo, consulta, mes, setParams])
  const consumido = useRef(false)
  useEffect(() => {
    const a = atajo
    if (consumido.current || !a || a === 'cargando') return
    consumido.current = true
    setParams(quitarClaves, { replace: true })
    for (const aviso of a.avisos) useToasts.getState().mostrar(aviso)
  }, [atajo, setParams])

  const estado = useAlmacen()
  const vista = estado.config.modo
  const movimiento = modo === 'editar' ? estado.movimientos.find((m) => m.id === id) : undefined
  const falta = modo === 'editar' && movimiento === undefined
  const [confirmando, setConfirmando] = useState(false)

  useEffect(() => {
    if (falta) cerrar()
  }, [falta, cerrar])

  if (falta || atajo === 'cargando') return null

  const delAtajo = atajo
  const tipo = delAtajo?.inicial.tipo ?? (params.get('tipo') === 'ingreso' ? 'ingreso' : 'gasto')
  const inicial = movimiento
    ? formDesdeMovimiento(movimiento)
    : (delAtajo?.inicial ?? formInicial(tipo, hoy(), mes))
  const bloqueado = movimiento ? estaBloqueado(movimiento) : false
  // Un item cuya tarjeta se borró sigue editable (acciones.ts solo revisa si cambia la tarjeta).
  const tarjetasValidas: Tarjeta[] =
    movimiento?.tarjetaId && !estado.tarjetas.some((t) => t.id === movimiento.tarjetaId)
      ? [...estado.tarjetas, { id: movimiento.tarjetaId, nombre: '' }]
      : estado.tarjetas

  const guardar = (datos: DatosMovimiento) => {
    const toastPrevio = useToasts.getState().actual
    if (movimiento) {
      const antes = useAlmacen.getState().movimientos
      useAlmacen.getState().editarMovimiento(movimiento.id, cambiosDe(datos, bloqueado))
      if (useAlmacen.getState().movimientos === antes) return // falló: el toast ya avisó
      avisarExito('Cambios guardados', toastPrevio)
    } else {
      const creado = useAlmacen.getState().agregarMovimiento(datos)
      if (!creado) return
      avisarExito(datos.tipo === 'gasto' ? 'Gasto guardado' : 'Ingreso guardado', toastPrevio)
    }
    cerrar()
  }

  const eliminar = () => {
    if (!movimiento) return
    setConfirmando(false)
    useAlmacen.getState().eliminarMovimiento(movimiento.id)
    if (useAlmacen.getState().movimientos.some((m) => m.id === movimiento.id)) return
    useToasts.getState().mostrar('Movimiento eliminado')
    cerrar()
  }

  const nombre = movimiento?.descripcion.trim()

  return (
    <Hoja
      abierta
      onCerrar={cerrar}
      titulo={
        movimiento ? (movimiento.tipo === 'gasto' ? 'Editar gasto' : 'Editar ingreso') : undefined
      }
    >
      <FormularioMovimiento
        key={movimiento?.id ?? `nuevo-${tipo}`}
        modo={modo}
        vista={vista}
        inicial={inicial}
        tarjetas={estado.tarjetas}
        tarjetasValidas={tarjetasValidas}
        mesActual={mesActual}
        bloqueado={bloqueado}
        origen={delAtajo?.origen ?? null}
        aceptar={delAtajo?.aceptar ?? false}
        avisoTarjeta={delAtajo?.avisos.find((a) => AVISO_TARJETA.test(a)) ?? null}
        notas={movimiento ? notasDe(movimiento, estado) : []}
        enlaceAgregarTarjeta={conMes('/ajustes/tarjetas')}
        onGuardar={guardar}
        onEliminar={
          movimiento && sePuedeEliminar(movimiento) ? () => setConfirmando(true) : undefined
        }
      />
      {movimiento ? (
        <Confirmar
          abierta={confirmando}
          titulo={nombre ? `¿Eliminar '${nombre}'?` : '¿Eliminar este movimiento?'}
          texto={efectoAlBorrar(movimiento, estado)}
          etiquetaConfirmar="Eliminar"
          peligro
          onConfirmar={eliminar}
          onCancelar={() => setConfirmando(false)}
        />
      ) : null}
    </Hoja>
  )
}
