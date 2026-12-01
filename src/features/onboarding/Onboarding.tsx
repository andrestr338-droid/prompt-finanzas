import { useState } from 'react'
import { BotonPrimario, CampoMonto, CampoTexto, FondoAurora } from '../../components/ui'
import { useAlmacen } from '../../store/almacen'

export default function Onboarding() {
  const [nombre, setNombre] = useState('')
  const [ingreso, setIngreso] = useState(0)

  const empezar = () => {
    useAlmacen.getState().actualizarConfig({
      nombreUsuario: nombre.trim(),
      ingresoMensualRef: ingreso,
      onboardingCompleto: true,
    })
  }

  return (
    <>
      <FondoAurora />
      <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center gap-6 px-5 py-10">
        <div>
          <h1 className="text-[32px] font-semibold text-text">Hola</h1>
          <p className="mt-2 text-base text-text-2">
            Dos datos opcionales para empezar. Puedes cambiarlos en Ajustes.
          </p>
        </div>
        <CampoTexto etiqueta="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <CampoMonto etiqueta="Ingreso mensual de referencia" valor={ingreso} onCambiar={setIngreso} />
        <BotonPrimario onClick={empezar}>Empezar</BotonPrimario>
      </main>
    </>
  )
}
