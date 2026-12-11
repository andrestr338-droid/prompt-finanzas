import { useEffect, useRef, useState } from 'react'
import { BotonRedondo } from '../../components/ui'
import { hoy } from '../../lib/fechas'
import { Mic } from '../../lib/iconos'
import type { Interpretacion } from '../../lib/voz'
import { useAlmacen } from '../../store/almacen'
import { useToasts } from '../../store/toasts'

// Si el permiso o la API fallan, el botón se oculta el resto de la sesión (spec §10).
let falloEnSesion = false

const constructor = (): (new () => ReconocimientoVoz) | undefined =>
  typeof window === 'undefined'
    ? undefined
    : (window.SpeechRecognition ?? window.webkitSpeechRecognition)

interface BotonDictarProps {
  // Texto en vivo mientras escucha ('' o null cuando termina).
  onTexto: (texto: string | null) => void
  onInterpretar: (i: Interpretacion, frase: string) => void
}

export default function BotonDictar({ onTexto, onInterpretar }: BotonDictarProps) {
  const [visible, setVisible] = useState(() => !falloEnSesion && constructor() !== undefined)
  const reconocimiento = useRef<ReconocimientoVoz | null>(null)

  const soltar = () => {
    const r = reconocimiento.current
    if (!r) return
    reconocimiento.current = null
    r.onresult = null
    r.onerror = null
    r.onend = null
    try {
      r.abort()
    } catch {
      // ya estaba detenido
    }
  }
  // Al desmontar (cerrar la hoja) se deja de escuchar y no se interpreta nada más.
  useEffect(() => soltar, [])
  if (!visible) return null

  const fallar = () => {
    soltar()
    falloEnSesion = true
    setVisible(false)
    onTexto(null)
    useToasts.getState().mostrar('No se pudo escuchar. Usa el atajo Dictar de Ajustes')
  }

  const dictar = () => {
    const Reconocimiento = constructor()
    if (!Reconocimiento) return fallar()
    soltar()
    try {
      const r = new Reconocimiento()
      r.lang = 'es-CO'
      r.interimResults = true
      r.continuous = false
      let final = ''
      r.onresult = (e) => {
        let provisional = ''
        for (let k = e.resultIndex; k < e.results.length; k++) {
          const resultado = e.results[k]
          const texto = resultado?.[0]?.transcript ?? ''
          if (resultado?.isFinal) final += texto
          else provisional += texto
        }
        const visto = (final + provisional).trim()
        onTexto(`Escuchando… «${visto}»`)
      }
      r.onerror = () => fallar()
      r.onend = () => {
        if (reconocimiento.current !== r) return
        const frase = final.trim()
        if (!frase) return onTexto(null)
        // El intérprete se carga recién al terminar de dictar (mantiene liviana la carga inicial).
        void import('../../lib/voz')
          .then(({ interpretarFrase }) => {
            if (reconocimiento.current !== r) return
            const e = useAlmacen.getState()
            onInterpretar(
              interpretarFrase(frase, {
                categorias: e.categorias,
                tarjetas: e.tarjetas,
                movimientos: e.movimientos,
                hoy: hoy(),
              }),
              frase,
            )
          })
          .catch(fallar)
      }
      reconocimiento.current = r
      onTexto('Escuchando…')
      r.start()
    } catch {
      fallar()
    }
  }

  return <BotonRedondo icono={Mic} etiqueta="Dictar" onClick={dictar} />
}
