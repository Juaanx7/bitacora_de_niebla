import type { Mapa } from '../contenido/tipos.ts'
import { ANCHO_DE_CALLE, ANCHO_DEL_RIO } from './medidas.ts'
import {
  ALTO,
  ANCHO,
  distancia,
  distanciaASegmento,
  proyectar,
  type Punto,
} from './proyeccion.ts'

/** Lo que se dibuja sobre el pasto. Sale siempre igual, porque el azar tiene semilla fija. */
export interface Paisaje {
  readonly manchas: readonly Mancha[]
  readonly cerros: readonly Cerro[]
  readonly pinceladas: readonly Pincelada[]
  /** Ordenados de atrás hacia adelante. */
  readonly objetos: readonly Objeto[]
}

export interface Mancha extends Punto {
  readonly rx: number
  readonly ry: number
  readonly color: string
}

export interface Cerro extends Punto {
  readonly ancho: number
  readonly alto: number
  readonly color: string
}

export interface Pincelada extends Punto {
  readonly largo: number
  readonly caida: number
  readonly grosor: number
  readonly color: string
}

export type Objeto = Punto & { readonly tamano: number; readonly color: string } & (
    | { readonly tipo: 'casa' }
    | { readonly tipo: 'pino' }
    | { readonly tipo: 'molle'; readonly brillo: string }
  )

export interface Rectangulo {
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
}

export interface Reservas {
  /** Lo que ocupa cada dibujo sobre el mapa. */
  readonly dibujos: readonly Rectangulo[]
  readonly llegadas: readonly Punto[]
}

/** Lo que ocupa un objeto, sin contar su sombra. */
export function silueta({ tipo, x, y, tamano: t }: Objeto): Rectangulo {
  const [medio, alto] = { casa: [1.25, 1.45], pino: [0.55, 1.8], molle: [0.95, 1.6] }[tipo] as [
    number,
    number,
  ]
  return { x0: x - t * medio, y0: y - t * alto, x1: x + t * medio, y1: y }
}

/** Espacio libre alrededor de cada punto de llegada. */
export const CLARO_DE_LLEGADA = 14
const CERCA_DE_UN_DIBUJO = 170

export function crearPaisaje(mapa: Mapa, { dibujos, llegadas }: Reservas): Paisaje {
  const azar = crearAzar(11)
  const obstaculos = new Obstaculos(mapa, dibujos, llegadas)

  const manchas = repetir(130, () => ({
    x: azar.entre(0, ANCHO),
    y: azar.entre(0, ALTO),
    rx: azar.entre(80, 240),
    ry: azar.entre(40, 110),
    color: azar.uno(['#bcc278', '#97a85c', '#c9c680', '#8fa560']),
  }))

  // Las sierras están al este y al sur, como en la realidad.
  const cerros = repetir(150, () => {
    const ancho = azar.entre(90, 170)
    return {
      x: azar.entre(0, ANCHO),
      y: azar.entre(0, ALTO),
      ancho,
      alto: ancho * azar.entre(0.45, 0.7),
      color: azar.uno(['#8a9a4c', '#7f9148', '#94994a']),
    }
  })
    .filter(
      ({ x, y }) =>
        (x > 1950 && (y < 760 || y > 1230)) ||
        (y > 1560 && x > 1250) ||
        (x > 1700 && y < 520) ||
        y > 2050,
    )
    .filter((cerro) =>
      dibujos.every(
        ({ x0, x1, y1 }) => distancia(cerro, { x: (x0 + x1) / 2, y: y1 }) >= CERCA_DE_UN_DIBUJO,
      ),
    )
    .sort((a, b) => a.y - b.y)

  const pinceladas = repetir(3200, () => ({
    x: azar.entre(0, ANCHO),
    y: azar.entre(0, ALTO),
    largo: azar.entre(7, 20),
    caida: azar.entre(0, 5),
    grosor: azar.entre(1.5, 3.5),
    color: azar.uno(['rgba(222,205,120,.45)', 'rgba(96,120,58,.35)', 'rgba(130,150,76,.45)']),
  }))

  const objetos: Objeto[] = []
  for (const [lon, lat] of mapa.casas) {
    const real = proyectar({ lon, lat })
    const tamano = azar.entre(9, 13)
    const color = azar.uno(['#c8623c', '#b9583a', '#d98350', '#9b5a44', '#a88a62'])
    // Si la casa pisa una calle se la corre un poco; si no entra ahí cerca, no se dibuja.
    for (const { x, y } of CORRIMIENTOS) {
      const casa: Objeto = { tipo: 'casa', x: real.x + x, y: real.y + y, tamano, color }
      if (!obstaculos.libre(silueta(casa))) continue
      objetos.push(casa)
      break
    }
  }
  for (let i = 0; i < 2900; i++) {
    const lugar = { x: azar.entre(20, ANCHO - 20), y: azar.entre(40, ALTO - 10) }
    const especie = azar.entre(0, 1)
    const tamano = azar.entre(13, 24)
    const arbol: Objeto =
      especie < 0.62
        ? {
            ...lugar,
            tipo: 'molle',
            tamano,
            color: azar.uno(['#4f6f3a', '#5c7c40', '#46683c']),
            brillo: azar.uno(['#7f9a48', '#91a64e']),
          }
        : especie < 0.82
          ? { ...lugar, tipo: 'pino', tamano, color: '#34563e' }
          : { ...lugar, tipo: 'molle', tamano, color: '#a07a2c', brillo: '#d1a344' }
    if (obstaculos.libre(silueta(arbol))) objetos.push(arbol)
  }
  const centro = centroDeLaPlaza(mapa)
  for (const [dx, dy] of [[-42, -14], [14, -18], [-20, 42], [40, 38], [-52, 22]] as const) {
    const x = centro.x + dx
    const y = centro.y + dy
    const arbol: Objeto = { tipo: 'molle', x, y, tamano: 17, color: '#4f6f3a', brillo: '#7f9a48' }
    if (obstaculos.libre(silueta(arbol), true)) objetos.push(arbol)
  }
  objetos.sort((a, b) => a.y - b.y)

  return { manchas, cerros, pinceladas, objetos }
}

export function centroDeLaPlaza({ plaza }: Mapa): Punto {
  const { x0, y0, x1, y1 } = contorno(plaza.esquinas.map(([lon, lat]) => proyectar({ lon, lat })))
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }
}

const CORRIMIENTOS: readonly Punto[] = [0, 7, 14, 21, 28].flatMap((d) =>
  d === 0
    ? [{ x: 0, y: 0 }]
    : [
        { x: 0, y: -d },
        { x: 0, y: d },
        { x: -d, y: 0 },
        { x: d, y: 0 },
        { x: -d, y: -d },
        { x: d, y: -d },
        { x: -d, y: d },
        { x: d, y: d },
      ],
)

/** Números que parecen al azar pero salen siempre iguales con la misma semilla. */
export function crearAzar(semilla: number) {
  let actual = semilla
  const entre = (minimo: number, maximo: number) => {
    actual = (actual * 16807) % 2147483647
    return minimo + (actual / 2147483647) * (maximo - minimo)
  }
  const uno = <T>(opciones: readonly [T, ...T[]]): T =>
    opciones[Math.floor(entre(0, opciones.length))] ?? opciones[0]
  return { entre, uno }
}

const repetir = <T>(veces: number, crear: () => T) => Array.from({ length: veces }, crear)

const contorno = (puntos: readonly Punto[]): Rectangulo => ({
  x0: Math.min(...puntos.map(({ x }) => x)),
  y0: Math.min(...puntos.map(({ y }) => y)),
  x1: Math.max(...puntos.map(({ x }) => x)),
  y1: Math.max(...puntos.map(({ y }) => y)),
})

interface Franja {
  readonly a: Punto
  readonly b: Punto
  /** Medio ancho de la calle o del río. */
  readonly radio: number
}

const CASILLA = 80

/** Dice qué partes del suelo tienen que quedar a la vista. */
class Obstaculos {
  private readonly plaza: Rectangulo
  private readonly dibujos: readonly Rectangulo[]
  /** Las franjas repartidas en casillas, para no revisar todas las calles en cada consulta. */
  private readonly casillas = new Map<string, Franja[]>()

  constructor(mapa: Mapa, dibujos: readonly Rectangulo[], llegadas: readonly Punto[]) {
    this.dibujos = dibujos
    const { x0, y0, x1, y1 } = contorno(
      mapa.plaza.esquinas.map(([lon, lat]) => proyectar({ lon, lat })),
    )
    this.plaza = { x0: x0 - 6, y0: y0 - 6, x1: x1 + 6, y1: y1 + 6 }
    const sumar = (puntos: readonly (readonly [number, number])[], radio: number) => {
      const linea = puntos.map(([lon, lat]) => proyectar({ lon, lat }))
      linea.forEach((b, i) => {
        this.agregar({ a: linea[i - 1] ?? b, b, radio })
      })
    }
    for (const { puntos, clase } of mapa.calles) sumar(puntos, ANCHO_DE_CALLE[clase] / 2 + 1)
    for (const puntos of mapa.rio) sumar(puntos, ANCHO_DEL_RIO / 2 + 1)
    for (const punto of llegadas) this.agregar({ a: punto, b: punto, radio: CLARO_DE_LLEGADA })
  }

  private agregar(franja: Franja) {
    const { a, b, radio } = franja
    const { x0, y0, x1, y1 } = contorno([a, b])
    const zona = { x0: x0 - radio, y0: y0 - radio, x1: x1 + radio, y1: y1 + radio }
    for (const clave of casillasDe(zona)) {
      const franjas = this.casillas.get(clave)
      if (franjas) franjas.push(franja)
      else this.casillas.set(clave, [franja])
    }
  }

  libre(zona: Rectangulo, enLaPlaza = false): boolean {
    if (this.dibujos.some((dibujo) => seTocan(zona, dibujo))) return false
    if (!enLaPlaza && seTocan(zona, this.plaza)) return false
    return casillasDe(zona).every((clave) =>
      (this.casillas.get(clave) ?? []).every((franja) => !pisa(zona, franja)),
    )
  }
}

function casillasDe({ x0, y0, x1, y1 }: Rectangulo): string[] {
  const claves: string[] = []
  for (let x = Math.floor(x0 / CASILLA); x <= Math.floor(x1 / CASILLA); x++) {
    for (let y = Math.floor(y0 / CASILLA); y <= Math.floor(y1 / CASILLA); y++) claves.push(`${x},${y}`)
  }
  return claves
}

const seTocan = (a: Rectangulo, b: Rectangulo) =>
  a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0

/** Dice si la franja pasa por arriba del rectángulo. */
export function pisa(zona: Rectangulo, { a, b, radio }: Franja): boolean {
  const { x0, y0, x1, y1 } = zona
  // La mayoría está lejos: alcanza con comparar los contornos.
  if (Math.max(a.x, b.x) + radio < x0 || Math.min(a.x, b.x) - radio > x1) return false
  if (Math.max(a.y, b.y) + radio < y0 || Math.min(a.y, b.y) - radio > y1) return false

  const alRectangulo = ({ x, y }: Punto) =>
    Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1))
  if (alRectangulo(a) < radio || alRectangulo(b) < radio) return true
  const esquinas = [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ]
  if (esquinas.some((esquina) => distanciaASegmento(esquina, a, b) < radio)) return true
  // Queda el caso de una franja que lo atraviesa sin acercarse a ninguna esquina.
  const lado = ({ x, y }: Punto) => Math.sign((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x))
  return (
    new Set(esquinas.map(lado)).size > 1 &&
    Math.max(a.x, b.x) > x0 &&
    Math.min(a.x, b.x) < x1 &&
    Math.max(a.y, b.y) > y0 &&
    Math.min(a.y, b.y) < y1
  )
}
