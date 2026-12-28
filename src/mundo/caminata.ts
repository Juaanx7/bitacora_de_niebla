import { distancia, distanciaASegmento, type Punto } from './proyeccion.ts'
import { enTramo, largoDeRuta, type PuntoEnRed, type Ruta } from './red.ts'

export type Mirada = 'frente' | 'espalda' | 'derecha' | 'izquierda'

export interface Caminante {
  readonly punto: PuntoEnRed
  readonly mirada: Mirada
  /** Lo que falta por recorrer. Está vacía si el personaje está quieto. */
  readonly ruta: Ruta
}

export const quieto = (punto: PuntoEnRed): Caminante => ({ punto, mirada: 'frente', ruta: [] })

/** Toma una ruta que sale del punto actual. Una ruta que no lleva a ningún lado lo deja quieto. */
export function tomarRuta(caminante: Caminante, ruta: Ruta): Caminante {
  return { ...caminante, ruta: largoDeRuta(caminante.punto, ruta) < 0.5 ? [] : ruta }
}

export interface Avance {
  readonly caminante: Caminante
  /** Por dónde pasó, con los puntos de salida y de llegada. */
  readonly huella: readonly Punto[]
}

export function avanzar(caminante: Caminante, paso: number): Avance {
  const huella: Punto[] = [caminante.punto]
  const ruta = [...caminante.ruta]
  let { punto, mirada } = caminante
  let resta = paso
  while (resta > 0) {
    const meta = ruta[0]
    if (!meta) break
    const largo = distancia(punto, meta)
    if (largo > 1) mirada = haciaDonde(punto, meta)
    if (largo <= resta) {
      punto = meta
      ruta.shift()
      resta -= largo
    } else {
      const { tramo } = meta
      // La parte recorrida se mide sobre el tramo: así el punto nunca se sale de la calle.
      const signo = distancia(tramo.a, meta) >= distancia(tramo.a, punto) ? 1 : -1
      punto = enTramo(tramo, distancia(tramo.a, punto) / tramo.largo + (signo * resta) / tramo.largo)
      resta = 0
    }
    huella.push(punto)
  }
  return { caminante: { punto, mirada, ruta }, huella }
}

function haciaDonde(desde: Punto, hasta: Punto): Mirada {
  const dx = hasta.x - desde.x
  const dy = hasta.y - desde.y
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'derecha' : 'izquierda'
  return dy < 0 ? 'espalda' : 'frente'
}

/** Dice si en algún momento de la huella se estuvo a `radio` o menos del punto. */
export function pasoCerca(huella: readonly Punto[], punto: Punto, radio: number): boolean {
  return huella.some((p, i) => distanciaASegmento(punto, huella[i - 1] ?? p, p) <= radio)
}
