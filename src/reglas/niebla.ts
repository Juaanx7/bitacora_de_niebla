import type { Posicion } from './partida.ts'

/**
 * Cuadrícula geográfica fija de la niebla. Las partidas guardadas usan estos números:
 * si cambian, hace falta una versión nueva del formato y su conversión.
 */
const OESTE = -64.7
const SUR = -30.82
const LADO = 0.0002
const COLUMNAS = 1000
const FILAS = 500

/** Número de la celda que contiene una posición, o `null` si queda fuera de la cuadrícula. */
export function celdaDe({ lon, lat }: Posicion): number | null {
  const columna = Math.floor((lon - OESTE) / LADO)
  const fila = Math.floor((lat - SUR) / LADO)
  const adentro = columna >= 0 && columna < COLUMNAS && fila >= 0 && fila < FILAS
  return adentro ? fila * COLUMNAS + columna : null
}

export function centroDeCelda(celda: number): Posicion {
  return {
    lon: OESTE + ((celda % COLUMNAS) + 0.5) * LADO,
    lat: SUR + (Math.floor(celda / COLUMNAS) + 0.5) * LADO,
  }
}

/** Todas las celdas del rectángulo que va de una esquina a la otra. */
export function celdasEntre(a: Posicion, b: Posicion): number[] {
  const celdas: number[] = []
  const desde = celdaDe({ lon: Math.min(a.lon, b.lon), lat: Math.min(a.lat, b.lat) })
  const hasta = celdaDe({ lon: Math.max(a.lon, b.lon), lat: Math.max(a.lat, b.lat) })
  if (desde === null || hasta === null) return celdas
  for (let base = desde - (desde % COLUMNAS); base <= hasta; base += COLUMNAS) {
    for (let c = desde % COLUMNAS; c <= hasta % COLUMNAS; c++) celdas.push(base + c)
  }
  return celdas
}

export const esCelda = (valor: unknown): valor is number =>
  Number.isInteger(valor) && (valor as number) >= 0 && (valor as number) < COLUMNAS * FILAS
