import { useEffect, useRef, useState } from 'react'
import {
  BotonPeligro,
  BotonPrimario,
  CampoFecha,
  CampoMonto,
  CampoTexto,
  Chip,
  Fila,
} from '../../components/ui'
import type { DatosMovimiento } from '../../lib/acciones'
import { categoriasElegibles } from '../../lib/categorias'
import { formatCOP } from '../../lib/dinero'
import { nombreMes, ultimosMeses } from '../../lib/fechas'
import { masOpcionesAbiertas, muestraPresupuestos, type Modo } from '../../lib/modo'
import type { Mes } from '../../lib/fechas'
import {
  iconoCategoria,
  ArrowLeftRight,
  Banknote,
  ChevronDown,
  CreditCard,
  Info,
  Plus,
  Trash2,
} from '../../lib/iconos'
import type { Tarjeta } from '../../lib/tipos'
import { useAlmacen } from '../../store/almacen'
import BotonPegar from '../../components/BotonPegar'
import BotonDictar from './BotonDictar'
import FranjaOrigen from './FranjaOrigen'
import { NO_ENTENDI_MONTO, textoOrigen } from './textoOrigen'
import {
  aDatos,
  esError,
  formDesdeInterpretacion,
  useFormularioMovimiento,
  type Form,
} from './useFormularioMovimiento'

interface FormularioMovimientoProps {
  modo: 'nuevo' | 'editar'
  // Modo de la app: en Simple, método de pago, mes, tipo de ingreso y fuente van en "Más opciones".
  vista: Modo
  inicial: Form
  tarjetas: Tarjeta[]
  // Tarjetas que aDatos acepta (en editar incluye la original aunque se haya borrado).
  tarjetasValidas: Tarjeta[]
  mesActual: Mes
  // Item de tarjeta ya pagado o pago de tarjeta: monto, mes, método y tarjeta fijos.
  bloqueado: boolean
  notas: string[]
  enlaceAgregarTarjeta: string
  onGuardar: (datos: DatosMovimiento) => void
  onEliminar?: () => void
  // Franja de origen prellenado (atajo o voz) y botón primario "Aceptar" en lugar de "Guardar".
  origen?: string | null
  aceptar?: boolean
  // Aviso del enlace cuando la tarjeta no existe: se muestra bajo el selector hasta elegir una.
  avisoTarjeta?: string | null
}

const CLASE_SELECT =
  'min-h-[52px] w-full appearance-none rounded-md2 bg-card-2 px-4 pr-11 text-base font-medium text-text outline-none disabled:text-text-3'

export default function FormularioMovimiento({
  modo,
  vista,
  inicial,
  tarjetas,
  tarjetasValidas,
  mesActual,
  bloqueado,
  notas,
  enlaceAgregarTarjeta,
  onGuardar,
  onEliminar,
  origen = null,
  aceptar = false,
  avisoTarjeta = null,
}: FormularioMovimientoProps) {
  const { form, cambiar, alternarMes, cambiarFecha, elegirMes, reemplazar } =
    useFormularioMovimiento(inicial)
  const [dictado, setDictado] = useState<string | null>(null)
  const montoRef = useRef<HTMLInputElement>(null)
  const franja = dictado ?? origen
  // "No entendí el monto": el foco va al monto (spec §10), después de pintar.
  useEffect(() => {
    if (franja === NO_ENTENDI_MONTO) montoRef.current?.focus()
  }, [franja])
  const [detalles, setDetalles] = useState(modo === 'editar')
  const simple = !muestraPresupuestos(vista)
  const [masOpciones, setMasOpciones] = useState(
    () => masOpcionesAbiertas(inicial) || avisoTarjeta !== null,
  )
  const esGasto = form.tipo === 'gasto'
  const categorias = useAlmacen((s) => s.categorias)
  const resultado = aDatos(form, tarjetasValidas, categorias)

  // Últimos 24 meses, el más reciente primero; incluye el mes del movimiento si queda fuera.
  const meses = ultimosMeses(mesActual, 24).reverse()
  if (!meses.includes(form.mes)) meses.unshift(form.mes)

  const elegirTarjeta = () => {
    const unica = tarjetas.length === 1 ? (tarjetas[0]?.id ?? null) : null
    cambiar({ metodoPago: 'tc', tarjetaId: form.tarjetaId ?? unica })
  }

  const bloqueMetodo = esGasto ? (
    <fieldset disabled={bloqueado} className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0">
      <div className="flex gap-2" role="group" aria-label="Método de pago">
        <Chip
          icono={Banknote}
          seleccionado={form.metodoPago === 'efectivo'}
          onClick={() => cambiar({ metodoPago: 'efectivo' })}
        >
          Efectivo
        </Chip>
        <Chip icono={CreditCard} seleccionado={form.metodoPago === 'tc'} onClick={elegirTarjeta}>
          Tarjeta
        </Chip>
      </div>
      {form.metodoPago === 'tc' ? (
        <>
          {tarjetas.length === 0 ? (
            <Fila icono={Plus} titulo="Agregar tarjeta" to={enlaceAgregarTarjeta} chevron />
          ) : (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Tarjeta">
              {tarjetas.map((t) => (
                <Chip
                  key={t.id}
                  seleccionado={form.tarjetaId === t.id}
                  onClick={() => cambiar({ tarjetaId: t.id })}
                >
                  {t.nombre}
                </Chip>
              ))}
            </div>
          )}
          {avisoTarjeta !== null && form.tarjetaId === null ? (
            <p role="alert" className="text-sm text-alert">
              {avisoTarjeta}
            </p>
          ) : null}
          <p className="text-sm text-text-2">No cuenta en el saldo hasta que pagues la tarjeta</p>
        </>
      ) : null}
    </fieldset>
  ) : null
  const campoDescripcion = (
    <CampoTexto
      etiqueta="Descripción"
      placeholder={esGasto ? 'Almuerzo, mercado' : 'Salario, venta'}
      value={form.descripcion}
      onChange={(e) => cambiar({ descripcion: e.target.value })}
    />
  )
  const campoFecha = <CampoFecha etiqueta="Fecha" valor={form.fecha} onCambiar={cambiarFecha} />
  const campoMes = (
    <label className="block">
      <span className="mb-1 block text-sm text-text-2">Mes del movimiento</span>
      <span className="relative block">
        <select
          value={form.mes}
          disabled={bloqueado}
          onChange={(e) => elegirMes(e.target.value)}
          className={CLASE_SELECT}
        >
          {meses.map((m) => (
            <option key={m} value={m}>
              {nombreMes(m)}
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
  const bloqueIngreso = esGasto ? null : (
    <>
      <div className="flex gap-2" role="group" aria-label="Tipo de ingreso">
        <Chip
          seleccionado={form.tipoIngreso === 'fijo'}
          onClick={() => cambiar({ tipoIngreso: 'fijo' })}
        >
          Fijo
        </Chip>
        <Chip
          seleccionado={form.tipoIngreso === 'variable'}
          onClick={() => cambiar({ tipoIngreso: 'variable' })}
        >
          Variable
        </Chip>
      </div>
      <CampoTexto
        etiqueta="Fuente"
        placeholder="Empresa, cliente"
        value={form.fuente}
        onChange={(e) => cambiar({ fuente: e.target.value })}
      />
    </>
  )

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        if (!esError(resultado)) onGuardar(resultado)
      }}
    >
      {franja !== null ? (
        <FranjaOrigen texto={franja} escuchando={dictado?.startsWith('Escuchando') ?? false} />
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2" role="group" aria-label="Tipo de movimiento">
          {modo === 'nuevo' ? (
            <>
              <Chip seleccionado={esGasto} onClick={() => cambiar({ tipo: 'gasto' })}>
                Gasto
              </Chip>
              <Chip seleccionado={!esGasto} onClick={() => cambiar({ tipo: 'ingreso' })}>
                Ingreso
              </Chip>
            </>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {modo === 'nuevo' ? <BotonPegar /> : null}
          {modo === 'nuevo' ? (
            <BotonDictar
              onTexto={setDictado}
              onInterpretar={(i, frase) => {
                reemplazar(formDesdeInterpretacion(i, form.mes))
                if (i.metodoPago === 'tc') setMasOpciones(true)
                setDictado(textoOrigen(i, frase))
              }}
            />
          ) : null}
          {simple ? null : (
            <button
              type="button"
              onClick={alternarMes}
              disabled={bloqueado}
              aria-label={`Mes del movimiento: ${nombreMes(form.mes)}. Toca para alternar con el mes anterior`}
              className="flex min-h-[44px] items-center gap-2 rounded-pill bg-card-2 px-4 text-sm font-medium text-text transition duration-150 active:scale-[0.97] disabled:text-text-3"
            >
              Mes: {nombreMes(form.mes, { corto: true })}
              <ArrowLeftRight size={16} strokeWidth={1.75} className="text-text-2" />
            </button>
          )}
        </div>
      </div>

      {notas.length > 0 ? (
        <div className="flex flex-col gap-2 rounded-md2 bg-card-2 px-4 py-3">
          {notas.map((n) => (
            <p key={n} className="flex items-start gap-2 text-sm text-text-2">
              <Info size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" />
              <span>{n}</span>
            </p>
          ))}
        </div>
      ) : null}

      <fieldset disabled={bloqueado} className="m-0 min-w-0 border-0 p-0 disabled:text-text-3">
        <CampoMonto
          grande
          autoFocus={modo === 'nuevo'}
          inputRef={montoRef}
          valor={form.monto}
          onCambiar={(monto) => cambiar({ monto })}
        />
      </fieldset>

      {esGasto ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Categoría">
          {categoriasElegibles(categorias).map((c) => (
            <Chip
              key={c.id}
              icono={iconoCategoria(c.icono)}
              seleccionado={form.categoriaId === c.id}
              onClick={() => cambiar({ categoriaId: c.id })}
            >
              {c.nombre}
            </Chip>
          ))}
        </div>
      ) : null}

      {simple ? (
        <>
          {campoDescripcion}
          {campoFecha}
          <details
            open={masOpciones}
            onToggle={(e) => setMasOpciones(e.currentTarget.open)}
            className="group"
          >
            <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 self-start rounded-md2 text-base font-medium text-text-2 [&::-webkit-details-marker]:hidden">
              <ChevronDown
                size={20}
                strokeWidth={1.75}
                className="-rotate-90 transition-transform duration-150 group-open:rotate-0"
              />
              Más opciones
            </summary>
            <div className="mt-4 flex flex-col gap-4">
              {bloqueMetodo}
              {campoMes}
              {bloqueIngreso}
            </div>
          </details>
        </>
      ) : (
        <>
          {bloqueMetodo}
          <div className="flex flex-col gap-4">
            <button
              type="button"
              aria-expanded={detalles}
              onClick={() => setDetalles((d) => !d)}
              className="flex min-h-[44px] items-center gap-2 self-start rounded-md2 text-base font-medium text-text-2"
            >
              <ChevronDown
                size={20}
                strokeWidth={1.75}
                className={`transition-transform duration-150 ${detalles ? '' : '-rotate-90'}`}
              />
              Más detalles
            </button>
            {detalles ? (
              <div className="flex flex-col gap-4">
                {campoDescripcion}
                {campoFecha}
                {campoMes}
                {bloqueIngreso}
              </div>
            ) : null}
          </div>
        </>
      )}

      <div className="flex flex-col gap-2">
        <BotonPrimario type="submit" disabled={esError(resultado)}>
          {aceptar ? 'Aceptar' : form.monto > 0 ? `Guardar ${formatCOP(form.monto)}` : 'Guardar'}
        </BotonPrimario>
        {onEliminar ? (
          <BotonPeligro onClick={onEliminar}>
            <Trash2 size={20} strokeWidth={1.75} className="mr-2" />
            Eliminar
          </BotonPeligro>
        ) : null}
      </div>
    </form>
  )
}
