import { useRef, useState } from 'react'
import { Upload } from '../../lib/iconos'
import { Confirmar, Fila } from '../../components/ui'
import { interpretarImportacion, resumenImportacion } from '../../lib/exportar'
import type { Almacen } from '../../lib/tipos'
import { useAlmacen } from '../../store/almacen'
import { useToasts } from '../../store/toasts'

interface Pendiente {
  almacen: Almacen
  origen: 'v1' | 'v2' | 'v3'
}

// Fila "Importar JSON": elige archivo, lo interpreta y pide confirmación antes de reemplazar.
export default function ImportarRespaldo() {
  const entrada = useRef<HTMLInputElement>(null)
  const [pendiente, setPendiente] = useState<Pendiente | null>(null)

  const alElegir = async (archivo: File | undefined) => {
    if (!archivo) return
    let texto: string
    try {
      texto = await archivo.text()
    } catch {
      useToasts.getState().mostrar('No se pudo leer el archivo', 'alerta')
      return
    }
    const r = interpretarImportacion(texto, new Date())
    if (!r.ok) {
      useToasts.getState().mostrar(r.error, 'alerta')
      return
    }
    setPendiente({ almacen: r.almacen, origen: r.origen })
  }

  const confirmar = () => {
    if (!pendiente) return
    const ok = useAlmacen.getState().reemplazarAlmacen(pendiente.almacen)
    setPendiente(null)
    if (ok) useToasts.getState().mostrar('Datos importados')
  }

  const texto = pendiente
    ? `${pendiente.origen === 'v1' ? 'Respaldo de la versión anterior: ' : ''}${resumenImportacion(pendiente.almacen)}. Reemplaza todo lo que tienes ahora. Se guarda una copia de seguridad.`
    : undefined

  return (
    <>
      <Fila icono={Upload} titulo="Importar JSON" onClick={() => entrada.current?.click()} chevron />
      <input
        ref={entrada}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const archivo = e.target.files?.[0]
          e.target.value = ''
          void alElegir(archivo)
        }}
      />
      <Confirmar
        abierta={pendiente !== null}
        titulo="Importar respaldo"
        texto={texto}
        etiquetaConfirmar="Importar"
        peligro
        onConfirmar={confirmar}
        onCancelar={() => setPendiente(null)}
      />
    </>
  )
}
