import { useState } from 'react'
import {
  BotonPrimario,
  BotonSecundario,
  CampoMonto,
  CampoTexto,
  FondoAurora,
  Segmentado,
} from '../../components/ui'
import { MODOS, descripcionModo, type Modo } from '../../lib/modo'
import { useAlmacen } from '../../store/almacen'

export default function Onboarding() {
  const [paso, setPaso] = useState<'datos' | 'modo'>('datos')
  const [nombre, setNombre] = useState('')
  const [ingreso, setIngreso] = useState(0)
  const [modo, setModo] = useState<Modo>('simple')

  const empezar = () => {
    useAlmacen.getState().actualizarConfig({
      nombreUsuario: nombre.trim(),
      ingresoMensualRef: ingreso,
      modo,
      onboardingCompleto: true,
    })
  }

  return (
    <>
      <FondoAurora />
      <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center gap-6 px-5 py-10">
        {paso === 'datos' ? (
          <>
            <div>
              <h1 className="text-[32px] font-semibold text-text">Hola</h1>
              <p className="mt-2 text-base text-text-2">
                Dos datos opcionales para empezar. Puedes cambiarlos en Ajustes.
              </p>
            </div>
            <CampoTexto
              etiqueta="Nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
            <CampoMonto
              etiqueta="Ingreso mensual de referencia"
              valor={ingreso}
              onCambiar={setIngreso}
            />
            <BotonPrimario onClick={() => setPaso('modo')}>Siguiente</BotonPrimario>
          </>
        ) : (
          <>
            <div>
              <h1 className="text-[32px] font-semibold text-text">¿Cómo quieres verla?</h1>
              <p className="mt-2 text-base text-text-2">
                Puedes cambiarlo cuando quieras en Ajustes o en Más. Tus datos no cambian.
              </p>
            </div>
            <Segmentado
              etiqueta="Modo"
              opciones={MODOS.map((m) => ({ id: m.id, nombre: m.nombre }))}
              valor={modo}
              onCambiar={setModo}
            />
            <p className="text-sm text-text-2">{descripcionModo(modo)}</p>
            <BotonPrimario onClick={empezar}>Empezar</BotonPrimario>
            <BotonSecundario onClick={() => setPaso('datos')}>Atrás</BotonSecundario>
          </>
        )}
      </main>
    </>
  )
}
