import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMatches, useParams } from 'react-router'
import {
  BotonPeligro,
  BotonPrimario,
  BotonSecundario,
  CampoMonto,
  CampoTexto,
  Chip,
  Confirmar,
  Fila,
  Hoja,
  Toggle,
} from '../../components/ui'
import { CATEGORIA_VARIOS, categoriasElegibles } from '../../lib/categorias'
import { compararMes, nombreMes, sumarMeses, ultimosMeses, type Mes } from '../../lib/fechas'
import { iconoCategoria, ChevronDown } from '../../lib/iconos'
import type { Fijo } from '../../lib/tipos'
import { useCerrarHoja } from '../../routes/useCerrarHoja'
import { useMes } from '../../routes/useMes'
import { useAlmacen } from '../../store/almacen'
import { useToasts } from '../../store/toasts'

const CLASE_SELECT =
  'min-h-[52px] w-full appearance-none rounded-md2 bg-card-2 px-4 pr-11 text-base font-medium text-text outline-none'

function SelectorMeses({
  etiqueta,
  valor,
  meses,
  vacio,
  onCambiar,
}: {
  etiqueta: string
  valor: string
  meses: Mes[]
  vacio?: string
  onCambiar: (v: string) => void
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-text-2">{etiqueta}</span>
      <span className="relative block">
        <select value={valor} onChange={(e) => onCambiar(e.target.value)} className={CLASE_SELECT}>
          {vacio !== undefined ? <option value="">{vacio}</option> : null}
          {meses.map((m) => (
            <option key={m} value={m}>
              {nombreMes(m, { conAño: true })}
            </option>
          ))}
        </select>
        <ChevronDown
          size={20}
          strokeWidth={1.75}
          className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-text-2"
        />
      </span>
    </label>
  )
}

function incluir(meses: Mes[], extra: Mes | null): Mes[] {
  if (extra === null || meses.includes(extra)) return meses
  return [...meses, extra].sort((a, b) => compararMes(a, b))
}

interface FormularioFijoProps {
  modo: 'nuevo' | 'editar'
  fijo: Fijo | undefined
  mes: Mes
  mesActual: Mes
  deudaExiste: boolean
  onCerrar: () => void
}

function FormularioFijo({
  modo,
  fijo,
  mes,
  mesActual,
  deudaExiste,
  onCerrar,
}: FormularioFijoProps) {
  const { conMes } = useMes()
  const [nombre, setNombre] = useState(fijo?.nombre ?? '')
  const [monto, setMonto] = useState(fijo?.monto ?? 0)
  const [categoriaId, setCategoriaId] = useState<string>(fijo?.categoriaId ?? CATEGORIA_VARIOS)
  const categorias = useAlmacen((s) => s.categorias)
  const [desde, setDesde] = useState<Mes>(fijo?.desde ?? mes)
  const [hasta, setHasta] = useState<string>(fijo?.hasta ?? '')
  const [automatico, setAutomatico] = useState(fijo?.automatico ?? false)
  const [dia, setDia] = useState(fijo?.dia === null || fijo?.dia === undefined ? '' : String(fijo.dia))
  const [confirmando, setConfirmando] = useState(false)
  const deDeuda = fijo?.origen === 'deuda'

  const mesesDesde = useMemo(
    () => incluir(incluir(ultimosMeses(mesActual, 24), fijo?.desde ?? null), mes),
    [mesActual, fijo?.desde, mes],
  )
  const mesesHasta = useMemo(
    () =>
      incluir(
        Array.from({ length: 25 }, (_, i) => sumarMeses(desde, i)),
        fijo?.hasta ?? null,
      ),
    [desde, fijo?.hasta],
  )

  const hastaInvalido = hasta !== '' && compararMes(hasta, desde) < 0
  const diaNum = Number(dia)
  const diaValido = Number.isInteger(diaNum) && diaNum >= 1 && diaNum <= 31
  const automaticoOk = !automatico || diaValido
  const base = deDeuda ? !hastaInvalido : nombre.trim() !== '' && monto > 0 && !hastaInvalido
  const valido = base && automaticoOk

  const guardar = () => {
    if (!valido) return
    const antes = useAlmacen.getState().fijos
    const idToast = useToasts.getState().actual?.id
    const programacion = { automatico, dia: automatico ? diaNum : null }
    if (modo === 'nuevo') {
      useAlmacen
        .getState()
        .agregarFijo({ nombre: nombre.trim(), monto, categoriaId, desde, ...programacion })
    } else if (fijo) {
      const hastaFinal = hasta === '' ? null : hasta
      useAlmacen
        .getState()
        .editarFijo(
          fijo.id,
          deDeuda
            ? { desde, hasta: hastaFinal, ...programacion }
            : {
                nombre: nombre.trim(),
                monto,
                categoriaId,
                desde,
                hasta: hastaFinal,
                ...programacion,
              },
        )
    }
    if (useAlmacen.getState().fijos === antes) return // falló: el toast ya avisó
    // Si al guardar se registró algo solo, ese aviso (con "Ver") manda sobre el genérico.
    if (useToasts.getState().actual?.id === idToast) {
      useToasts.getState().mostrar(modo === 'nuevo' ? 'Fijo guardado' : 'Cambios guardados')
    }
    onCerrar()
  }

  const terminar = () => {
    if (!fijo) return
    const antes = useAlmacen.getState().fijos
    useAlmacen.getState().terminarFijo(fijo.id, mes)
    if (useAlmacen.getState().fijos === antes) return
    useToasts.getState().mostrar('Fijo terminado')
    onCerrar()
  }

  const eliminar = () => {
    if (!fijo) return
    setConfirmando(false)
    useAlmacen.getState().eliminarFijo(fijo.id)
    if (useAlmacen.getState().fijos.some((f) => f.id === fijo.id)) return
    useToasts.getState().mostrar('Fijo eliminado')
    onCerrar()
  }

  return (
    <div className="flex flex-col gap-4">
      <CampoTexto
        etiqueta="Nombre"
        value={nombre}
        disabled={deDeuda}
        placeholder="Arriendo, Netflix…"
        onChange={(e) => setNombre(e.target.value)}
      />
      <CampoMonto valor={monto} onCambiar={setMonto} etiqueta="Monto" disabled={deDeuda} />
      <div>
        <span className="mb-1 block text-sm text-text-2">Categoría</span>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Categoría">
          {categoriasElegibles(categorias).map((c) => (
            <Chip
              key={c.id}
              seleccionado={categoriaId === c.id}
              icono={iconoCategoria(c.icono)}
              onClick={() => {
                if (!deDeuda) setCategoriaId(c.id)
              }}
            >
              {c.nombre}
            </Chip>
          ))}
        </div>
      </div>
      {deDeuda ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-text-2">
            {deudaExiste ? 'Se edita desde la deuda' : 'Su deuda ya no existe; puedes eliminarlo'}
          </p>
          {deudaExiste && fijo?.deudaId ? (
            <Fila titulo="Ver la deuda" to={conMes(`/deudas/${fijo.deudaId}`)} chevron />
          ) : null}
        </div>
      ) : null}
      <SelectorMeses etiqueta="Desde" valor={desde} meses={mesesDesde} onCambiar={setDesde} />
      {modo === 'editar' ? (
        <SelectorMeses
          etiqueta="Hasta"
          valor={hasta}
          meses={mesesHasta}
          vacio="Sigue vigente"
          onCambiar={setHasta}
        />
      ) : null}
      <Toggle
        etiqueta="Registrar solo cada mes"
        descripcion={
          automatico && diaValido
            ? `El día ${diaNum} la app lo registra como pagado; puedes deshacerlo`
            : 'La app lo registra como pagado el día que elijas; puedes deshacerlo'
        }
        activo={automatico}
        onCambiar={setAutomatico}
      />
      {automatico ? (
        <CampoTexto
          etiqueta="Día"
          inputMode="numeric"
          maxLength={2}
          value={dia}
          placeholder="1 a 31"
          onChange={(e) => setDia(e.target.value.replace(/\D/g, ''))}
        />
      ) : null}
      {hastaInvalido ? (
        <p className="text-sm text-alert">El último mes no puede ser antes del primero</p>
      ) : null}
      <BotonPrimario disabled={!valido} onClick={guardar}>
        Guardar
      </BotonPrimario>
      {modo === 'editar' ? (
        <>
          <BotonSecundario onClick={terminar}>Terminar este mes</BotonSecundario>
          {deDeuda && deudaExiste ? null : (
            <BotonPeligro onClick={() => setConfirmando(true)}>Eliminar</BotonPeligro>
          )}
          <Confirmar
            abierta={confirmando}
            titulo={`¿Eliminar '${fijo?.nombre ?? ''}'?`}
            texto="Sus pagos registrados se conservan como gastos."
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

export default function HojaFijo({ modo }: { modo: 'nuevo' | 'editar' }) {
  const matches = useMatches()
  const rutaPadre = matches[matches.length - 2]?.pathname ?? '/fijos'
  const cerrarHoja = useCerrarHoja(rutaPadre)
  // Eliminar también dispara el cierre por "id inexistente": cerrar una sola vez.
  const cerrada = useRef(false)
  const cerrar = useCallback(() => {
    if (cerrada.current) return
    cerrada.current = true
    cerrarHoja()
  }, [cerrarHoja])
  const { mes, mesActual } = useMes()
  const { id } = useParams()
  const fijo = useAlmacen((s) => (modo === 'editar' ? s.fijos.find((f) => f.id === id) : undefined))
  const deudaExiste = useAlmacen((s) => s.deudas.some((d) => d.id === fijo?.deudaId))
  const falta = modo === 'editar' && fijo === undefined

  useEffect(() => {
    if (falta) cerrar()
  }, [falta, cerrar])

  if (falta) return null

  return (
    <Hoja abierta onCerrar={cerrar} titulo={modo === 'nuevo' ? 'Nuevo fijo' : 'Editar fijo'}>
      <FormularioFijo
        key={fijo?.id ?? 'nuevo'}
        modo={modo}
        fijo={fijo}
        mes={mes}
        mesActual={mesActual}
        deudaExiste={deudaExiste}
        onCerrar={cerrar}
      />
    </Hoja>
  )
}
