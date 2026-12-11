// Ayudas para pruebas: un almacén v5 válido (una lista 'personal') con campos opcionales sobrescritos.
import { type Almacen, almacenVacio } from './tipos'

const AHORA_PRUEBA = new Date(2026, 5, 15, 12, 0, 0)

export function almacenDePrueba(parcial: Partial<Almacen> = {}): Almacen {
  return { ...almacenVacio(AHORA_PRUEBA), ...parcial }
}
