import { useState } from 'react'
import { MemoryRouter } from 'react-router'
import { Car, Receipt, Settings } from 'lucide-react'
import {
  BarraProgreso,
  BotonPeligro,
  BotonPrimario,
  BotonSecundario,
  CampoFecha,
  CampoMonto,
  CampoTexto,
  Chip,
  Confirmar,
  EstadoVacio,
  FondoAurora,
  Fila,
  Hoja,
  Pantalla,
  SelectorMes,
  Tarjeta,
  TarjetaVidrio,
  Toast,
  Toggle,
} from '../../components/ui'
import { formatCOP } from '../../lib/dinero'
import { useToasts } from '../../store/toasts'

// Página temporal para revisar los componentes base (se borra en la Tarea 22).
export default function Muestra() {
  const [mes, setMes] = useState('2026-11')
  const [hoja, setHoja] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const [monto, setMonto] = useState(0)
  const [activo, setActivo] = useState(true)
  const [chip, setChip] = useState(true)
  const [fecha, setFecha] = useState('2026-11-27')
  const [texto, setTexto] = useState('')
  const mostrar = (m: string, t?: 'normal' | 'alerta') => useToasts.getState().mostrar(m, t)

  return (
    <MemoryRouter>
      <FondoAurora />
      <Pantalla
        cabecera={<SelectorMes mes={mes} onCambiar={setMes} mesActual="2026-11" />}
        accion={
          <button
            type="button"
            aria-label="Ajustes"
            className="flex h-11 w-11 items-center justify-center rounded-pill bg-card-2 text-text"
          >
            <Settings size={20} strokeWidth={1.75} />
          </button>
        }
      >
        <div className="flex flex-col gap-3">
          <TarjetaVidrio>
            <p className="text-xs font-medium uppercase tracking-[0.06em] text-text-2">Saldo</p>
            <p className="tabular glow-texto mt-1 text-[40px] font-semibold tracking-[-0.02em] text-neon">
              {formatCOP(1284500)}
            </p>
          </TarjetaVidrio>
          <Tarjeta>
            <p className="mb-2 text-xs font-medium uppercase tracking-[0.06em] text-text-2">
              Presupuestos
            </p>
            <BarraProgreso pct={45} />
            <div className="h-3" />
            <BarraProgreso pct={84} alerta />
          </Tarjeta>
          <Fila icono={Receipt} titulo="Mercado" subtitulo="Hoy" valor={formatCOP(-86500)} />
          <Fila icono={Car} titulo="Arriendo" valor={formatCOP(-1200000)} to="/x" chevron />
          <Fila titulo="Con acción" onClick={() => mostrar('Fila tocada')} />
          <div className="flex flex-wrap gap-2">
            <Chip seleccionado={chip} icono={Receipt} onClick={() => setChip(!chip)}>
              Varios
            </Chip>
            <Chip seleccionado={!chip} onClick={() => setChip(!chip)}>
              Casa
            </Chip>
          </div>
          <Tarjeta>
            <Toggle
              activo={activo}
              onCambiar={setActivo}
              etiqueta="Recordatorios"
              descripcion="Avisarme antes del vencimiento"
            />
          </Tarjeta>
          <CampoMonto valor={monto} onCambiar={setMonto} />
          <CampoTexto etiqueta="Descripción" value={texto} onChange={(e) => setTexto(e.target.value)} />
          <CampoFecha valor={fecha} onCambiar={setFecha} etiqueta="Fecha" />
          <BotonPrimario onClick={() => setHoja(true)}>Abrir hoja</BotonPrimario>
          <BotonSecundario onClick={() => mostrar('Guardado')}>Toast normal</BotonSecundario>
          <BotonSecundario onClick={() => mostrar('Presupuesto al 84 %', 'alerta')}>
            Toast alerta
          </BotonSecundario>
          <BotonPeligro onClick={() => setConfirmar(true)}>Eliminar</BotonPeligro>
          <BotonPrimario cargando>Cargando</BotonPrimario>
          <EstadoVacio
            icono={Receipt}
            titulo="Sin gastos este mes"
            texto="Registra tu primer gasto con el botón de abajo."
            accion={{ etiqueta: 'Agregar gasto', onClick: () => setHoja(true) }}
          />
        </div>
      </Pantalla>
      <Hoja abierta={hoja} onCerrar={() => setHoja(false)} titulo="Agregar gasto">
        <div className="flex flex-col gap-4">
          <CampoMonto valor={monto} onCambiar={setMonto} autoFocus grande />
          <BotonPrimario onClick={() => setHoja(false)}>Guardar</BotonPrimario>
        </div>
      </Hoja>
      <Confirmar
        abierta={confirmar}
        titulo="¿Eliminar 'Arriendo'?"
        texto="No se puede deshacer."
        etiquetaConfirmar="Eliminar"
        peligro
        onConfirmar={() => setConfirmar(false)}
        onCancelar={() => setConfirmar(false)}
      />
      <Toast />
    </MemoryRouter>
  )
}
