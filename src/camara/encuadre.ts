import type { Medida, Paisaje, Rectangulo, Tamano } from '../contenido/tipos.ts'

/** El zoom 1 es el de la foto real. */
export const ZOOM = { minimo: 0.85, maximo: 1.7, inicial: 1.3 } as const
/** Lo que se le perdona al encuadre: píxeles de la imagen en cada eje, y zoom. Es un gusto, no un examen. */
export const MARGEN_DEL_CENTRO = 75
export const MARGEN_DEL_ZOOM = 0.13

/** Hacia dónde apunta la cámara: el píxel de la imagen que está en el centro del visor. */
export interface Mirada extends Medida {
  readonly zoom: number
}

/** Dónde queda cada cosa en la pantalla, en puntos. */
export interface Marco {
  readonly visor: Rectangulo
  /**
   * La parte de la pantalla donde se pinta el paisaje. Es toda, salvo en pantallas mucho más largas
   * que la imagen: ahí se recorta para que nunca se vea más allá de ella con ningún zoom.
   */
  readonly campo: Rectangulo
  /** Puntos de pantalla por píxel de la imagen con el zoom en 1. */
  readonly escala: number
}

const acotar = (valor: number, minimo: number, maximo: number) => Math.max(minimo, Math.min(maximo, valor))

export const centroDe = ({ x, y, ancho, alto }: Rectangulo): Medida => ({ x: x + ancho / 2, y: y + alto / 2 })

/** Pone en `hueco` el visor más grande que entra, con la proporción de la foto. */
export function crearMarco(hueco: Rectangulo, pantalla: Tamano, encuadre: Rectangulo, imagen: Tamano): Marco {
  const escala = Math.max(0.01, Math.min(hueco.ancho / encuadre.ancho, hueco.alto / encuadre.alto))
  const [ancho, alto] = [encuadre.ancho * escala, encuadre.alto * escala]
  const visor = {
    x: hueco.x + (hueco.ancho - ancho) / 2,
    y: hueco.y + (hueco.alto - alto) / 2,
    ancho,
    alto,
  }
  // Cada lado llega hasta donde alcanza la imagen con el encuadre exacto y el zoom más lejano.
  const medio = centroDe(visor)
  const meta = centroDe(encuadre)
  const lejos = escala * ZOOM.minimo
  const x0 = Math.max(0, medio.x - meta.x * lejos)
  const y0 = Math.max(0, medio.y - meta.y * lejos)
  const x1 = Math.min(pantalla.ancho, medio.x + (imagen.ancho - meta.x) * lejos)
  const y1 = Math.min(pantalla.alto, medio.y + (imagen.alto - meta.y) * lejos)
  return { visor, escala, campo: { x: x0, y: y0, ancho: x1 - x0, alto: y1 - y0 } }
}

/** Corre la mirada lo necesario para que el campo no muestre nada de afuera de la imagen. */
export function limitar(mirada: Mirada, { visor, campo, escala }: Marco, imagen: Tamano): Mirada {
  const zoom = acotar(mirada.zoom, ZOOM.minimo, ZOOM.maximo)
  const puntos = escala * zoom
  const medio = centroDe(visor)
  return {
    x: acotar(mirada.x, (medio.x - campo.x) / puntos, imagen.ancho - (campo.x + campo.ancho - medio.x) / puntos),
    y: acotar(mirada.y, (medio.y - campo.y) / puntos, imagen.alto - (campo.y + campo.alto - medio.y) / puntos),
    zoom,
  }
}

export function miradaInicial({ encuadre, inicio }: Paisaje, marco: Marco, imagen: Tamano): Mirada {
  const { x, y } = centroDe(encuadre)
  return limitar({ x: x + inicio.x, y: y + inicio.y, zoom: ZOOM.inicial }, marco, imagen)
}

/** El paisaje acompaña al dedo, así que la mirada va para el otro lado. */
export function arrastrar(mirada: Mirada, dx: number, dy: number, marco: Marco, imagen: Tamano): Mirada {
  const puntos = marco.escala * mirada.zoom
  return limitar({ ...mirada, x: mirada.x - dx / puntos, y: mirada.y - dy / puntos }, marco, imagen)
}

/**
 * Cambia el zoom. El píxel de la imagen que estaba debajo de `desde` queda debajo de `hasta`; si no
 * se dicen, queda quieto el centro del visor.
 */
export function acercar(
  mirada: Mirada,
  zoom: number,
  marco: Marco,
  imagen: Tamano,
  hasta: Medida = centroDe(marco.visor),
  desde: Medida = hasta,
): Mirada {
  const nuevo = acotar(zoom, ZOOM.minimo, ZOOM.maximo)
  const debajo = enLaImagen(desde, mirada, marco)
  const medio = centroDe(marco.visor)
  const puntos = marco.escala * nuevo
  return limitar(
    { x: debajo.x - (hasta.x - medio.x) / puntos, y: debajo.y - (hasta.y - medio.y) / puntos, zoom: nuevo },
    marco,
    imagen,
  )
}

/** El píxel de la imagen que se ve en un punto de la pantalla. */
export function enLaImagen(punto: Medida, mirada: Mirada, { visor, escala }: Marco): Medida {
  const medio = centroDe(visor)
  const puntos = escala * mirada.zoom
  return { x: mirada.x + (punto.x - medio.x) / puntos, y: mirada.y + (punto.y - medio.y) / puntos }
}

export interface Revision {
  readonly coincide: boolean
  /** Hacia dónde falta mirar en cada eje: -1, 0 o 1. */
  readonly horizontal: number
  readonly vertical: number
  /** Qué falta hacer con el zoom: alejar (-1), nada (0) o acercar (1). */
  readonly zoom: number
}

export function revisar({ x, y, zoom }: Mirada, encuadre: Rectangulo): Revision {
  const falta = (distancia: number, margen: number) => (Math.abs(distancia) < margen ? 0 : Math.sign(distancia))
  const meta = centroDe(encuadre)
  const revision = {
    horizontal: falta(meta.x - x, MARGEN_DEL_CENTRO),
    vertical: falta(meta.y - y, MARGEN_DEL_CENTRO),
    zoom: falta(1 - zoom, MARGEN_DEL_ZOOM),
  }
  return { ...revision, coincide: !revision.horizontal && !revision.vertical && !revision.zoom }
}
