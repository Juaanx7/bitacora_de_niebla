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

/**
 * Cuánto se ve en cada parte del mundo, de 0 (niebla cerrada) a 255 (despejado). Sale de las
 * celdas guardadas, pero está desenfocada para que la cuadrícula no se note, y cambia de a poco.
 */
export class Mascara {
  readonly valores = new Uint8Array(COLUMNAS * FILAS)
  private readonly celdas: readonly (number | null)[]
  private readonly despejadas = new Set<number>()
  private metas = new Float32Array(COLUMNAS * FILAS)
  private readonly actuales = new Float32Array(COLUMNAS * FILAS)
  private quieta = true

  constructor() {
    this.celdas = Array.from({ length: COLUMNAS * FILAS }, (_, i) =>
      celdaDe(
        desproyectar({
          x: ((i % COLUMNAS) + 0.5) * LADO,
          y: (Math.floor(i / COLUMNAS) + 0.5) * LADO,
        }),
      ),
    )
  }

  /** Abre las celdas y devuelve las que todavía estaban cerradas. */
  abrir(celdas: readonly number[]): number[] {
    const nuevas = celdas.filter((celda) => !this.despejadas.has(celda))
    if (nuevas.length === 0) return nuevas
    for (const celda of nuevas) this.despejadas.add(celda)
    let metas = Float32Array.from(this.celdas, (celda) =>
      celda !== null && this.despejadas.has(celda) ? 255 : 0,
    )
    for (let i = 0; i < PASADAS; i++) {
      metas = desenfocar(metas, COLUMNAS, FILAS, 1, COLUMNAS)
      metas = desenfocar(metas, FILAS, COLUMNAS, COLUMNAS, 1)
    }
    this.metas = metas
    this.quieta = false
    return nuevas
  }

  /** Acerca lo que se ve a lo que está despejado. Devuelve si cambió algo. */
  mover(milisegundos: number, deUnaVez: boolean): boolean {
    if (this.quieta) return false
    const parte = deUnaVez ? 1 : 1 - Math.exp(-milisegundos / 260)
    let falta = 0
    this.metas.forEach((meta, i) => {
      const actual = this.actuales[i] ?? 0
      const diferencia = meta - actual
      const nuevo = Math.abs(diferencia) < 0.5 ? meta : actual + diferencia * parte
      this.actuales[i] = nuevo
      this.valores[i] = nuevo
      falta = Math.max(falta, Math.abs(meta - nuevo))
    })
    this.quieta = falta === 0
    return true
  }

  /** Cuánto se ve en un punto, de 0 a 1. */
  en({ x, y }: Punto): number {
    const columna = Math.max(0, Math.min(COLUMNAS - 1, Math.floor(x / LADO)))
    const fila = Math.max(0, Math.min(FILAS - 1, Math.floor(y / LADO)))
    return (this.valores[fila * COLUMNAS + columna] ?? 0) / 255
  }
}

/** Promedia cada valor con sus vecinos de la misma línea. */
function desenfocar(
  origen: Float32Array,
  largo: number,
  lineas: number,
  salto: number,
  saltoDeLinea: number,
): Float32Array<ArrayBuffer> {
  const destino = new Float32Array(origen.length)
  for (let linea = 0; linea < lineas; linea++) {
    const base = linea * saltoDeLinea
    for (let i = 0; i < largo; i++) {
      let suma = 0
      for (let k = i - DESENFOQUE; k <= i + DESENFOQUE; k++) {
        suma += origen[base + Math.max(0, Math.min(largo - 1, k)) * salto] ?? 0
      }
      destino[base + i * salto] = suma / (DESENFOQUE * 2 + 1)
    }
  }
  return destino
}
