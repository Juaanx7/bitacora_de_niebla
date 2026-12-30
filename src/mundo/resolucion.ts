/** Píxeles por punto de pantalla, de más a menos nítido. */
const NIVELES = [2, 1.5, 1.25] as const
/** Un cuadro que tarda más que esto, en milisegundos, ya se nota. */
const LENTO = 20
/**
 * Cuánto hay que caminar para decidir. Se suma entre caminatas, porque la que sale de un toque
 * suele durar menos.
 */
const MUESTRA = 2000
/** Lo que no se cuenta después de una pausa o de un cambio de tamaño. */
const DESCANSO = 500
/** Lo máximo que pesa un cuadro, para que un tropiezo suelto no parezca lentitud. */
const TOPE_POR_CUADRO = 100
/** Bajar sirvió si los cuadros tardan, como mucho, esta parte de lo que tardaban. */
const MEJORA = 0.9

/**
 * Baja la nitidez del mapa si el dispositivo no llega a dibujarlo con fluidez al caminar. No la
 * vuelve a subir, salvo que bajarla no haya servido: ahí lo que frena es otra cosa, como el modo
 * de bajo consumo, y deja de probar.
 */
export class Resolucion {
  private tope: number = NIVELES[0]
  /** Lo que había antes de la última bajada, hasta saber si sirvió. */
  private previa: { readonly tope: number; readonly media: number } | null = null
  private rendida = false
  private descanso = DESCANSO
  private tiempo = 0
  private cuadros = 0

  /** Los píxeles por punto que conviene usar en una pantalla que tiene `puntos`. */
  enUso(puntos: number): number {
    return Math.min(this.tope, puntos || 1)
  }

  /** Cuenta un cuadro de caminata. Devuelve si hay que cambiar la resolución. */
  anotar(milisegundos: number, puntos: number): boolean {
    if (this.rendida) return false
    if (this.descanso > 0) {
      this.descanso -= milisegundos
      return false
    }
    this.tiempo += Math.min(milisegundos, TOPE_POR_CUADRO)
    this.cuadros++
    if (this.tiempo < MUESTRA) return false

    const media = this.tiempo / this.cuadros
    this.tiempo = this.cuadros = 0
    const { previa } = this
    this.previa = null
    if (previa && media > LENTO && media > previa.media * MEJORA) {
      this.tope = previa.tope
      this.rendida = true
      return true
    }
    if (media <= LENTO) return false
    const actual = this.enUso(puntos)
    const menor = NIVELES.find((nivel) => nivel < actual)
    if (menor === undefined) return false
    this.previa = { tope: this.tope, media }
    this.tope = menor
    this.interrumpir()
    return true
  }

  /** Hubo una pausa o cambió el tamaño: lo contado hasta acá no sirve. */
  interrumpir() {
    this.descanso = DESCANSO
    this.tiempo = this.cuadros = 0
  }
}
