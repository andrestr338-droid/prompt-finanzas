import { useNavigate } from 'react-router'
import { ClipboardPaste } from '../lib/iconos'
import { useMes } from '../routes/useMes'
import { useToasts } from '../store/toasts'
import { BotonRedondo } from './ui'

// "Pegar del atajo": en la app instalada el atajo copia el enlace al portapapeles; aquí se lee y se
// abre /nuevo con esos parámetros, el mismo camino (y la misma confirmación) que el enlace.
export default function BotonPegar() {
  const navigate = useNavigate()
  const { conMes } = useMes()
  if (!navigator.clipboard?.readText) return null

  const pegar = async () => {
    const toasts = useToasts.getState()
    try {
      const texto = await navigator.clipboard.readText()
      const { leerDesdeTexto, queryDeParametros } = await import('../lib/atajo')
      const p = leerDesdeTexto(texto)
      if (p === null) return toasts.mostrar('El portapapeles no trae un gasto')
      // `pegado` avisa a la hoja ya abierta que llegó un enlace nuevo.
      void navigate(conMes(`/nuevo?${queryDeParametros(p)}`), { state: { pegado: Date.now() } })
    } catch {
      toasts.mostrar('No pude leer el portapapeles. Pégalo en la descripción')
    }
  }

  return <BotonRedondo icono={ClipboardPaste} etiqueta="Pegar del atajo" onClick={() => void pegar()} />
}
