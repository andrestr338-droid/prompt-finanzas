// Resultado del arranque que main.tsx deja para el Layout (avisos de la carga inicial).
export const arranque: { avisos: string[] } = { avisos: [] }

export function fijarAvisosIniciales(avisos: string[]): void {
  arranque.avisos = avisos
}

// El Layout los muestra una sola vez (evita el toast doble del doble efecto en desarrollo).
export function consumirAvisos(): string[] {
  const avisos = arranque.avisos
  arranque.avisos = []
  return avisos
}
