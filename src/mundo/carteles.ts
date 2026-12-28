import type { FiguraDeLugar } from './figuras.ts'
import { ANCHO } from './proyeccion.ts'

/** Corrimientos que se prueban, en altos y medios anchos de cartel, cuando dos nombres se pisan. */
const OPCIONES = [
  [0, 0],
  [0, 1],
  [0, -1],
  [-1, 0],
  [1, 0],
  [0, 2],
  [0, -2],
  [-1, 1],
  [1, 1],
  [-1, -1],
  [1, -1],
  [0, 3],
  [0, -3],
] as const

/** Pone el nombre de cada lugar encontrado junto a su dibujo, sin que uno tape a otro ni se salga del mundo. */
export function ubicarCarteles(
  lugares: readonly FiguraDeLugar[],
  escala: number,
  tamanoDeLasFiguras: number,
) {
  // Alejado, el cartel deja de achicarse para que el nombre se siga leyendo.
  const tamano = Math.max(1, 0.68 / escala)
  const puestos: { x: number; y: number; medio: number; alto: number }[] = []
  for (const { cartel, encontrado, pie, altoDelCartel } of lugares) {
    if (!encontrado) continue
    cartel.scale.set(tamano)
    const medio = (cartel.texture.width / 2) * tamano
    const alto = cartel.texture.height * tamano
    const margen = medio + 6 / escala
    const alCostado = (x: number) => Math.max(margen, Math.min(ANCHO - margen, x))
    const base = { x: pie.x, y: pie.y + altoDelCartel * Math.max(tamanoDeLasFiguras, tamano * 0.6) }
    const lugar =
      OPCIONES.map(([dx, dy]) => ({ x: alCostado(base.x + dx * medio), y: base.y + dy * alto })).find(
        ({ x, y }) =>
          puestos.every((p) => Math.abs(p.x - x) >= p.medio + medio || Math.abs(p.y - y) >= alto),
      ) ?? base
    puestos.push({ ...lugar, medio, alto })
    cartel.position.set(lugar.x, lugar.y)
  }
}
