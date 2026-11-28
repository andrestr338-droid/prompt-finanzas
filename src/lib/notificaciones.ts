// Aviso de presupuesto como notificación del sistema (vía service worker).
// Solo si el usuario activó el toggle en Ajustes y dio permiso. Los errores se silencian:
// el toast coral ya se mostró dentro de la app.
import { useAlmacen } from '../store/almacen'

export function soportaNotificaciones(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator
}

export async function pedirPermiso(): Promise<NotificationPermission> {
  if (!soportaNotificaciones()) return 'denied'
  try {
    return await Notification.requestPermission()
  } catch {
    return 'denied'
  }
}

export async function notificarPresupuesto(mensaje: string): Promise<void> {
  try {
    if (!soportaNotificaciones()) return
    if (!useAlmacen.getState().config.notificacionesPresupuesto) return
    if (Notification.permission !== 'granted') return
    const registro = await navigator.serviceWorker.ready
    await registro.showNotification('FinanzasCOP', { body: mensaje, tag: 'presupuesto' })
  } catch {
    // silenciado
  }
}
