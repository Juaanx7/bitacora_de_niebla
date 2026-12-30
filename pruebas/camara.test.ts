import { describe, expect, it } from 'vitest'
import { leerFuentes } from '../herramientas/contenido'
import { ENCUADRADA, loQueFalta, textoDeAyuda, textoMasLargo } from '../src/camara/ayuda'
import {
  acercar,
  arrastrar,
  centroDe,
  crearMarco,
  enLaImagen,
  limitar,
  MARGEN_DEL_CENTRO,
  miradaInicial,
  revisar,
  ZOOM,
  type Marco,
  type Mirada,
} from '../src/camara/encuadre'
import type { Tamano } from '../src/contenido/tipos'
import { validarContenido } from '../src/contenido/validar'

const fuentes = leerFuentes(process.cwd())
const paisajes = validarContenido(fuentes).lugares.map(({ id, paisaje }) => {
  const imagen = fuentes.medidas?.[`paisajes/${paisaje.archivo}`]
  if (!imagen) throw new Error(`falta la medida de ${paisaje.archivo}`)
  return { id, paisaje, imagen }
})

const PANTALLAS: Tamano[] = [
  { ancho: 360, alto: 640 },
  { ancho: 393, alto: 760 },
  { ancho: 393, alto: 852 },
  { ancho: 344, alto: 882 },
  { ancho: 740, alto: 360 },
  { ancho: 768, alto: 1024 },
  { ancho: 1280, alto: 800 },
  { ancho: 1920, alto: 1080 },
  { ancho: 3440, alto: 1440 },
]

/** El visor con el lugar que dejan, más o menos, el texto y los controles. */
const casos = paisajes.flatMap(({ id, paisaje, imagen }) =>
  PANTALLAS.map((pantalla) => {
    const hueco = { x: 12, y: 80, ancho: pantalla.ancho - 24, alto: pantalla.alto - 190 }
    const marco = crearMarco(hueco, pantalla, paisaje.encuadre, imagen)
    return { nombre: `${id} a ${pantalla.ancho} × ${pantalla.alto}`, paisaje, imagen, pantalla, hueco, marco }
  }),
)

/** Lo que se ve de la imagen, en sus píxeles. */
function loVisible(mirada: Mirada, marco: Marco) {
  const { x, y, ancho, alto } = marco.campo
  const a = enLaImagen({ x, y }, mirada, marco)
  const b = enLaImagen({ x: x + ancho, y: y + alto }, mirada, marco)
  return { x0: a.x, y0: a.y, x1: b.x, y1: b.y }
}

describe.each(casos)('$nombre', ({ paisaje, imagen, pantalla, hueco, marco }) => {
  const exacta = { ...centroDe(paisaje.encuadre), zoom: 1 }

  it('el visor entra en su lugar, con la proporción de la foto', () => {
    const { visor } = marco
    expect(visor.ancho / visor.alto).toBeCloseTo(paisaje.encuadre.ancho / paisaje.encuadre.alto)
    expect(visor.x).toBeGreaterThanOrEqual(hueco.x - 1e-6)
    expect(visor.y).toBeGreaterThanOrEqual(hueco.y - 1e-6)
    expect(visor.x + visor.ancho).toBeLessThanOrEqual(hueco.x + hueco.ancho + 1e-6)
    expect(visor.y + visor.alto).toBeLessThanOrEqual(hueco.y + hueco.alto + 1e-6)
  })

  it('la posición exacta coincide y se puede alcanzar; la de inicio no coincide', () => {
    const alcanzada = limitar(exacta, marco, imagen)
    expect(alcanzada.x).toBeCloseTo(exacta.x)
    expect(alcanzada.y).toBeCloseTo(exacta.y)
    expect(revisar(alcanzada, paisaje.encuadre).coincide).toBe(true)
    expect(revisar(miradaInicial(paisaje, marco, imagen), paisaje.encuadre).coincide).toBe(false)
  })

  it('nunca se ve más allá de la imagen', () => {
    const { campo, visor } = marco
    expect(campo.x).toBeGreaterThanOrEqual(0)
    expect(campo.x + campo.ancho).toBeLessThanOrEqual(pantalla.ancho + 1e-6)
    // El campo cubre siempre el visor entero.
    expect(campo.y).toBeLessThanOrEqual(visor.y + 1e-6)
    expect(campo.y + campo.alto).toBeGreaterThanOrEqual(visor.y + visor.alto - 1e-6)
    const miradas = [miradaInicial(paisaje, marco, imagen)]
    for (const zoom of [ZOOM.minimo, 1, ZOOM.inicial, ZOOM.maximo]) {
      for (const [dx, dy] of [[9999, 9999], [-9999, 9999], [9999, -9999], [-9999, -9999]] as const) {
        const borde = arrastrar(limitar({ ...exacta, zoom }, marco, imagen), dx, dy, marco, imagen)
        miradas.push(borde, acercar(borde, 0, marco, imagen), acercar(borde, 9, marco, imagen, { x: 0, y: 0 }))
      }
    }
    for (const mirada of miradas) {
      expect(mirada.zoom).toBeGreaterThanOrEqual(ZOOM.minimo)
      expect(mirada.zoom).toBeLessThanOrEqual(ZOOM.maximo)
      const { x0, y0, x1, y1 } = loVisible(mirada, marco)
      expect(Math.min(x0, y0)).toBeGreaterThanOrEqual(-1e-6)
      expect(x1).toBeLessThanOrEqual(imagen.ancho + 1e-6)
      expect(y1).toBeLessThanOrEqual(imagen.alto + 1e-6)
    }
  })

  it('con dos dedos, lo que estaba entre ellos los sigue', () => {
    const { x, y } = centroDe(marco.visor)
    const desde = { x: x + 20, y: y - 15 }
    const hasta = { x: x + 26, y: y - 12 }
    const antes = limitar({ ...exacta, zoom: 1.3 }, marco, imagen)
    const despues = acercar(antes, 1.45, marco, imagen, hasta, desde)
    expect(despues.zoom).toBe(1.45)
    const debajo = enLaImagen(desde, antes, marco)
    const ahora = enLaImagen(hasta, despues, marco)
    expect(ahora.x).toBeCloseTo(debajo.x)
    expect(ahora.y).toBeCloseTo(debajo.y)
  })
})

it('si la foto es vertical, en un teléfono parado y en una PC el paisaje llena la pantalla', () => {
  for (const { paisaje, pantalla, marco } of casos) {
    if (paisaje.encuadre.ancho > paisaje.encuadre.alto) continue
    if (pantalla.ancho > 2000 || pantalla.alto < 600) continue
    expect(marco.campo).toEqual({ x: 0, y: 0, ...pantalla })
  }
})

describe('qué falta para el encuadre', () => {
  const encuadre = { x: 1000, y: 500, ancho: 400, alto: 600 }
  const en = (dx: number, dy: number, zoom = 1) => revisar({ x: 1200 + dx, y: 800 + dy, zoom }, encuadre)

  it('perdona hasta el margen en cada eje y en el zoom', () => {
    const casi = MARGEN_DEL_CENTRO - 1
    expect(en(casi, -casi, 1.12).coincide).toBe(true)
    expect(en(MARGEN_DEL_CENTRO, 0).coincide).toBe(false)
    expect(en(0, -MARGEN_DEL_CENTRO).coincide).toBe(false)
    expect(en(0, 0, 1.14).coincide).toBe(false)
    expect(en(0, 0, 0.86).coincide).toBe(false)
  })

  it('el texto empieza con la ayuda, sigue con el zoom y, si se hace tarde, dice hacia dónde', () => {
    const ayuda = 'el molino al centro'
    expect(textoDeAyuda(en(-200, 0, 1.3), ayuda, false)).toBe('Pista: el molino al centro')
    expect(textoDeAyuda(en(-200, 0, 1.3), ayuda, true)).toBe(
      'Pista: el molino al centro. Probá un poco más a la derecha',
    )
    expect(textoDeAyuda(en(200, 200), ayuda, true)).toContain('más a la izquierda y arriba')
    expect(textoDeAyuda(en(0, 0, 1.3), ayuda, false)).toBe('Alejá un poco el zoom')
    expect(textoDeAyuda(en(0, 0, 0.86), ayuda, true)).toBe('Acercá un poco el zoom')
    expect(textoDeAyuda(en(10, 10), ayuda, true)).toBe(ENCUADRADA)
    expect(textoMasLargo(ayuda)).toContain('a la izquierda y arriba')
  })

  it('a los lectores de pantalla les dice hacia dónde falta desde el primer movimiento', () => {
    expect(loQueFalta(en(-200, -200, 1.3))).toBe('Falta mirar más a la derecha y abajo.')
    expect(loQueFalta(en(0, 0, 1.3))).toBe('El centro está bien. Alejá un poco el zoom.')
    expect(loQueFalta(en(0, 0))).toBe(ENCUADRADA)
  })
})
