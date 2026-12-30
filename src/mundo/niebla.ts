import type { Dibujo } from '../contenido/tipos.ts'
import { celdaDe, celdasEntre, centroDeCelda, type Posicion } from '../reglas/index.ts'
import { ALTO, ANCHO, desproyectar, distancia, proyectar, type Punto } from './proyeccion.ts'

/** Las celdas de la cuadrícula cuyo centro cae dentro del círculo. */
export function celdasDelCirculo({ x, y }: Punto, radio: number): number[] {
  const esquina = desproyectar({ x: Math.max(0, x - radio), y: Math.max(0, y - radio) })
  const opuesta = desproyectar({ x: Math.min(ANCHO, x + radio), y: Math.min(ALTO, y + radio) })
  return celdasEntre(esquina, opuesta).filter(
    (celda) => distancia({ x, y }, proyectar(centroDeCelda(celda))) <= radio,
  )
}

export interface Dibujado {
  readonly posicion: Posicion
  readonly dibujo: Dibujo
}

/** Dónde se apoya un dibujo en el suelo. */
export function pieDelDibujo({ posicion, dibujo }: Dibujado): Punto {
  const { x, y } = proyectar(posicion)
  return { x: x + dibujo.desplazamiento.x, y: y + dibujo.desplazamiento.y }
}

/** El claro que abre un lugar se centra en su dibujo, no en su base. */
export function centroDelDibujo(lugar: Dibujado): Punto {
  const { x, y } = pieDelDibujo(lugar)
  return { x, y: y - 40 }
}

/** Unidades de mapa que cubre cada valor de la máscara. */
const LADO = 20
/** El ancho es múltiplo de 4 porque así lo piden las texturas de un solo canal. */
export const COLUMNAS = Math.ceil(ANCHO / LADO / 4) * 4
export const FILAS = Math.ceil(ALTO / LADO)
export const ANCHO_DE_MASCARA = COLUMNAS * LADO
export const ALTO_DE_MASCARA = FILAS * LADO

const DESENFOQUE = 2
const PASADAS = 3

/** Rectángulo de la máscara que crece para abarcar lo que se le suma. Incluye sus bordes. */
class Zona {
  x0 = Infinity
  y0 = Infinity
  x1 = -Infinity
  y1 = -Infinity

  get vacia() {
    return this.x0 > this.x1
  }

  sumar(x: number, y: number) {
    this.x0 = Math.min(this.x0, x)
    this.y0 = Math.min(this.y0, y)
    this.x1 = Math.max(this.x1, x)
    this.y1 = Math.max(this.y1, y)
  }

  /** Agrega el margen sin salirse de la máscara. */
  ensanchar(margenX: number, margenY: number) {
    this.x0 = Math.max(0, this.x0 - margenX)
    this.y0 = Math.max(0, this.y0 - margenY)
    this.x1 = Math.min(COLUMNAS - 1, this.x1 + margenX)
    this.y1 = Math.min(FILAS - 1, this.y1 + margenY)
  }
}

/** Una pasada del desenfoque. Conserva su resultado, para no rehacer lo que no cambió. */
interface Pasada {
  readonly origen: Float32Array
  readonly destino: Float32Array
  readonly horizontal: boolean
}

/**
 * Cuánto se ve en cada parte del mundo, de 0 (niebla cerrada) a 255 (despejado). Sale de las
 * celdas guardadas, pero está desenfocada para que la cuadrícula no se note, y cambia de a poco.
 * Al caminar se abre muchas veces por segundo, así que solo se recalcula la zona que cambia.
 */
export class Mascara {
  readonly valores = new Uint8Array(COLUMNAS * FILAS)
  /** Qué valores de la máscara caen en cada celda guardada. */
  private readonly indices = new Map<number, number[]>()
  private readonly despejadas = new Set<number>()
  /** Lo despejado antes de desenfocar: 255 o 0. */
  private readonly nitida = new Float32Array(COLUMNAS * FILAS)
  private readonly pasadas: readonly Pasada[]
  private readonly metas: Float32Array
  private readonly actuales = new Float32Array(COLUMNAS * FILAS)
  /** Abarca todo lo que todavía no llegó a su meta. */
  private pendiente = new Zona()

  constructor() {
    for (let i = 0; i < COLUMNAS * FILAS; i++) {
      const x = ((i % COLUMNAS) + 0.5) * LADO
      const y = (Math.floor(i / COLUMNAS) + 0.5) * LADO
      const celda = celdaDe(desproyectar({ x, y }))
      if (celda === null) continue
      const indices = this.indices.get(celda)
      if (indices) indices.push(i)
      else this.indices.set(celda, [i])
    }
    let origen = this.nitida
    this.pasadas = Array.from({ length: PASADAS * 2 }, (_, i) => {
      const pasada = { origen, destino: new Float32Array(origen.length), horizontal: i % 2 === 0 }
      origen = pasada.destino
      return pasada
    })
    this.metas = origen
  }

  /** Abre las celdas y devuelve las que todavía estaban cerradas. */
  abrir(celdas: readonly number[]): number[] {
    const nuevas = celdas.filter((celda) => !this.despejadas.has(celda))
    const zona = new Zona()
    for (const celda of nuevas) {
      this.despejadas.add(celda)
      for (const i of this.indices.get(celda) ?? []) {
        this.nitida[i] = 255
        zona.sumar(i % COLUMNAS, Math.floor(i / COLUMNAS))
      }
    }
    if (zona.vacia) return nuevas
    for (const pasada of this.pasadas) {
      zona.ensanchar(pasada.horizontal ? DESENFOQUE : 0, pasada.horizontal ? 0 : DESENFOQUE)
      desenfocar(pasada, zona)
    }
    this.pendiente.sumar(zona.x0, zona.y0)
    this.pendiente.sumar(zona.x1, zona.y1)
    return nuevas
  }

  /** Acerca lo que se ve a lo que está despejado. Devuelve si cambió algo. */
  mover(milisegundos: number, deUnaVez: boolean): boolean {
    const zona = this.pendiente
    if (zona.vacia) return false
    const parte = deUnaVez ? 1 : 1 - Math.exp(-milisegundos / 260)
    const falta = new Zona()
    for (let y = zona.y0; y <= zona.y1; y++) {
      for (let x = zona.x0; x <= zona.x1; x++) {
        const i = y * COLUMNAS + x
        const meta = this.metas[i] ?? 0
        const actual = this.actuales[i] ?? 0
        const diferencia = meta - actual
        const nuevo = Math.abs(diferencia) < 0.5 ? meta : actual + diferencia * parte
        this.actuales[i] = nuevo
        this.valores[i] = nuevo
        if (nuevo !== meta) falta.sumar(x, y)
      }
    }
    this.pendiente = falta
    return true
  }

  /** Cuánto se ve en un punto, de 0 a 1. */
  en({ x, y }: Punto): number {
    const columna = Math.max(0, Math.min(COLUMNAS - 1, Math.floor(x / LADO)))
    const fila = Math.max(0, Math.min(FILAS - 1, Math.floor(y / LADO)))
    return (this.valores[fila * COLUMNAS + columna] ?? 0) / 255
  }
}

/** Promedia cada valor de la zona con sus vecinos de la misma fila o columna. */
function desenfocar({ origen, destino, horizontal }: Pasada, { x0, y0, x1, y1 }: Zona) {
  const ultimo = (horizontal ? COLUMNAS : FILAS) - 1
  const salto = horizontal ? 1 : COLUMNAS
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = horizontal ? x : y
      const base = horizontal ? y * COLUMNAS : x
      let suma = 0
      for (let k = i - DESENFOQUE; k <= i + DESENFOQUE; k++) {
        suma += origen[base + Math.max(0, Math.min(ultimo, k)) * salto] ?? 0
      }
      destino[base + i * salto] = suma / (DESENFOQUE * 2 + 1)
    }
  }
}
