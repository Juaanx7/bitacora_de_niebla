import type { Mapa } from '../contenido/tipos.ts'
import { ANCHO_DE_CALLE, ANCHO_DEL_RIO } from './medidas.ts'
import { centroDeLaPlaza, silueta, type Cerro, type Objeto, type Paisaje, type Rectangulo } from './paisaje.ts'
import { ALTO, ANCHO, proyectar, type Punto } from './proyeccion.ts'

type Pincel = CanvasRenderingContext2D

export const PASTO = '#a9b56b'
const SOMBRA = 'rgba(40,50,30,.28)'

/** Devuelve la función que pinta el pedazo del suelo que cae dentro de una zona. */
export function crearPintor(mapa: Mapa, paisaje: Paisaje): (c: Pincel, zona: Rectangulo) => void {
  const calles = (['sendero', 'calle', 'avenida'] as const).map((clase) => ({
    ancho: ANCHO_DE_CALLE[clase],
    ...{
      sendero: { borde: '#8a7a48', tierra: '#e5d3a0', interior: 5 },
      calle: { borde: '#8f8250', tierra: '#ecdcb0', interior: 14 },
      avenida: { borde: '#86703f', tierra: '#f6e6bd', interior: 24 },
    }[clase],
    trazo: trazar(mapa.calles.filter((c) => c.clase === clase).map((c) => c.puntos.map(aPunto))),
  }))
  const cauces = mapa.rio.map((puntos) => puntos.map(aPunto))
  const corrido = (dy: number) => trazar(cauces.map((p) => p.map(({ x, y }) => ({ x, y: y + dy }))))
  const rio = { trazo: corrido(0), brillo: corrido(-7), espuma: corrido(8) }

  return (c, zona) => {
    const toca = ({ x0, y0, x1, y1 }: Rectangulo) =>
      x0 < zona.x1 && x1 > zona.x0 && y0 < zona.y1 && y1 > zona.y0
    c.lineCap = c.lineJoin = 'round'
    c.fillStyle = PASTO
    c.fillRect(0, 0, ANCHO, ALTO)

    c.globalAlpha = 0.35
    for (const { x, y, rx, ry, color } of paisaje.manchas) {
      if (toca({ x0: x - rx, y0: y - ry, x1: x + rx, y1: y + ry })) mancha(c, x, y, rx, ry, color)
    }
    c.globalAlpha = 1

    for (const cerro of paisaje.cerros) {
      const { x, y, ancho, alto } = cerro
      if (toca({ x0: x - ancho, y0: y - alto - 20, x1: x + ancho, y1: y })) pintarCerro(c, cerro)
    }

    for (const { x, y, largo, caida, grosor, color } of paisaje.pinceladas) {
      if (!toca({ x0: x - 4, y0: y - 9, x1: x + largo + 4, y1: y + 4 })) continue
      linea(c, [{ x, y }, { x: x + largo, y: y - caida }], grosor, color)
    }

    trazo(c, rio.trazo, ANCHO_DEL_RIO, '#8f9a50')
    trazo(c, rio.trazo, 58, '#e0cd98')
    trazo(c, rio.trazo, 42, '#4f93a3')
    trazo(c, rio.brillo, 9, '#86bcc0', [46, 60])
    trazo(c, rio.espuma, 5, '#d5ebe4', [20, 90])

    for (const { trazo: calle, ancho, borde } of calles) trazo(c, calle, ancho, borde)
    for (const { trazo: calle, interior, tierra } of calles) trazo(c, calle, interior, tierra)

    pintarPlaza(c, mapa)
    for (const objeto of paisaje.objetos) {
      const { x0, y0, x1, y1 } = silueta(objeto)
      // La sombra sale un poco por la derecha y por abajo.
      if (toca({ x0: x0 - 2, y0: y0 - 2, x1: x1 + 12, y1: y1 + 8 })) pintarObjeto(c, objeto)
    }
  }
}

const aPunto = ([lon, lat]: readonly [number, number]) => proyectar({ lon, lat })

function trazar(lineas: readonly (readonly Punto[])[]): Path2D {
  const camino = new Path2D()
  for (const puntos of lineas) {
    puntos.forEach(({ x, y }, i) => {
      if (i === 0) camino.moveTo(x, y)
      else camino.lineTo(x, y)
    })
  }
  return camino
}

function trazo(c: Pincel, camino: Path2D, ancho: number, color: string, cortes: number[] = []) {
  c.lineWidth = ancho
  c.strokeStyle = color
  c.setLineDash(cortes)
  c.stroke(camino)
  c.setLineDash([])
}

const linea = (c: Pincel, puntos: readonly Punto[], ancho: number, color: string) => {
  c.beginPath()
  for (const { x, y } of puntos) c.lineTo(x, y)
  c.lineWidth = ancho
  c.strokeStyle = color
  c.stroke()
}

const mancha = (c: Pincel, x: number, y: number, rx: number, ry: number, color: string) => {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  c.fillStyle = color
  c.fill()
}

const poligono = (c: Pincel, puntos: readonly Punto[], color: string) => {
  c.beginPath()
  for (const { x, y } of puntos) c.lineTo(x, y)
  c.closePath()
  c.fillStyle = color
  c.fill()
}

function pintarCerro(c: Pincel, { x, y, ancho: a, alto: h, color }: Cerro) {
  c.beginPath()
  c.moveTo(x - a, y)
  c.bezierCurveTo(x - a * 0.5, y - h * 0.3, x - a * 0.35, y - h, x, y - h)
  c.bezierCurveTo(x + a * 0.4, y - h, x + a * 0.55, y - h * 0.25, x + a, y)
  c.fillStyle = color
  c.fill()
  c.beginPath()
  c.moveTo(x, y - h)
  c.bezierCurveTo(x + a * 0.4, y - h, x + a * 0.55, y - h * 0.25, x + a, y)
  c.lineTo(x + a * 0.1, y)
  c.quadraticCurveTo(x + a * 0.25, y - h * 0.5, x, y - h)
  c.fillStyle = '#64783a'
  c.fill()
  for (let k = 0; k < 5; k++) {
    const desde = { x: x - a * 0.5 + k * a * 0.1, y: y - h * 0.2 - k * 4 }
    linea(c, [desde, { x: desde.x + a * 0.08, y: desde.y - h * 0.08 }], 3, '#c9b456')
  }
}

function pintarPlaza(c: Pincel, mapa: Mapa) {
  const centro = centroDeLaPlaza(mapa)
  const esquinas = mapa.plaza.esquinas.map(aPunto)
  const achicar = (k: number) =>
    esquinas.map(({ x, y }) => ({ x: centro.x + (x - centro.x) * k, y: centro.y + (y - centro.y) * k }))
  poligono(c, esquinas, '#6f8a43')
  poligono(c, achicar(0.88), '#8ba452')
  for (const esquina of achicar(0.95)) linea(c, [esquina, centro], 8, '#ecdcb0')
  mancha(c, centro.x, centro.y, 17, 12, '#f8efdb')
  mancha(c, centro.x, centro.y, 8, 6, '#7fb0b5')
}

function pintarObjeto(c: Pincel, objeto: Objeto) {
  const { x, y, tamano: t, color } = objeto
  switch (objeto.tipo) {
    case 'casa':
      c.fillStyle = '#f3e6c8'
      c.fillRect(x - t, y - t * 0.8, t * 2, t * 0.8)
      c.fillStyle = '#cbb893'
      c.fillRect(x + t * 0.3, y - t * 0.8, t * 0.7, t * 0.8)
      poligono(
        c,
        [
          { x: x - t * 1.25, y: y - t * 0.75 },
          { x: x - t * 0.6, y: y - t * 1.45 },
          { x: x + t * 0.8, y: y - t * 1.45 },
          { x: x + t * 1.25, y: y - t * 0.75 },
        ],
        color,
      )
      return
    case 'pino':
      mancha(c, x + t * 0.3, y, t * 0.6, t * 0.16, SOMBRA)
      for (const [alto, ancho, verde] of [
        [0, 0.55, color],
        [0.45, 0.44, '#3d6446'],
        [0.85, 0.3, '#4a7450'],
      ] as const) {
        const base = y - t * alto - t * 0.1
        poligono(
          c,
          [{ x: x - t * ancho, y: base }, { x, y: base - t * 0.85 }, { x: x + t * ancho, y: base }],
          verde,
        )
      }
      return
    case 'molle': {
      const { brillo } = objeto
      mancha(c, x + t * 0.35, y, t, t * 0.25, SOMBRA)
      c.fillStyle = '#5b4030'
      c.fillRect(x - t * 0.09, y - t * 0.75, t * 0.18, t * 0.75)
      mancha(c, x, y - t * 1.05, t * 0.85, t * 0.62, color)
      for (let i = -3; i <= 3; i++) {
        const largo = t * (0.42 - Math.abs(i) * 0.03)
        mancha(c, x + i * t * 0.25, y - t * 0.72, t * 0.13, largo, i < 0 ? brillo : color)
      }
      mancha(c, x - t * 0.25, y - t * 1.25, t * 0.45, t * 0.32, brillo)
    }
  }
}
