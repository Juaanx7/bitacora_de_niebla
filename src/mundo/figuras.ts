import { Container, Rectangle, Sprite, Texture } from 'pixi.js'
import type { Dibujo, Lugar, Vecino } from '../contenido/tipos.ts'
import type { Mirada } from './caminata.ts'
import { distancia, type Punto } from './proyeccion.ts'
import type { PuntoEnRed, Ruta } from './red.ts'
import {
  pintarAro,
  pintarCartel,
  pintarGlobito,
  pintarHuella,
  PUNTA_DEL_GLOBITO,
} from './texturas.ts'

/** Píxeles por unidad de mapa de los lugares y vecinos. */
export const DETALLE_DE_DIBUJO = 2

const suavizar = (t: number) => t * t * (3 - 2 * t)
const entre0y1 = (valor: number) => Math.max(0, Math.min(1, valor))

abstract class Figura {
  readonly cuerpo = new Container()
  readonly pie: Punto
  readonly llegada: PuntoEnRed
  protected readonly dibujo: Sprite

  constructor(textura: Texture, { ancla }: Dibujo, pie: Punto, llegada: PuntoEnRed) {
    this.pie = pie
    this.llegada = llegada
    this.dibujo = new Sprite({
      texture: textura,
      anchor: { x: ancla.x / textura.width, y: ancla.y / textura.height },
      scale: 1 / DETALLE_DE_DIBUJO,
    })
    this.cuerpo.addChild(this.dibujo)
    this.cuerpo.position.copyFrom(pie)
    this.cuerpo.zIndex = pie.y
  }

  /** Solo se puede tocar lo que se ve. */
  get visible() {
    return this.cuerpo.alpha > 0.5
  }

  /** Aparece junto con el claro, así nada se adivina a través de la niebla. */
  protected mostrar(claridad: number) {
    this.cuerpo.alpha = suavizar(entre0y1((claridad - 0.15) / 0.35))
    this.cuerpo.visible = this.cuerpo.alpha > 0
  }
}

/** Cuánto dura el destaque de un lugar recién encontrado, en milisegundos. */
const DESTAQUE = 2600
const SALTITO = 420

export class FiguraDeLugar extends Figura {
  readonly id: string
  readonly origen: Lugar
  /** Va en una capa propia, por encima de la niebla. */
  readonly cartel: Sprite
  readonly altoDelCartel: number
  encontrado: boolean
  private readonly aro: Sprite
  private destaque = Infinity
  private aparicion = 1

  constructor(lugar: Lugar, textura: Texture, pie: Punto, llegada: PuntoEnRed, encontrado: boolean) {
    super(textura, lugar.dibujo, pie, llegada)
    this.id = lugar.id
    this.origen = lugar
    this.encontrado = encontrado
    this.altoDelCartel = lugar.dibujo.rotuloY
    this.cartel = new Sprite({ texture: pintarCartel(lugar.nombre), anchor: 0.5 })
    this.aro = new Sprite({ texture: pintarAro(), anchor: 0.5, visible: false })
    this.cuerpo.addChildAt(this.aro, 0)
  }

  destacar() {
    this.encontrado = true
    this.destaque = 0
  }

  mover(milisegundos: number, claridad: number, tamano: number, verTodo: boolean, quieta: boolean) {
    // Al ver todo el mapa se esconde lo que falta descubrir, también si la niebla ya se abrió.
    const meta = verTodo && !this.encontrado ? 0 : 1
    this.aparicion = quieta ? meta : this.aparicion + (meta - this.aparicion) * entre0y1(milisegundos / 120)
    this.mostrar(claridad)
    this.cuerpo.alpha *= this.aparicion

    this.destaque += milisegundos
    const salto = quieta ? 0 : Math.sin(entre0y1(this.destaque / SALTITO) * Math.PI) * 0.22
    this.cuerpo.scale.set(tamano * (1 + salto))
    this.aro.visible = this.destaque < DESTAQUE
    if (this.aro.visible && !quieta) {
      const parte = this.destaque / DESTAQUE
      this.aro.scale.set(0.6 + 0.4 * Math.min(1, parte * 5))
      this.aro.alpha = 1 - suavizar(parte)
    }
    this.cartel.visible = this.encontrado
  }

  destruir() {
    this.cartel.destroy({ texture: true, textureSource: true })
    this.aro.destroy({ texture: true, textureSource: true })
    this.cuerpo.destroy({ children: true, texture: true, textureSource: true })
  }
}

export class FiguraDeVecino extends Figura {
  readonly id: string
  hablado: boolean
  private readonly globito: Sprite
  private readonly altoDelGlobito: number

  constructor(vecino: Vecino, textura: Texture, pie: Punto, llegada: PuntoEnRed, hablado: boolean) {
    super(textura, vecino.dibujo, pie, llegada)
    this.id = vecino.id
    this.hablado = hablado
    this.altoDelGlobito = 6 - vecino.dibujo.ancla.y / DETALLE_DE_DIBUJO
    this.globito = new Sprite({ texture: pintarGlobito(), anchor: PUNTA_DEL_GLOBITO })
    this.globito.position.set(14, this.altoDelGlobito)
    this.cuerpo.addChild(this.globito)
  }

  mover(reloj: number, claridad: number, tamano: number, quieta: boolean) {
    this.mostrar(claridad)
    this.cuerpo.scale.set(tamano)
    this.globito.visible = !this.hablado
    this.globito.y = this.altoDelGlobito + (quieta ? 0 : Math.sin(reloj / 350) * 3)
  }

  destruir() {
    this.globito.destroy({ texture: true, textureSource: true })
    this.cuerpo.destroy({ children: true, texture: true, textureSource: true })
  }
}

const CELDA = { ancho: 216, alto: 324, pie: { x: 96, y: 288 } }
const DETALLE_DEL_PERSONAJE = 3
const TAMANO_DEL_PERSONAJE = 0.8
const PASOS = 8
/** Milisegundos que tarda en dar los ocho pasos de la hoja. */
const CICLO = 483
const FILAS: Record<Mirada, number> = { frente: 0, espalda: 1, derecha: 2, izquierda: 2 }

export class FiguraDelPersonaje {
  readonly cuerpo: Sprite
  private readonly hoja: Texture
  private readonly cuadros: Texture[][]
  private reloj = 0

  constructor(hoja: Texture) {
    this.hoja = hoja
    this.cuadros = [0, 1, 2].map((fila) =>
      Array.from({ length: PASOS + 1 }, (_, columna) => {
        const { ancho, alto } = CELDA
        const frame = new Rectangle(columna * ancho, fila * alto, ancho, alto)
        return new Texture({ source: hoja.source, frame })
      }),
    )
    this.cuerpo = new Sprite({
      texture: this.cuadros[0]?.[0] ?? hoja,
      anchor: { x: CELDA.pie.x / CELDA.ancho, y: CELDA.pie.y / CELDA.alto },
    })
  }

  mover(milisegundos: number, punto: Punto, mirada: Mirada, camina: boolean, tamano: number) {
    this.reloj = camina ? this.reloj + milisegundos : 0
    const columna = camina ? 1 + (Math.floor((this.reloj / CICLO) * PASOS) % PASOS) : 0
    const cuadro = this.cuadros[FILAS[mirada]]?.[columna]
    if (cuadro) this.cuerpo.texture = cuadro
    const escala = (tamano * TAMANO_DEL_PERSONAJE) / DETALLE_DEL_PERSONAJE
    this.cuerpo.scale.set(mirada === 'izquierda' ? -escala : escala, escala)
    this.cuerpo.position.copyFrom(punto)
    // Medio punto más, para pasar por delante de un dibujo que está a la misma altura.
    this.cuerpo.zIndex = punto.y + 0.5
  }

  destruir() {
    this.cuerpo.destroy()
    for (const cuadro of this.cuadros.flat()) cuadro.destroy()
    this.hoja.destroy(true)
  }
}

const SEPARACION = 15

/** Los puntos que marcan el camino que falta. */
export class Huellas {
  readonly capa = new Container()
  private readonly textura = pintarHuella()
  private ruta: Ruta = []
  private puntos: { sprite: Sprite; falta: number }[] = []

  mostrar(desde: Punto, ruta: Ruta) {
    if (ruta === this.ruta) return
    this.ruta = ruta
    for (const { sprite } of this.puntos) sprite.destroy()
    this.puntos = []
    // Se miden desde el final, así al avanzar alcanza con esconder los que quedaron atrás.
    const vertices = [desde, ...ruta].reverse()
    let falta = 0
    let proximo = 0
    vertices.forEach((b, i) => {
      const a = vertices[i - 1]
      if (!a) return
      const largo = distancia(a, b)
      for (; proximo <= falta + largo; proximo += SEPARACION) {
        const parte = largo === 0 ? 0 : (proximo - falta) / largo
        const sprite = new Sprite({ texture: this.textura, anchor: 0.5 })
        sprite.position.set(a.x + (b.x - a.x) * parte, a.y + (b.y - a.y) * parte)
        this.capa.addChild(sprite)
        this.puntos.push({ sprite, falta: proximo })
      }
      falta += largo
    })
  }

  avanzar(falta: number, tamano: number) {
    for (const punto of this.puntos) {
      punto.sprite.visible = punto.falta < falta - 12
      punto.sprite.scale.set(tamano)
    }
  }

  destruir() {
    this.capa.destroy({ children: true })
    this.textura.destroy(true)
  }
}
