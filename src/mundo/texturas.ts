import {
  CanvasSource,
  ImageSource,
  Sprite,
  Texture,
  type Container,
  type Renderer,
  type WebGLRenderer,
} from 'pixi.js'
import type { Rotulo } from '../contenido/tipos.ts'
import type { Punto } from './proyeccion.ts'

const LETRA = 'Grandstander, "Trebuchet MS", sans-serif'
const NARANJA = '#ea6f2b'
const TINTA = '#2b1206'
const CREMA = '#fff6de'

export async function cargarImagen(direccion: string): Promise<Texture> {
  const imagen = new Image()
  imagen.src = direccion
  await imagen.decode()
  return new Texture({
    source: new ImageSource({ resource: imagen, autoGenerateMipmaps: true, scaleMode: 'linear' }),
  })
}

/** El navegador no espera a las tipografías para dibujar en un lienzo: hay que pedirlas antes. */
export async function cargarLetra(): Promise<void> {
  // Si la tipografía falla, los carteles salen con la de reemplazo.
  await document.fonts.load(`700 20px ${LETRA}`).catch(() => [])
}

/** Sube a la placa de video las texturas de todo lo que hay en la capa, aunque todavía no se vea. */
export function subirTexturas(renderizador: Renderer, capa: Container, otras: readonly Texture[] = []) {
  const { texture: placa } = renderizador as WebGLRenderer
  const subir = (parte: Container) => {
    if (parte instanceof Sprite) placa.initSource(parte.texture.source)
    parte.children.forEach(subir)
  }
  subir(capa)
  for (const { source } of otras) placa.initSource(source)
}

/** Nitidez de lo que se pinta en lienzos: alcanza para el zoom máximo en pantallas de 2 píxeles por punto. */
const NITIDEZ = 3

function pintarTextura(
  ancho: number,
  alto: number,
  pintar: (c: CanvasRenderingContext2D) => void,
): Texture {
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.ceil(ancho * NITIDEZ)
  lienzo.height = Math.ceil(alto * NITIDEZ)
  const c = lienzo.getContext('2d')
  if (c) {
    c.scale(NITIDEZ, NITIDEZ)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.lineJoin = 'round'
    pintar(c)
  }
  return new Texture({
    source: new CanvasSource({
      resource: lienzo,
      resolution: NITIDEZ,
      autoGenerateMipmaps: true,
      scaleMode: 'linear',
    }),
  })
}

function medirTexto(texto: string, letra: string): number {
  const c = document.createElement('canvas').getContext('2d')
  if (!c) return texto.length * 12
  c.font = letra
  return c.measureText(texto).width
}

/** El nombre de un lugar encontrado, sobre fondo naranja. */
export function pintarCartel(nombre: string): Texture {
  const letra = `700 17px ${LETRA}`
  const ancho = Math.ceil(medirTexto(nombre, letra)) + 24
  return pintarTextura(ancho, 28, (c) => {
    c.fillStyle = NARANJA
    c.beginPath()
    c.roundRect(1, 1, ancho - 2, 26, [11, 14, 10, 13])
    c.fill()
    c.font = letra
    c.fillStyle = TINTA
    c.fillText(nombre, ancho / 2, 15.5)
  })
}

const ROTULOS: Record<Rotulo['tipo'] | 'plaza', { cuerpo: number; color: string; halo: string }> = {
  calle: { cuerpo: 20, color: '#3c3a22', halo: '#ecdcb0' },
  plaza: { cuerpo: 17, color: '#26382f', halo: '#cfd69a' },
  rio: { cuerpo: 26, color: '#fff', halo: '#2f6f7e' },
  // Marrón y no naranja, porque una salida del pueblo no se puede tocar ni descubrir.
  salida: { cuerpo: 22, color: '#fff', halo: '#80502f' },
}

export function pintarRotulo(texto: string, tipo: keyof typeof ROTULOS): Texture {
  const { cuerpo, color, halo } = ROTULOS[tipo]
  const letra = `700 ${cuerpo}px ${LETRA}`
  const ancho = Math.ceil(medirTexto(texto, letra)) + 16
  const alto = cuerpo + 16
  return pintarTextura(ancho, alto, (c) => {
    c.font = letra
    c.lineWidth = 7
    c.strokeStyle = halo
    c.strokeText(texto, ancho / 2, alto / 2)
    c.fillStyle = color
    c.fillText(texto, ancho / 2, alto / 2)
  })
}

/** Globito de un vecino con el que todavía no se habló. */
export const PUNTA_DEL_GLOBITO: Punto = { x: 0.03, y: 1 }
export const pintarGlobito = () =>
  pintarTextura(32, 34, (c) => {
    c.fillStyle = NARANJA
    c.beginPath()
    c.roundRect(1, 0, 30, 24, 9)
    c.moveTo(7, 20)
    c.lineTo(1, 33)
    c.lineTo(19, 22)
    c.fill()
    c.fillStyle = CREMA
    for (const x of [9, 16, 23]) {
      c.beginPath()
      c.arc(x, 12, 2.3, 0, Math.PI * 2)
      c.fill()
    }
  })

/** Cada punto del camino que falta recorrer. */
export const pintarHuella = () =>
  pintarTextura(8, 8, (c) => {
    c.fillStyle = NARANJA
    c.beginPath()
    c.arc(4, 4, 3, 0, Math.PI * 2)
    c.fill()
  })

/** Aro que destaca un lugar recién encontrado. */
export const pintarAro = () =>
  pintarTextura(220, 90, (c) => {
    c.lineWidth = 6
    c.strokeStyle = NARANJA
    c.beginPath()
    c.ellipse(110, 45, 104, 39, 0, 0, Math.PI * 2)
    c.stroke()
  })
