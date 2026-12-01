import { useCallback, useEffect, useRef, useState } from 'react'
import { useMatches, useParams } from 'react-router'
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
import { formatCOP } from '../../lib/dinero'
import { esFechaValida, hoy } from '../../lib/fechas'
import { ICONO_TIPO_DEUDA } from '../../lib/iconos'
import { saldoDeuda } from '../../lib/selectores'
import type { Deuda, TipoDeuda } from '../../lib/tipos'
import { useCerrarHoja } from '../../routes/useCerrarHoja'
import { useAlmacen } from '../../store/almacen'
import { useToasts } from '../../store/toasts'

const TIPOS: { id: TipoDeuda; etiqueta: string }[] = [
  { id: 'tarjeta', etiqueta: 'Tarjeta' },
  { id: 'bancario', etiqueta: 'Crédito bancario' },
  { id: 'personal', etiqueta: 'Préstamo personal' },
  { id: 'hipotecario', etiqueta: 'Hipotecario' },
  { id: 'vehiculo', etiqueta: 'Vehículo' },
  { id: 'otro', etiqueta: 'Otro' },
]

// Acepta "2,8" o "2.8"; vacío cuenta como 0. NaN indica texto inválido.
function parsearTasa(texto: string): number {
  const t = texto.trim().replace(',', '.')
  if (t === '') return 0
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : Number.NaN
}

interface FormularioDeudaProps {
  modo: 'nueva' | 'editar'
  deuda: Deuda | undefined
  saldoCalculado: number
  onCerrar: () => void
}

function FormularioDeuda({ modo, deuda, saldoCalculado, onCerrar }: FormularioDeudaProps) {
  const [nombre, setNombre] = useState(deuda?.nombre ?? '')
  const [tipo, setTipo] = useState<TipoDeuda | null>(deuda?.tipo ?? null)
  const [saldo, setSaldo] = useState(modo === 'editar' ? saldoCalculado : 0)
  const [saldoTotal, setSaldoTotal] = useState(deuda?.saldoTotal ?? 0)
  const [cuota, setCuota] = useState(deuda?.cuotaMensual ?? 0)
  const [manejo, setManejo] = useState(deuda?.cuotaManejo ?? 0)
  const [tasa, setTasa] = useState(deuda ? String(deuda.tasaInteres).replace('.', ',') : '')
  const [fecha, setFecha] = useState(deuda?.fechaInicio ?? hoy())
  const [notas, setNotas] = useState(deuda?.notas ?? '')
  const [confirmando, setConfirmando] = useState(false)

  const tasaNum = parsearTasa(tasa)
  const manejoFinal = tipo === 'tarjeta' ? manejo : 0
  // Editar admite saldo 0 (deuda ya pagada: se puede renombrar o dejar la cuota en 0).
  const saldoValido = modo === 'editar' ? saldo >= 0 : saldo > 0
  const valido =
    nombre.trim() !== '' &&
    tipo !== null &&
    saldoValido &&
    !Number.isNaN(tasaNum) &&
    esFechaValida(fecha)
  const pagoMensual = cuota + manejoFinal

  const guardar = () => {
    if (!valido || tipo === null) return
    const antes = useAlmacen.getState().deudas
    const datos = {
      nombre: nombre.trim(),
      tipo,
      saldoTotal: saldoTotal > 0 ? saldoTotal : saldo,
      tasaInteres: tasaNum,
      cuotaMensual: cuota,
      cuotaManejo: manejoFinal,
      fechaInicio: fecha,
      notas: notas.trim(),
    }
    if (modo === 'nueva') {
      useAlmacen.getState().agregarDeuda({ ...datos, saldoRegistrado: saldo })
    } else if (deuda) {
      useAlmacen.getState().editarDeuda(deuda.id, datos)
      if (useAlmacen.getState().deudas === antes) return // falló: el toast ya avisó
      if (saldo !== saldoCalculado && !useAlmacen.getState().corregirSaldoDeuda(deuda.id, saldo)) {
        return // la corrección falló: el toast ya avisó y la hoja sigue abierta
      }
    }
    if (useAlmacen.getState().deudas === antes) return // falló: el toast ya avisó
    useToasts.getState().mostrar(modo === 'nueva' ? 'Deuda guardada' : 'Cambios guardados')
    onCerrar()
  }

  const eliminar = () => {
    if (!deuda) return
    setConfirmando(false)
    useAlmacen.getState().eliminarDeuda(deuda.id)
    if (useAlmacen.getState().deudas.some((d) => d.id === deuda.id)) return
    useToasts.getState().mostrar('Deuda eliminada')
    onCerrar()
  }

  return (
    <div className="flex flex-col gap-4">
      <CampoTexto
        etiqueta="Nombre"
        value={nombre}
        placeholder="Visa, Crédito del carro…"
        onChange={(e) => setNombre(e.target.value)}
      />
      <div>
        <span className="mb-1 block text-sm text-text-2">Tipo</span>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo">
          {TIPOS.map((t) => (
            <Chip
              key={t.id}
              seleccionado={tipo === t.id}
              icono={ICONO_TIPO_DEUDA[t.id]}
              onClick={() => setTipo(t.id)}
            >
              {t.etiqueta}
            </Chip>
          ))}
        </div>
      </div>
      {modo === 'editar' ? (
        <p className="tabular text-sm text-text-2">Saldo calculado: {formatCOP(saldoCalculado)}</p>
      ) : null}
      <CampoMonto
        valor={saldo}
        onCambiar={setSaldo}
        etiqueta={modo === 'editar' ? 'Corregir saldo' : 'Saldo actual'}
      />
      <CampoMonto
        valor={saldoTotal}
        onCambiar={setSaldoTotal}
        etiqueta="Saldo original (opcional)"
      />
      <CampoMonto valor={cuota} onCambiar={setCuota} etiqueta="Cuota mensual" />
      {tipo === 'tarjeta' ? (
        <div>
          <CampoMonto valor={manejo} onCambiar={setManejo} etiqueta="Cuota de manejo" />
          <p className="mt-1 text-sm text-text-2">Se paga cada mes pero no baja el saldo</p>
        </div>
      ) : null}
      <CampoTexto
        etiqueta="Tasa mensual %"
        inputMode="decimal"
        value={tasa}
        placeholder="2,8"
        onChange={(e) => setTasa(e.target.value)}
      />
      {Number.isNaN(tasaNum) ? (
        <p className="text-sm text-alert">Escribe la tasa como número, por ejemplo 2,8</p>
      ) : null}
      <CampoFecha etiqueta="Fecha de inicio" valor={fecha} onCambiar={setFecha} />
      <CampoTexto etiqueta="Notas" value={notas} onChange={(e) => setNotas(e.target.value)} />
      {modo === 'nueva' && pagoMensual > 0 ? (
        <p className="tabular text-sm text-text-2">
          Se agrega a tus fijos desde este mes por {formatCOP(pagoMensual)}
        </p>
      ) : null}
      <BotonPrimario disabled={!valido} onClick={guardar}>
        Guardar
      </BotonPrimario>
      {modo === 'editar' ? (
        <>
          <BotonPeligro onClick={() => setConfirmando(true)}>Eliminar</BotonPeligro>
          <Confirmar
            abierta={confirmando}
            titulo={`¿Eliminar '${deuda?.nombre ?? ''}'?`}
            texto="Su fijo se elimina; los pagos registrados se conservan como gastos."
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

export default function HojaDeuda({ modo }: { modo: 'nueva' | 'editar' }) {
  const matches = useMatches()
  const rutaPadre = matches[matches.length - 2]?.pathname ?? '/deudas'
  const cerrarHoja = useCerrarHoja(rutaPadre)
  // Eliminar también dispara el cierre por "id inexistente": cerrar una sola vez.
  const cerrada = useRef(false)
  const cerrar = useCallback(() => {
    if (cerrada.current) return
    cerrada.current = true
    cerrarHoja()
  }, [cerrarHoja])
  const { id } = useParams()
  const deuda = useAlmacen((s) =>
    modo === 'editar' ? s.deudas.find((d) => d.id === id) : undefined,
  )
  const movimientos = useAlmacen((s) => s.movimientos)
  const falta = modo === 'editar' && deuda === undefined

  useEffect(() => {
    if (falta) cerrar()
  }, [falta, cerrar])

  if (falta) return null

  return (
    <Hoja abierta onCerrar={cerrar} titulo={modo === 'nueva' ? 'Nueva deuda' : 'Editar deuda'}>
      <FormularioDeuda
        key={deuda?.id ?? 'nueva'}
        modo={modo}
        deuda={deuda}
        saldoCalculado={deuda ? saldoDeuda(deuda, movimientos) : 0}
        onCerrar={cerrar}
      />
    </Hoja>
  )
}
