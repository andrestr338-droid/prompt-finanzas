import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import './index.css'
import { iniciarAlmacen } from './store/almacen'
import { fijarAvisosIniciales } from './routes/arranque'
import { router } from './routes/router'

const { avisos } = iniciarAlmacen()
fijarAvisosIniciales(avisos)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
