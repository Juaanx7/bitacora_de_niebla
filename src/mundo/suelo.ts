import { CanvasSource, Container, Rectangle, Sprite, Texture, type Renderer, type WebGLRenderer } from 'pixi.js'
import type { Rectangulo } from './paisaje.ts'
import { ALTO, ANCHO } from './proyeccion.ts'

const LADO = 1024
/** Lo que cada baldosa repite de sus vecinas, para que no se vean las uniones. */
const SOLAPA = 8
/** Píxeles por unidad de mapa. */
const NITIDEZ = 1.5

type Pintar = (c: CanvasRenderingContext2D, zona: Rectangulo) => void

/** El suelo pintado en baldosas. Todas usan el mismo lienzo, que se sube a la placa y se reusa. */
export class Suelo {
  readonly capa = new Container({ isRenderGroup: true })
  private readonly pintar: Pintar
  private readonly renderizador: Renderer
  private destruido = false

  constructor(pintar: Pintar, renderizador: Renderer) {
    this.pintar = pintar
    this.renderizador = renderizador
  }

  /** Pinta todo el suelo, cediendo el turno entre baldosas para no trabar la página. */
  async preparar(): Promise<void> {
    const lienzo = document.createElement('canvas')
    lienzo.width = lienzo.height = LADO
    const c = lienzo.getContext('2d', { alpha: false })
    if (!c) throw new Error('El navegador no permite dibujar en un lienzo')
    const viejas = this.capa.removeChildren()
    const util = (LADO - SOLAPA * 2) / NITIDEZ
    for (let y = 0; y < ALTO; y += util) {
      for (let x = 0; x < ANCHO; x += util) {
        await new Promise((seguir) => setTimeout(seguir))
        if (this.destruido) return
        this.capa.addChild(this.pintarBaldosa(c, x, y))
      }
    }
    lienzo.width = lienzo.height = 0
    for (const baldosa of viejas) baldosa.destroy({ texture: true, textureSource: true })
  }

  private pintarBaldosa(c: CanvasRenderingContext2D, x: number, y: number): Sprite {
    const solapa = SOLAPA / NITIDEZ
    const lado = LADO / NITIDEZ
    const zona = { x0: x - solapa, y0: y - solapa, x1: x - solapa + lado, y1: y - solapa + lado }
    c.setTransform(NITIDEZ, 0, 0, NITIDEZ, -zona.x0 * NITIDEZ, -zona.y0 * NITIDEZ)
    this.pintar(c, zona)

    const fuente = new CanvasSource({
      resource: c.canvas,
      resolution: NITIDEZ,
      autoGenerateMipmaps: true,
      scaleMode: 'linear',
      alphaMode: 'no-premultiply-alpha',
    })
    // Sube la baldosa ya mismo, porque el lienzo se reusa para la siguiente.
    ;(this.renderizador as WebGLRenderer).texture.initSource(fuente)
    const ancho = Math.min(lado - solapa * 2, ANCHO - x)
    const alto = Math.min(lado - solapa * 2, ALTO - y)
    const baldosa = new Sprite(
      new Texture({ source: fuente, frame: new Rectangle(solapa, solapa, ancho, alto) }),
    )
    baldosa.position.set(x, y)
    return baldosa
  }

  destruir() {
    this.destruido = true
    this.capa.destroy({ children: true, texture: true, textureSource: true })
  }
}
