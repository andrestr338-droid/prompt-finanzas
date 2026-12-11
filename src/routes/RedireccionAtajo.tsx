import { useEffect, useRef, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { CLAVES_ATAJO } from '../lib/atajoClaves'
import { normalizar } from '../lib/numerales'
import { useAlmacen } from '../store/almacen'
import { useToasts } from '../store/toasts'

// Atajos de la PWA y de iOS (/?add=gasto|ingreso&…, /?voz=…): abre la hoja de nuevo movimiento
// con los mismos parámetros. `lista` se resuelve aquí (cambia de lista antes de abrir la hoja).
export default function RedireccionAtajo() {
  const [params] = useSearchParams()
  const add = params.get('add')
  const entra = add === 'gasto' || add === 'ingreso' || params.has('voz')
  const lista = params.get('lista')?.trim() || null
  const [listo, setListo] = useState(lista === null)
  const hecho = useRef(false)

  useEffect(() => {
    if (!entra || hecho.current) return
    hecho.current = true
    if (lista !== null) {
      const estado = useAlmacen.getState()
      const buscada = normalizar(lista)
      const encontrada = estado.listas.find((l) => normalizar(l.nombre) === buscada)
      if (encontrada) estado.cambiarLista(encontrada.id)
      else useToasts.getState().mostrar(`No existe la lista "${lista}"`)
    }
    setListo(true)
  }, [entra, lista])

  if (!entra || !listo) return null
  const destino = new URLSearchParams()
  for (const k of CLAVES_ATAJO) {
    const v = params.get(k)
    if (k !== 'lista' && v !== null) destino.set(k, v)
  }
  const mes = params.get('mes')
  if (mes !== null) destino.set('mes', mes)
  return <Navigate to={`/nuevo?${destino.toString()}`} replace />
}
