// Resultado del arranque que main.tsx deja para el Layout (avisos de la carga inicial).
export const arranque: { avisos: string[] } = { avisos: [] }

export function fijarAvisosIniciales(avisos: string[]): void {
  arranque.avisos = avisos
}
