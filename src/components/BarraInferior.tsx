import { Link, NavLink, useLocation, useMatches } from 'react-router'
import { ICONO_PESTANA, Plus, type LucideIcon } from '../lib/iconos'
import { conFiltros, parsearFiltros } from '../features/gastos/filtro'
import { useMes } from '../routes/useMes'

const PESTANAS = ['gastos', 'fijos', 'deudas', 'metas', 'reportes', 'ajustes', 'categorias', 'mas']
const BAJO_MAS = ['/mas', '/deudas', '/metas', '/reportes', '/ajustes', '/categorias']

function esHoja(handle: unknown): boolean {
  return (
    typeof handle === 'object' && handle !== null && (handle as { hoja?: unknown }).hoja === true
  )
}

interface PestanaProps {
  to: string
  etiqueta: string
  icono: LucideIcon
  fin?: boolean
  activaExtra?: boolean
}

function Pestana({ to, etiqueta, icono: Icono, fin, activaExtra }: PestanaProps) {
  return (
    <NavLink
      to={to}
      end={fin}
      aria-label={etiqueta}
      className={({ isActive }) =>
        `flex h-full flex-1 flex-col items-center justify-center gap-0.5 transition duration-150 active:scale-[0.97] ${
          isActive || activaExtra ? 'text-neon' : 'text-text-2'
        }`
      }
    >
      <Icono size={24} strokeWidth={1.75} />
      <span className="text-[12px] font-medium leading-none">{etiqueta}</span>
    </NavLink>
  )
}

export default function BarraInferior() {
  const { pathname, search } = useLocation()
  const matches = useMatches()
  const { conMes } = useMes()

  if (matches.some((m) => esHoja(m.handle))) return null

  const primero = pathname.split('/')[1] ?? ''
  const base = PESTANAS.includes(primero) ? `/${primero}` : ''
  // Desde Gastos, el + conserva ?cat y ?filtro (el formulario vuelve a la misma vista).
  const nuevo = `${base}/nuevo?tipo=gasto`
  const destinoNuevo =
    base === '/gastos' ? conFiltros(nuevo, parsearFiltros(new URLSearchParams(search))) : nuevo
  const masActiva = BAJO_MAS.some((r) => pathname === r || pathname.startsWith(`${r}/`))

  return (
    <nav
      aria-label="Navegación principal"
      className="vidrio fixed bottom-[calc(12px+env(safe-area-inset-bottom))] left-3 right-3 z-40 flex h-16 items-center rounded-pill px-2"
    >
      <Pestana to={conMes('/')} etiqueta="Inicio" icono={ICONO_PESTANA.inicio} fin />
      <Pestana to={conMes('/gastos')} etiqueta="Gastos" icono={ICONO_PESTANA.gastos} />
      <div className="flex h-full flex-1 items-center justify-center">
        <Link
          to={conMes(destinoNuevo)}
          aria-label="Agregar movimiento"
          className="flex h-14 w-14 -translate-y-3 items-center justify-center rounded-pill bg-neon text-neon-ink shadow-glow transition duration-150 active:scale-[0.97]"
        >
          <Plus size={28} strokeWidth={2} />
        </Link>
      </div>
      <Pestana to={conMes('/fijos')} etiqueta="Fijos" icono={ICONO_PESTANA.fijos} />
      <Pestana
        to={conMes('/mas')}
        etiqueta="Más"
        icono={ICONO_PESTANA.mas}
        activaExtra={masActiva}
      />
    </nav>
  )
}
