import { useLocation, useNavigate } from 'react-router'
import { ClipboardPaste } from '../lib/iconos'
import { useMes } from '../routes/useMes'
import { useToasts } from '../store/toasts'
import { BotonRedondo } from './ui'

// "Pegar del atajo": en la app instalada el atajo copia el enlace al portapapeles; aquí se lee y se
// abre /nuevo con esos parámetros, el mismo camino (y la misma confirmación) que el enlace.
export default function BotonPegar() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { conMes } = useMes()
  if (!navigator.clipboard?.readText) return null

  const pegar = async () => {
    const toasts = useToasts.getState()
    try {
      const texto = await navigator.clipboard.readText()
      const modulo = await import('../lib/atajo').catch(() => null)
      if (modulo === null) return toasts.mostrar('No se pudo cargar el atajo', 'alerta')
      const { destinoPegar, leerDesdeTexto, queryDeParametros } = modulo
      const p = leerDesdeTexto(texto)
      if (p === null) return toasts.mostrar('El portapapeles no trae un gasto')
      // `pegado` avisa a la hoja ya abierta que llegó un enlace nuevo.
      const { to, replace } = destinoPegar(pathname, queryDeParametros(p))
      void navigate(conMes(to), { replace, state: { pegado: Date.now() } })
    } catch {
      toasts.mostrar('No pude leer el portapapeles. Pégalo en la descripción')
    }
  }

  return <BotonRedondo icono={ClipboardPaste} etiqueta="Pegar del atajo" onClick={() => void pegar()} />
}
