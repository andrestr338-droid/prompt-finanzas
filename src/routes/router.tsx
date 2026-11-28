/* eslint-disable react-refresh/only-export-components -- módulo del router, no de componentes: React.lazy declara componentes aquí y Fast Refresh no aplica (un cambio en este archivo recarga la página). */
import { lazy, Suspense, type ComponentType } from 'react'
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'
import Layout from './Layout'
import Cargando from './Cargando'
import PlaceholderHoja from './PlaceholderHoja'
import HojaMovimiento from '../features/movimientos/HojaMovimiento'
import HojaFijo from '../features/fijos/HojaFijo'
import HojaPresupuesto from'../features/presupuestos/HojaPresupuesto'
import HojaDeuda from '../features/deudas/HojaDeuda'
import HojaMeta from '../features/metas/HojaMeta'
import HojaAportar from '../features/metas/HojaAportar'

const Inicio = lazy(() => import('../features/inicio/Inicio'))
const Gastos = lazy(() => import('../features/gastos/Gastos'))
const Fijos = lazy(() => import('../features/fijos/Fijos'))
const Deudas = lazy(() => import('../features/deudas/Deudas'))
const Metas = lazy(() => import('../features/metas/Metas'))
const Reportes = lazy(() => import('../features/reportes/Reportes'))
const Ajustes = lazy(() => import('../features/ajustes/Ajustes'))
const Mas = lazy(() => import('../features/mas/Mas'))

const HOJA = { hoja: true }

function pagina(Pagina: ComponentType) {
  return (
    <Suspense fallback={<Cargando />}>
      <Pagina />
    </Suspense>
  )
}

function hoja(path: string): RouteObject {
  return { path, handle: HOJA, element: <PlaceholderHoja nombre={path} /> }
}

// Hojas que se abren sobre cualquier pestaña (/nuevo, /gastos/nuevo, /ajustes/presupuestos/varios…).
export function hojasComunes(): RouteObject[] {
  return [
    { path: 'nuevo', handle: HOJA, element: <HojaMovimiento modo="nuevo" /> },
    { path: 'movimientos/:id', handle: HOJA, element: <HojaMovimiento modo="editar" /> },
    { path: 'presupuestos/:categoria', handle: HOJA, element: <HojaPresupuesto /> },
  ]
}

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: pagina(Inicio), children: hojasComunes() },
      { path: 'gastos', element: pagina(Gastos), children: hojasComunes() },
      {
        path: 'fijos',
        element: pagina(Fijos),
        children: [
          ...hojasComunes(),
          { path: 'nuevo-fijo', handle: HOJA, element: <HojaFijo modo="nuevo" /> },
          { path: ':id', handle: HOJA, element: <HojaFijo modo="editar" /> },
        ],
      },
      {
        path: 'deudas',
        element: pagina(Deudas),
        children: [
          ...hojasComunes(),
          { path: 'nueva', handle: HOJA, element: <HojaDeuda modo="nueva" /> },
          { path: ':id', handle: HOJA, element: <HojaDeuda modo="editar" /> },
        ],
      },
      {
        path: 'metas',
        element: pagina(Metas),
        children: [
          ...hojasComunes(),
          { path: 'nueva', handle: HOJA, element: <HojaMeta modo="nueva" /> },
          { path: ':id', handle: HOJA, element: <HojaMeta modo="editar" /> },
          { path: ':id/aportar', handle: HOJA, element: <HojaAportar /> },
        ],
      },
      { path: 'reportes', element: pagina(Reportes), children: hojasComunes() },
      {
        path: 'ajustes',
        element: pagina(Ajustes),
        children: [...hojasComunes(), hoja('tarjetas')],
      },
      { path: 'mas', element: pagina(Mas), children: hojasComunes() },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])
