import { KEYS } from '@/store/localStorage.js'

const CLAVES_V1 = [...Object.values(KEYS), 'fc_banner_dismissed']

export function construirRespaldoV1(storage = localStorage) {
  const datos = {}
  for (const clave of CLAVES_V1) {
    const raw = storage.getItem(clave)
    if (raw === null || raw === undefined) {
      datos[clave] = null
      continue
    }
    try {
      datos[clave] = JSON.parse(raw)
    } catch {
      datos[clave] = raw
    }
  }
  return {
    formato: 'fc-respaldo-v1',
    exportadoEn: new Date().toISOString(),
    datos,
  }
}

function fechaLocal() {
  const d = new Date()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

export async function compartirRespaldoV1() {
  const respaldo = construirRespaldoV1()
  const contenido = JSON.stringify(respaldo, null, 2)
  const nombre = `finanzas-cop-respaldo-${fechaLocal()}.json`
  const file = new File([contenido], nombre, { type: 'application/json' })

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Respaldo FinanzasCOP' })
      return 'compartido'
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelado'
      throw e
    }
  }

  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'descargado'
}
