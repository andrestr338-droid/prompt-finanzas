import {
  Banknote,
  CalendarCheck,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CreditCard,
  Download,
  Dumbbell,
  GraduationCap,
  Gem,
  House,
  Home,
  LayoutGrid,
  Landmark,
  Laptop,
  Music,
  Package,
  Pencil,
  PiggyBank,
  Plane,
  Plus,
  Receipt,
  Settings,
  Shield,
  Share,
  Smartphone,
  Target,
  Trash2,
  TriangleAlert,
  Umbrella,
  Upload,
  User,
  type LucideIcon,
} from 'lucide-react'
import type { CategoriaGasto, TipoDeuda } from './tipos'

export const ICONO_CATEGORIA: Record<CategoriaGasto, LucideIcon> = {
  varios: Receipt,
  casa: Home,
  ahorro: PiggyBank,
  deuda: CreditCard,
}

export const ICONO_INGRESO: LucideIcon = Banknote

export const ICONO_TIPO_DEUDA: Record<TipoDeuda, LucideIcon> = {
  tarjeta: CreditCard,
  bancario: Landmark,
  personal: User,
  hipotecario: Home,
  vehiculo: Car,
  otro: Package,
}

export const ICONOS_META: Record<string, LucideIcon> = {
  target: Target,
  plane: Plane,
  umbrella: Umbrella,
  car: Car,
  home: Home,
  laptop: Laptop,
  'graduation-cap': GraduationCap,
  gem: Gem,
  shield: Shield,
  smartphone: Smartphone,
  music: Music,
  dumbbell: Dumbbell,
}

export const ICONO_PESTANA = {
  inicio: House,
  gastos: Receipt,
  fijos: CalendarCheck,
  mas: LayoutGrid,
} as const satisfies Record<string, LucideIcon>

export {
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Settings,
  Check,
  TriangleAlert,
  Download,
  Upload,
  Share,
  Plus,
  Target,
}
