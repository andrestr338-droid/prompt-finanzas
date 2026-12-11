import { useState, type ReactNode } from 'react'
import { Outlet } from 'react-router'
import {
  Bell,
  CreditCard,
  Download,
  FileSpreadsheet,
  History,
  Smartphone,
  Tags,
  Trash2,
} from '../../lib/iconos'
import {
  BotonPeligro,
  BotonSecundario,
  CampoMonto,
  CampoTexto,
  Chip,
  Confirmar,
  Fila,
  Hoja,
  Pantalla,
  Toggle,
} from '../../components/ui'
import { compartirODescargar, exportarCSV, exportarJSON } from '../../lib/exportar'
import { formatFechaLarga } from '../../lib/fechas'
import { muestraNotificaciones } from '../../lib/modo'
import { hayDatosV1 } from '../../lib/migracion'
import type { Tema } from '../../lib/tema'
import { pedirPermiso, soportaNotificaciones } from '../../lib/notificaciones'
import { useMes } from '../../routes/useMes'
import { almacenActual, useAlmacen } from '../../store/almacen'
import { CLAVE_MIGRADO } from '../../store/persistencia'
import { useToasts } from '../../store/toasts'
import ChipsPorcentaje from '../categorias/ChipsPorcentaje'
import FilaModo from './FilaModo'
import ImportarRespaldo from './ImportarRespaldo'

const OPCIONES_TEMA: [Tema, string][] = [
  ['oscuro', 'Oscuro'],
  ['claro', 'Claro'],
  ['auto', 'Automático'],
]

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="mb-6">
      <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-text-3">{titulo}</h2>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  )
}

// Campos con estado local: el padre los remonta (key) cuando cambia el valor guardado,
// así un import o una migración no deja valores viejos que un blur reescribiría.
function PerfilCampos() {
  const inicial = useAlmacen.getState().config
  const [nombre, setNombre] = useState(inicial.nombreUsuario)
  const [ingreso, setIngreso] = useState(inicial.ingresoMensualRef)
  return (
    <>
      <CampoTexto
        etiqueta="Nombre"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        onBlur={() => {
          const actual = useAlmacen.getState().config.nombreUsuario
          if (nombre.trim() !== actual)
            useAlmacen.getState().actualizarConfig({ nombreUsuario: nombre.trim() })
        }}
      />
      <CampoMonto
        etiqueta="Ingreso mensual de referencia"
        valor={ingreso}
        onCambiar={setIngreso}
        onBlur={() => {
          if (ingreso !== useAlmacen.getState().config.ingresoMensualRef)
            useAlmacen.getState().actualizarConfig({ ingresoMensualRef: ingreso })
        }}
      />
    </>
  )
}

function fechaMigracion(): string | null {
  try {
    const iso = localStorage.getItem(CLAVE_MIGRADO)
    if (!iso) return null
    const d = new Date(iso) // es un instante: new Date(iso) es correcto
    if (Number.isNaN(d.getTime())) return null
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const dd = String(d.getDate()).padStart(2, '0')
    return formatFechaLarga(`${d.getFullYear()}-${mm}-${dd}`)
  } catch {
    return null
  }
}

function leerHayV1(): boolean {
  try {
    return hayDatosV1(localStorage)
  } catch {
    return false
  }
}

export default function Ajustes() {
  const { conMes } = useMes()
  const config = useAlmacen((s) => s.config)
  const tarjetas = useAlmacen((s) => s.tarjetas)
  const nListas = useAlmacen((s) => s.listas.length)
  const [rehaciendo, setRehaciendo] = useState(false)
  const [borrando, setBorrando] = useState(false)
  const [confirmacion, setConfirmacion] = useState('')
  const soporta = soportaNotificaciones()
  const hayV1 = leerHayV1()
  const migrado = fechaMigracion()

  const exportar = async (tipo: 'json' | 'csv') => {
    const a = almacenActual(useAlmacen.getState())
    const otras = useAlmacen.getState().otrasListas
    const archivo = tipo === 'json' ? exportarJSON(a, otras, new Date()) : exportarCSV(a)
    const r = await compartirODescargar(
      archivo.nombre,
      archivo.contenido,
      tipo === 'json' ? 'application/json' : 'text/csv',
    )
    if (r !== 'cancelado') useToasts.getState().mostrar('Respaldo listo')
  }

  const cambiarNotificaciones = async (activar: boolean) => {
    if (!activar) {
      useAlmacen.getState().actualizarConfig({ notificacionesPresupuesto: false })
      return
    }
    const permiso = await pedirPermiso()
    if (permiso === 'granted') {
      useAlmacen.getState().actualizarConfig({ notificacionesPresupuesto: true })
    } else if (permiso === 'denied') {
      useToasts.getState().mostrar('Permiso denegado en el sistema', 'alerta')
    }
  }

  const rehacer = () => {
    setRehaciendo(false)
    if (useAlmacen.getState().rehacerMigracion()) useToasts.getState().mostrar('Migración rehecha')
  }

  const cerrarBorrar = () => {
    setBorrando(false)
    setConfirmacion('')
  }

  const borrar = () => {
    if (confirmacion !== 'BORRAR') return
    cerrarBorrar()
    if (useAlmacen.getState().borrarTodo()) useToasts.getState().mostrar('Datos borrados')
  }

  return (
    <>
      <Pantalla titulo="Ajustes">
        <Seccion titulo="Perfil">
          <div className="flex flex-col gap-4 rounded-md2 bg-card p-4">
            <PerfilCampos key={`${config.nombreUsuario}|${config.ingresoMensualRef}`} />
            <div>
              <span className="mb-1 block text-sm text-text-2">Estrategia de deuda</span>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Estrategia de deuda">
                <Chip
                  seleccionado={config.estrategiaDeuda === 'nieve'}
                  onClick={() =>
                    useAlmacen.getState().actualizarConfig({ estrategiaDeuda: 'nieve' })
                  }
                >
                  Bola de nieve
                </Chip>
                <Chip
                  seleccionado={config.estrategiaDeuda === 'avalancha'}
                  onClick={() =>
                    useAlmacen.getState().actualizarConfig({ estrategiaDeuda: 'avalancha' })
                  }
                >
                  Avalancha
                </Chip>
              </div>
            </div>
          </div>
        </Seccion>

        <Seccion titulo="Tarjetas">
          <Fila
            icono={CreditCard}
            titulo="Tarjetas"
            subtitulo={`${tarjetas.length} ${tarjetas.length === 1 ? 'tarjeta' : 'tarjetas'}`}
            to={conMes('/ajustes/tarjetas')}
            chevron
          />
        </Seccion>

        <Seccion titulo="Categorías">
          <Fila
            icono={Tags}
            titulo="Categorías"
            subtitulo="Nombres, iconos, presupuestos y avisos"
            to={conMes('/categorias')}
            chevron
          />
        </Seccion>

        {muestraNotificaciones(config.modo) ? (
          <Seccion titulo="Notificaciones">
            {soporta ? (
              <div className="rounded-md2 bg-card px-4">
                <Toggle
                  etiqueta="Avisos de presupuesto"
                  descripcion="Solo con la app abierta, al guardar el gasto que cruza la línea"
                  activo={config.notificacionesPresupuesto}
                  onCambiar={(v) => void cambiarNotificaciones(v)}
                />
              </div>
            ) : (
              <Fila
                icono={Bell}
                titulo="Avisos de presupuesto"
                subtitulo="No disponible en este navegador"
              />
            )}
            <div className="rounded-md2 bg-card p-4">
              <span className="mb-2 block text-sm text-text-2">
                Porcentajes por defecto para categorías nuevas
              </span>
              <ChipsPorcentaje
                etiqueta="Porcentajes por defecto para categorías nuevas"
                valor={config.avisosPorDefecto}
                onCambiar={(avisos) => useAlmacen.getState().fijarAvisosPorDefecto(avisos)}
              />
              <p className="mt-2 text-xs text-text-2">
                Cada categoría puede cambiar los suyos en su hoja.
              </p>
            </div>
            <div className="rounded-md2 bg-card px-4">
              <Toggle
                etiqueta="Sonido"
                descripcion="En la notificación del iPhone"
                activo={config.sonidoAvisos}
                onCambiar={(sonidoAvisos) =>
                  useAlmacen.getState().actualizarConfig({ sonidoAvisos })
                }
              />
            </div>
            <Fila
              icono={Bell}
              titulo="Probar un aviso"
              subtitulo="Manda uno de ejemplo ahora"
              onClick={() => useAlmacen.getState().probarAviso()}
            />
          </Seccion>
        ) : null}

        <Seccion titulo="Apariencia">
          <FilaModo />
          <div className="flex flex-wrap gap-2" role="group" aria-label="Apariencia">
            {OPCIONES_TEMA.map(([tema, etiqueta]) => (
              <Chip
                key={tema}
                variante="lleno"
                seleccionado={config.tema === tema}
                onClick={() => useAlmacen.getState().actualizarConfig({ tema })}
              >
                {etiqueta}
              </Chip>
            ))}
          </div>
        </Seccion>

        <Seccion titulo="Datos">
          <Fila
            icono={Download}
            titulo="Exportar JSON"
            onClick={() => void exportar('json')}
            chevron
          />
          <Fila
            icono={FileSpreadsheet}
            titulo="Exportar CSV"
            onClick={() => void exportar('csv')}
            chevron
          />
          <Fila
            icono={Smartphone}
            titulo="Atajos de iOS"
            subtitulo="Apple Pay, dictado y gasto rápido"
            to={conMes('/ajustes/atajos')}
            chevron
          />
          <ImportarRespaldo />
          {hayV1 ? (
            <Fila
              icono={History}
              titulo="Rehacer migración desde la versión anterior"
              onClick={() => setRehaciendo(true)}
              chevron
            />
          ) : null}
          <Fila icono={Trash2} titulo="Borrar todo" peligro onClick={() => setBorrando(true)} />
        </Seccion>

        <Seccion titulo="Acerca de">
          <div className="rounded-md2 bg-card px-4 py-3">
            <p className="text-base font-medium text-text">
              Versión {import.meta.env.VITE_APP_VERSION}
            </p>
            {migrado ? <p className="mt-1 text-sm text-text-2">Migrado el {migrado}</p> : null}
          </div>
        </Seccion>
      </Pantalla>

      <Confirmar
        abierta={rehaciendo}
        titulo="Rehacer migración"
        texto={`Se vuelve a leer la versión anterior y se reemplaza lo actual en ${nListas === 1 ? 'tu lista' : `todas tus listas (${nListas})`}. Se guarda una copia de seguridad antes.`}
        etiquetaConfirmar="Rehacer"
        peligro
        onConfirmar={rehacer}
        onCancelar={() => setRehaciendo(false)}
      />

      {/* Confirmar no aloja campos: Borrar todo usa una Hoja propia con el campo BORRAR. */}
      <Hoja abierta={borrando} onCerrar={cerrarBorrar} titulo="Borrar todo">
        <div className="flex flex-col gap-4">
          <p className="text-sm text-text-2">
            {nListas === 1
              ? 'Se borra tu lista y sus datos, y los ajustes de esta versión.'
              : `Se borran todas tus listas (${nListas}) y sus datos, y los ajustes de esta versión.`}{' '}
            Antes se guarda una copia de seguridad.
          </p>
          <CampoTexto
            etiqueta="Escribe BORRAR para confirmar"
            value={confirmacion}
            autoCapitalize="characters"
            autoComplete="off"
            onChange={(e) => setConfirmacion(e.target.value)}
          />
          <BotonPeligro disabled={confirmacion !== 'BORRAR'} onClick={borrar}>
            Borrar todo
          </BotonPeligro>
          <BotonSecundario onClick={cerrarBorrar}>Cancelar</BotonSecundario>
        </div>
      </Hoja>

      <Outlet />
    </>
  )
}
