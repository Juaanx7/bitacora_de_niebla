import { ALTO, ANCHO, type Punto } from './proyeccion.ts'

export interface Pantalla {
  readonly ancho: number
  readonly alto: number
}

/** La cámara mira un punto del mundo. `escala` son los puntos de pantalla por unidad de mapa. */
export interface Vista extends Punto {
  readonly escala: number
}

export const CENTRO: Punto = { x: ANCHO / 2, y: ALTO / 2 }

/** Escala con la que el mundo entero entra en la pantalla. */
export const escalaEntera = ({ ancho, alto }: Pantalla) => Math.min(ancho / ANCHO, alto / ALTO)

/** Los límites del zoom al caminar. Nunca se aleja tanto como para ver más allá del mundo. */
export function limitesDeEscala({ ancho, alto }: Pantalla): { minima: number; maxima: number } {
  const natural = escalaNatural({ ancho, alto })
  const minima = Math.max(natural * 0.6, ancho / ANCHO, alto / ALTO)
  return { minima, maxima: Math.max(natural * 2, minima) }
}

export const escalaNatural = ({ alto }: Pantalla) => Math.max(0.62, Math.min(1.15, alto / 950))

export function limitarEscala(escala: number, pantalla: Pantalla): number {
  const { minima, maxima } = limitesDeEscala(pantalla)
  return Math.max(minima, Math.min(maxima, escala))
}

/** Corre la vista lo necesario para no mostrar nada de afuera del mundo. */
export function limitarCentro({ x, y, escala }: Vista, { ancho, alto }: Pantalla): Vista {
  const limitar = (valor: number, total: number, visible: number) =>
    visible >= total ? total / 2 : Math.max(visible / 2, Math.min(total - visible / 2, valor))
  return { x: limitar(x, ANCHO, ancho / escala), y: limitar(y, ALTO, alto / escala), escala }
}

export const aMundo = (p: Punto, vista: Vista, { ancho, alto }: Pantalla): Punto => ({
  x: vista.x + (p.x - ancho / 2) / vista.escala,
  y: vista.y + (p.y - alto / 2) / vista.escala,
})

/** Cambia la escala dejando quieto el punto del mundo que está debajo de `fijo`. */
export function acercarEn(fijo: Punto, escala: number, vista: Vista, pantalla: Pantalla): Vista {
  const debajo = aMundo(fijo, vista, pantalla)
  return {
    x: debajo.x - (fijo.x - pantalla.ancho / 2) / escala,
    y: debajo.y - (fijo.y - pantalla.alto / 2) / escala,
    escala,
  }
}
