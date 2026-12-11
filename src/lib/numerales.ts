// Números en español para la voz: normalización de texto y extracción de montos
// (cifras, 'k', 'mil', 'lucas', 'millones' y numerales en palabras). Puro y sin dependencias.

// Minúsculas, sin tildes (NFD), solo letras/dígitos/espacios; . y , se conservan solo entre dígitos.
// Truco: tras pasar a minúsculas, 'P' y 'C' (mayúsculas) no existen en el texto, así que marcan
// el punto y la coma entre dígitos mientras se limpia el resto.
export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD') // separa las tildes (marcas U+0300 a U+036F) para borrarlas
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/(\d)\.(?=\d)/g, '$1P')
    .replace(/(\d),(?=\d)/g, '$1C')
    .replace(/[^a-z0-9PC\s]/g, ' ')
    .replace(/(\d)P/g, '$1.')
    .replace(/(\d)C/g, '$1,')
    .replace(/\s+/g, ' ')
    .trim()
}

const UNIDADES: Record<string, number> = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17,
  dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21,
  veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26,
  veintisiete: 27, veintiocho: 28, veintinueve: 29,
  treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90,
  cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300,
  cuatrocientos: 400, cuatrocientas: 400, quinientos: 500, quinientas: 500, seiscientos: 600,
  seiscientas: 600, setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800,
  novecientos: 900, novecientas: 900,
}
const MAXIMO = 999_999_999

const esPalabraNumero = (p: string): boolean =>
  propia(UNIDADES, p) || p === 'mil' || p === 'millon' || p === 'millones'

// ['cuarenta','y','cinco','mil','quinientos'] -> 45500. null si hay una palabra que no es número.
// 'y medio' tras mil/millon(es) suma la mitad de esa escala ('dos millones y medio' = 2.500.000).
export function palabrasANumero(palabras: string[]): number | null {
  if (palabras.length === 0) return null
  let total = 0
  let actual = 0 // grupo por debajo de mil, en construcción
  let escala = 0 // última escala vista (1000 o 1.000.000), para 'y medio'
  for (let i = 0; i < palabras.length; i++) {
    const p = palabras[i] ?? ''
    if (p === 'y') {
      if (i === 0) return null
      continue
    }
    if (p === 'medio') {
      if (escala === 0 || palabras[i - 1] !== 'y') return null
      total += escala / 2
    } else if (p === 'mil') {
      total += (actual || 1) * 1000
      actual = 0
      escala = 1000
    } else if (p === 'millon' || p === 'millones') {
      total += (actual || 1) * 1_000_000
      actual = 0
      escala = 1_000_000
    } else if (propia(UNIDADES, p)) {
      actual += UNIDADES[p] ?? 0
    } else {
      return null
    }
  }
  const resultado = total + actual
  return resultado > 0 && resultado <= MAXIMO ? resultado : null
}

// '40.000' y '40,000' (grupos de 3) son miles; '1.5' y '8700,00' (1-2 decimales) son decimales.
function leerCifra(token: string): number {
  if (/^\d{1,3}([.,]\d{3})+$/.test(token)) return Number(token.replace(/[.,]/g, ''))
  if (/^\d+[.,]\d{1,2}$/.test(token)) return Number(token.replace(',', '.'))
  return Number(token)
}

const FACTOR: Record<string, number> = {
  k: 1000, mil: 1000, luca: 1000, lucas: 1000, millon: 1_000_000, millones: 1_000_000,
}
// Gramática de una cifra con su escala opcional: 40.000 | 40k | 40mil (pegado) | 40 + escala (separada).
const CIFRA = /^(\d+(?:[.,]\d+)*)(k|mil|lucas?|millon|millones)?$/

interface Ficha { texto: string; desde: number; hasta: number }

function fichas(normalizado: string): Ficha[] {
  return [...normalizado.matchAll(/\S+/g)].map((m) => ({
    texto: m[0],
    desde: m.index ?? 0,
    hasta: (m.index ?? 0) + m[0].length,
  }))
}

// Palabras de número que empiezan en `i` (con 'y' solo si une dos palabras numéricas o precede a 'medio').
function secuenciaPalabras(f: Ficha[], i: number): number {
  let j = i
  while (j < f.length) {
    const p = f[j]?.texto ?? ''
    const sig = f[j + 1]?.texto ?? ''
    if (esPalabraNumero(p)) j += 1
    else if (p === 'y' && j > i && (esPalabraNumero(sig) || sig === 'medio')) j += 1
    else if (p === 'medio' && f[j - 1]?.texto === 'y') j += 1
    else break
  }
  return j
}

type Monto = { monto: number; desde: number; hasta: number }

// Claves propias solamente: 'constructor' o 'toString' no son números ni escalas.
const propia = (obj: object, clave: string): boolean => Object.prototype.hasOwnProperty.call(obj, clave)

// Monto en cifras que empieza en la ficha `i` (con su escala pegada o en la ficha siguiente), o null.
function montoEnCifras(f: Ficha[], i: number): Monto | null {
  const cifra = CIFRA.exec(f[i]?.texto ?? '')
  if (!cifra) return null
  let valor = leerCifra(cifra[1] ?? '')
  if (!Number.isFinite(valor)) return null // p. ej. '1.2.3'
  let fin = i
  let escala = FACTOR[cifra[2] ?? ''] ?? 0
  const siguiente = f[i + 1]?.texto ?? ''
  if (!escala && propia(FACTOR, siguiente)) {
    escala = FACTOR[siguiente] ?? 0
    fin = i + 1
  }
  if (escala) {
    valor *= escala
    // Resto en palabras: '3 mil quinientos', '1 millon doscientos mil', '2 millones y medio'.
    const j = secuenciaPalabras(f, fin + 1)
    const resto = palabrasANumero(f.slice(fin + 1, j).map((x) => x.texto))
    if (resto !== null && resto < escala) {
      valor += resto
      fin = j - 1
    } else if (f[fin + 1]?.texto === 'y' && f[fin + 2]?.texto === 'medio') {
      valor += escala / 2
      fin += 2
    }
  }
  return { monto: Math.round(valor), desde: f[i]?.desde ?? 0, hasta: f[fin]?.hasta ?? 0 }
}

// Monto en palabras que empieza en la ficha `i`, o null.
function montoEnPalabras(f: Ficha[], i: number): Monto | null {
  const tok = f[i]?.texto ?? ''
  if (!esPalabraNumero(tok)) return null
  const j = secuenciaPalabras(f, i)
  const valor = palabrasANumero(f.slice(i, j).map((x) => x.texto))
  // 'un/una/uno' suelto es un artículo ('un almuerzo'), no un monto.
  if (valor === null || (j - i === 1 && valor === 1 && tok !== 'mil')) return null
  return { monto: valor, desde: f[i]?.desde ?? 0, hasta: f[j - 1]?.hasta ?? 0 }
}

// Primer monto del texto (se normaliza; desde/hasta son índices en `normalizar(texto)`).
// Dos pasadas (spec §10 regla 2): primero cifras ('dos cafes 10 mil' -> 10000), después palabras.
export function extraerMonto(texto: string): Monto | null {
  const f = fichas(normalizar(texto))
  for (const leer of [montoEnCifras, montoEnPalabras]) {
    for (let i = 0; i < f.length; i++) {
      const m = leer(f, i)
      if (m) return m
    }
  }
  return null
}
