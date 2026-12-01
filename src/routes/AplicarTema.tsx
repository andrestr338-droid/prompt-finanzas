import { useTema } from '../lib/useTema'

// Mantiene data-tema y la meta theme-color en toda la app (no solo en las pantallas que piden el tema).
// Se monta después de cargar el almacén para no pisar el tema que fijó el script de index.html.
export default function AplicarTema() {
  useTema()
  return null
}
