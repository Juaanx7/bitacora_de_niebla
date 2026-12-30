import type { Tamano } from '../contenido/tipos.ts'
import { ZOOM } from './encuadre.ts'

/** Se guarda solo el último, todavía comprimido: así abrir la cámara al llegar no espera la descarga. */
let ultimo: { readonly direccion: string; readonly archivo: Promise<Blob> } | null = null

/** Descarga un paisaje, o devuelve la descarga en curso si es el último que se pidió. */
export function pedirPaisaje(direccion: string): Promise<Blob> {
  if (ultimo?.direccion === direccion) return ultimo.archivo
  const archivo = descargar(direccion)
  const pedido = { direccion, archivo }
  ultimo = pedido
  // Uno que falló no se recuerda, para que reintentar lo vuelva a pedir.
  archivo.catch(() => {
    if (ultimo === pedido) ultimo = null
  })
  return archivo
}

async function descargar(direccion: string): Promise<Blob> {
  const respuesta = await fetch(direccion)
  if (!respuesta.ok) throw new Error(`${direccion}: ${respuesta.status}`)
  return respuesta.blob()
}

export interface PaisajePintado {
  readonly lienzo: HTMLCanvasElement
  readonly imagen: Tamano
  /** Devuelve ya mismo la memoria, sin esperar a que el navegador limpie. */
  soltar(): void
}

/**
 * Pinta el paisaje una sola vez en un lienzo. Después se mueve con `transform`: arrastrarlo no
 * vuelve a pintar nada, solo lo acomoda la placa de video.
 * `escala` son los puntos de pantalla por píxel de la imagen en el visor más grande posible.
 */
export async function pintarPaisaje(archivo: Blob, escala: number): Promise<PaisajePintado> {
  const dibujo = await createImageBitmap(archivo)
  try {
    const imagen = { ancho: dibujo.width, alto: dibujo.height }
    // No hace falta más detalle que el del zoom más cercano. Además, achicarlo menos evita el serruchado.
    const detalle = Math.min(1, escala * ZOOM.maximo * window.devicePixelRatio)
    const lienzo = document.createElement('canvas')
    lienzo.width = Math.round(imagen.ancho * detalle)
    lienzo.height = Math.round(imagen.alto * detalle)
    const c = lienzo.getContext('2d', { alpha: false })
    if (!c) throw new Error('No hay memoria para el paisaje')
    c.imageSmoothingQuality = 'high'
    c.drawImage(dibujo, 0, 0, lienzo.width, lienzo.height)
    return {
      lienzo,
      imagen,
      soltar() {
        lienzo.remove()
        lienzo.width = 0
        lienzo.height = 0
      },
    }
  } finally {
    dibujo.close()
  }
}
