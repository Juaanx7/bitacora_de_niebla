import { ALTO, ANCHO, type Punto } from './proyeccion.ts'

export interface Pantalla {
  readonly ancho: number
  readonly alto: number
  /** Lo que tapa la bandeja en el borde de abajo. */
  readonly abajo?: number
}

/** La cámara mira un punto del mundo. `escala` son los puntos de pantalla por unidad de mapa. */
export interface Vista extends Punto {
  readonly escala: number
}

export const CENTRO: Punto = { x: ANCHO / 2, y: ALTO / 2 }

/** Escala con la que el mundo entero entra en la parte libre de la pantalla. */
export const escalaEntera = ({ ancho, alto, abajo = 0 }: Pantalla) =>
  Math.min(ancho / ANCHO, (alto - abajo) / ALTO)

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

/**
 * Corre la vista lo necesario para no mostrar nada de afuera del mundo. Detrás de la bandeja sí
 * puede quedar un poco: si no, ella taparía al personaje cuando camina por el borde de abajo.
 */
export function limitarCentro({ x, y, escala }: Vista, { ancho, alto, abajo = 0 }: Pantalla): Vista {
  const limitar = (valor: number, total: number, antes: number, despues: number) =>
    antes + despues >= total
      ? (total + antes - despues) / 2
      : Math.max(antes, Math.min(total - despues, valor))
  const [medioAncho, medioAlto] = [ancho / 2 / escala, alto / 2 / escala]
  return {
    x: limitar(x, ANCHO, medioAncho, medioAncho),
    y: limitar(y, ALTO, medioAlto, medioAlto - abajo / escala),
    escala,
  }
}

/** La vista que deja un punto en el centro de la parte libre de la pantalla. */
export const centrarEn = ({ x, y }: Punto, escala: number, pantalla: Pantalla): Vista =>
  limitarCentro({ x, y: y + (pantalla.abajo ?? 0) / 2 / escala, escala }, pantalla)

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
