import type { Posicion } from '../reglas/index.ts'

/** Un punto del mundo ilustrado, en unidades de mapa. */
export interface Punto {
  readonly x: number
  readonly y: number
}

export const ANCHO = 2700
export const ALTO = 2420

// El centro del pueblo está agrandado a propósito, para que entren los dibujos.
const estirar = (valor: number, fuerza: number, alcance: number) =>
  valor + fuerza * Math.tanh(valor / alcance)

export function proyectar({ lon, lat }: Posicion): Punto {
  const u = (lon + 64.6545) * 1e5 - 1850
  const v = (lat + 30.797) * 1e5 - 1500
  return { x: 1480 + 0.6 * estirar(u, 620, 350), y: 1010 - 0.6985 * estirar(v, 520, 300) }
}

export function desproyectar({ x, y }: Punto): Posicion {
  const u = encoger((x - 1480) / 0.6, 620, 350)
  const v = encoger((1010 - y) / 0.6985, 520, 300)
  return { lon: (u + 1850) / 1e5 - 64.6545, lat: (v + 1500) / 1e5 - 30.797 }
}

/** Inversa de `estirar`. No tiene fórmula, pero crece siempre: alcanza con partir al medio. */
function encoger(estirado: number, fuerza: number, alcance: number): number {
  let minimo = estirado - fuerza
  let maximo = estirado + fuerza
  for (let i = 0; i < 60; i++) {
    const medio = (minimo + maximo) / 2
    if (estirar(medio, fuerza, alcance) < estirado) minimo = medio
    else maximo = medio
  }
  return (minimo + maximo) / 2
}

export const distancia = (a: Punto, b: Punto) => Math.hypot(a.x - b.x, a.y - b.y)

/** Dice si el punto está en el mundo, con un margen opcional hacia afuera. */
export const enElMundo = ({ x, y }: Punto, margen = 0) =>
  x >= -margen && y >= -margen && x <= ANCHO + margen && y <= ALTO + margen

/** Qué parte del segmento `a`-`b`, de 0 a 1, es la más cercana a `p`. */
export function parteMasCercana(p: Punto, a: Punto, b: Punto): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const largo2 = dx * dx + dy * dy
  if (largo2 === 0) return 0
  return Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / largo2))
}

export const entrePuntos = (a: Punto, b: Punto, parte: number): Punto => ({
  x: a.x + (b.x - a.x) * parte,
  y: a.y + (b.y - a.y) * parte,
})

export const distanciaASegmento = (p: Punto, a: Punto, b: Punto) =>
  distancia(p, entrePuntos(a, b, parteMasCercana(p, a, b)))
