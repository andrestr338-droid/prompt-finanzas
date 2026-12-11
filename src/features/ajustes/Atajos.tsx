import { useNavigate } from 'react-router'
import { BotonRedondo, BotonSecundario, Pantalla, Tarjeta } from '../../components/ui'
import { ChevronLeft, Copy, TriangleAlert } from '../../lib/iconos'
import { useMes } from '../../routes/useMes'
import { useToasts } from '../../store/toasts'

interface Bloque {
  titulo: string
  nota?: string
  notaInstalada?: boolean
  pasos: string[]
  enlace: string
}

const NOTA_INSTALADA =
  "Si usas la app instalada, deja solo 'Copiar al portapapeles' (quita o desactiva 'Abrir URL'); luego abre la app y toca Pegar: el gasto llega listo para aceptar."

function bloques(origen: string): Bloque[] {
  return [
    {
      titulo: 'Compras con Apple Pay',
      nota: 'Requiere iOS 17 o superior. El monto llega en la moneda de la compra; si es en dólares, corrígelo al aceptar.',
      pasos: [
        'Abre Atajos y ve a Automatización.',
        'Toca Nueva automatización y elige Transacción.',
        'Elige la tarjeta y activa Ejecutar inmediatamente.',
        'Agrega la acción Copiar al portapapeles con el mismo texto del enlace de abajo.',
        'Agrega la acción Abrir URL y pega el enlace de abajo.',
        'En el enlace, cambia TuTarjeta por el nombre de la tarjeta en la app y deja Cantidad y Comerciante como variables del atajo.',
      ],
      notaInstalada: true,
      enlace: `${origen}/?add=gasto&monto=[Cantidad]&desc=[Comerciante]&metodo=tc&tarjeta=TuTarjeta&auto=1`,
    },
    {
      titulo: 'Dictar un gasto',
      pasos: [
        'Abre Atajos y crea un atajo nuevo.',
        'Agrega la acción Dictar texto y elige español.',
        'Agrega la acción Copiar al portapapeles con el mismo texto del enlace de abajo.',
        'Agrega la acción Abrir URL y pega el enlace de abajo; en voz usa el Texto dictado.',
        'Ponlo en la pantalla de inicio o en el botón de acción.',
      ],
      notaInstalada: true,
      enlace: `${origen}/?voz=[Texto dictado]`,
    },
    {
      titulo: 'Gasto rápido',
      pasos: ['Agrega a la pantalla de inicio un atajo con la acción Abrir URL y este enlace.'],
      enlace: `${origen}/?add=gasto`,
    },
  ]
}

async function copiar(enlace: string) {
  const toasts = useToasts.getState()
  try {
    if (!navigator.clipboard) throw new Error('sin portapapeles')
    await navigator.clipboard.writeText(enlace)
    toasts.mostrar('Enlace copiado')
  } catch {
    toasts.mostrar('No se pudo copiar')
  }
}

export default function Atajos() {
  const navigate = useNavigate()
  const { conMes } = useMes()
  const atras = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) void navigate(-1)
    else void navigate(conMes('/ajustes'), { replace: true })
  }
  return (
    <Pantalla
      cabecera={
        <div className="flex items-center gap-3">
          <BotonRedondo icono={ChevronLeft} etiqueta="Atrás" onClick={atras} />
          <h1 className="truncate text-[22px] font-semibold text-text">Atajos de iOS</h1>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <Tarjeta className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-alert">
            <TriangleAlert size={20} strokeWidth={1.75} />
            <h2 className="text-base font-semibold">Antes de usar los atajos</h2>
          </div>
          <p className="text-sm text-alert">
            En iPhone, Abrir URL abre Safari, y la app instalada en la pantalla de inicio guarda
            sus datos aparte. Un gasto registrado desde un atajo queda en la copia de Safari, no
            en la instalada.
          </p>
          <p className="text-sm text-text-2">
            Con la app instalada, la solución es el botón Pegar (en Inicio y en la hoja de nuevo
            gasto): el atajo copia el enlace y tú lo pegas en la app. Si se abre Safari, no aceptes
            el gasto ahí: quedaría en la copia de Safari y Pegar lo registraría otra vez. Hay que
            comprobarlo en un iPhone real.
          </p>
        </Tarjeta>
        {bloques(window.location.origin).map((b) => (
          <Tarjeta key={b.titulo} className="flex flex-col gap-3">
            <h2 className="text-base font-semibold text-text">{b.titulo}</h2>
            <ol className="m-0 flex list-decimal flex-col gap-2 pl-5 text-sm text-text-2">
              {b.pasos.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ol>
            {b.nota ? <p className="text-sm text-text-2">{b.nota}</p> : null}
            {b.notaInstalada ? <p className="text-sm text-text-2">{NOTA_INSTALADA}</p> : null}
            <p className="break-all rounded-md2 bg-card-2 px-4 py-3 text-sm text-text">{b.enlace}</p>
            <BotonSecundario onClick={() => void copiar(b.enlace)}>
              <Copy size={20} strokeWidth={1.75} className="mr-2" />
              Copiar enlace
            </BotonSecundario>
          </Tarjeta>
        ))}
      </div>
    </Pantalla>
  )
}
