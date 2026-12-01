import {
  ArrowLeftRight,
  Banknote,
  Bell,
  Bus,
  CalendarCheck,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChartColumn,
  ChartNoAxesColumn,
  ChevronUp,
  Coffee,
  Copy,
  CreditCard,
  Download,
  Dumbbell,
  FileSpreadsheet,
  Fuel,
  GraduationCap,
  Gem,
  Gift,
  HeartPulse,
  History,
  Info,
  House,
  Home,
  LayoutGrid,
  Landmark,
  Laptop,
  Lightbulb,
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
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Tags,
  Target,
  Trash2,
  TriangleAlert,
  Umbrella,
  Upload,
  User,
  Utensils,
  Wine,
  X,
  type LucideIcon,
} from 'lucide-react'
import type { TipoDeuda } from './tipos'

// Iconos elegibles para una categoría, en el orden de la cuadrícula (spec v2.1 §5.1).
export const ICONOS_CATEGORIA: Record<string, LucideIcon> = {
  receipt: Receipt,
  home: Home,
  utensils: Utensils,
  coffee: Coffee,
  'shopping-bag': ShoppingBag,
  'shopping-cart': ShoppingCart,
  car: Car,
  bus: Bus,
  fuel: Fuel,
  wine: Wine,
  gift: Gift,
  dumbbell: Dumbbell,
  'heart-pulse': HeartPulse,
  smartphone: Smartphone,
  shirt: Shirt,
  lightbulb: Lightbulb,
  plane: Plane,
  'graduation-cap': GraduationCap,
  'piggy-bank': PiggyBank,
  'credit-card': CreditCard,
}

// Clave desconocida -> Receipt.
export function iconoCategoria(clave: string): LucideIcon {
  const propio = Object.prototype.hasOwnProperty.call(ICONOS_CATEGORIA, clave)
  const icono = propio ? ICONOS_CATEGORIA[clave] : undefined
  return icono ?? Receipt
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

export const ICONO_CATEGORIAS_PESTANA: LucideIcon = Tags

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
  Tags,
  Download,
  Upload,
  Share,
  Plus,
  Target,
  ArrowLeftRight,
  Bell,
  ChartColumn,
  ChartNoAxesColumn,
  Copy,
  CreditCard,
  FileSpreadsheet,
  History,
  Info,
  Receipt,
  X,
  Banknote,
}
export type { LucideIcon }
