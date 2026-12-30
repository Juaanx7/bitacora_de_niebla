import type { Calle } from '../contenido/tipos.ts'
import { ALTO, ANCHO, distancia, entrePuntos, parteMasCercana, proyectar, type Punto } from './proyeccion.ts'

export interface Nodo extends Punto {
  readonly tramos: Tramo[]
}

/** Pedazo recto de calle entre dos vértices. */
export interface Tramo {
  readonly a: Nodo
  readonly b: Nodo
  readonly largo: number
}

export interface Red {
  readonly nodos: readonly Nodo[]
  readonly tramos: readonly Tramo[]
}

/** Un punto apoyado en la red. `parte` va de 0, en `tramo.a`, a 1, en `tramo.b`. */
export interface PuntoEnRed extends Punto {
  readonly tramo: Tramo
  readonly parte: number
}

/** Puntos por los que se pasa, sin contar el de salida. Cada uno dice por qué tramo se llega. */
export type Ruta = readonly PuntoEnRed[]

export const enTramo = (tramo: Tramo, parte: number): PuntoEnRed => ({
  ...entrePuntos(tramo.a, tramo.b, parte),
  tramo,
  parte,
})

const enNodo = (tramo: Tramo, nodo: Nodo) => enTramo(tramo, nodo === tramo.a ? 0 : 1)
const otroExtremo = (tramo: Tramo, nodo: Nodo) => (nodo === tramo.a ? tramo.b : tramo.a)

/** Las calles se unen donde comparten un vértice exacto. */
export function crearRed(calles: readonly Pick<Calle, 'puntos'>[]): Red {
  const nodos = new Map<string, Nodo>()
  const tramos: Tramo[] = []
  for (const { puntos } of calles) {
    let anterior: Nodo | null = null
    for (const [lon, lat] of puntos) {
      const clave = `${lon},${lat}`
      let nodo = nodos.get(clave)
      if (!nodo) {
        nodo = { ...proyectar({ lon, lat }), tramos: [] }
        nodos.set(clave, nodo)
      }
      if (anterior && anterior !== nodo) unir(tramos, anterior, nodo)
      anterior = nodo
    }
  }
  return { nodos: [...nodos.values()], tramos }
}

function unir(tramos: Tramo[], a: Nodo, b: Nodo) {
  const tramo = { a, b, largo: distancia(a, b) }
  tramos.push(tramo)
  a.tramos.push(tramo)
  b.tramos.push(tramo)
}

/** Los pedazos de la red que no se tocan entre sí, del más grande al más chico. */
export function partesSueltas(red: Red): Set<Nodo>[] {
  const partes: Set<Nodo>[] = []
  const vistos = new Set<Nodo>()
  for (const nodo of red.nodos) {
    if (vistos.has(nodo)) continue
    const parte = new Set([nodo])
    // Un Set se puede recorrer mientras crece: eso alcanza para visitar todos los vecinos.
    for (const actual of parte) {
      for (const tramo of actual.tramos) parte.add(otroExtremo(tramo, actual))
    }
    for (const visto of parte) vistos.add(visto)
    partes.push(parte)
  }
  return partes.sort((a, b) => b.size - a.size)
}

/** Espacio hasta el borde del mundo, para que el personaje se vea entero. */
const BORDE = { lados: 24, arriba: 76, abajo: 12 }

/**
 * La parte de la red por la que se camina. Algunas calles reales siguen más allá del
 * mundo dibujado: se cortan en el borde y se descarta lo que ahí queda aislado.
 */
export function redCaminable(red: Red): Red {
  const adentro = ({ x, y }: Punto) =>
    x >= BORDE.lados && x <= ANCHO - BORDE.lados && y >= BORDE.arriba && y <= ALTO - BORDE.abajo
  const copias = new Map<Nodo, Nodo>()
  const copiar = (nodo: Nodo) => {
    const copia = copias.get(nodo) ?? { x: nodo.x, y: nodo.y, tramos: [] }
    copias.set(nodo, copia)
    return copia
  }
  const nodos = new Set<Nodo>()
  const tramos: Tramo[] = []
  for (const { a, b } of red.tramos) {
    const [dentroA, dentroB] = [adentro(a), adentro(b)]
    if (!dentroA && !dentroB) continue
    let [desde, hasta] = [copiar(a), copiar(b)]
    if (!dentroA) desde = { ...cortar(b, a, adentro), tramos: [] }
    if (!dentroB) hasta = { ...cortar(a, b, adentro), tramos: [] }
    unir(tramos, desde, hasta)
    nodos.add(desde).add(hasta)
  }
  const principal = partesSueltas({ nodos: [...nodos], tramos })[0] ?? new Set<Nodo>()
  return { nodos: [...principal], tramos: tramos.filter(({ a }) => principal.has(a)) }
}

/** El último punto que sigue adentro al ir de `dentro` hacia `fuera`. */
function cortar(dentro: Punto, fuera: Punto, adentro: (p: Punto) => boolean): Punto {
  let minimo = 0
  let maximo = 1
  for (let i = 0; i < 30; i++) {
    const medio = (minimo + maximo) / 2
    if (adentro(entrePuntos(dentro, fuera, medio))) minimo = medio
    else maximo = medio
  }
  return entrePuntos(dentro, fuera, minimo)
}

/** El punto de la red más cercano a `p`, que puede caer en cualquier parte de un tramo. */
export function puntoMasCercano(red: Red, p: Punto): PuntoEnRed {
  let mejor: PuntoEnRed | null = null
  let menor = Infinity
  for (const tramo of red.tramos) {
    const candidato = enTramo(tramo, parteMasCercana(p, tramo.a, tramo.b))
    const d = distancia(p, candidato)
    if (d < menor) {
      menor = d
      mejor = candidato
    }
  }
  if (!mejor) throw new Error('La red de calles está vacía')
  return mejor
}

/** Cómo se llega a un nodo por el camino más corto. */
interface Llegada {
  readonly costo: number
  readonly tramo: Tramo
  readonly previo: Nodo | null
}

/** Visita los nodos del más cercano al más lejano, hasta el final o hasta que `seguir` diga que no. */
function recorrer(desde: PuntoEnRed, seguir: (nodo: Nodo, costo: number) => boolean): Map<Nodo, Llegada> {
  const llegadas = new Map<Nodo, Llegada>()
  const abiertos = new Set<Nodo>()
  const cerrados = new Set<Nodo>()
  const probar = (nodo: Nodo, costo: number, tramo: Tramo, previo: Nodo | null) => {
    if (cerrados.has(nodo) || costo >= (llegadas.get(nodo)?.costo ?? Infinity)) return
    llegadas.set(nodo, { costo, tramo, previo })
    abiertos.add(nodo)
  }
  probar(desde.tramo.a, desde.parte * desde.tramo.largo, desde.tramo, null)
  probar(desde.tramo.b, (1 - desde.parte) * desde.tramo.largo, desde.tramo, null)

  while (abiertos.size > 0) {
    let actual: Nodo | null = null
    let costo = Infinity
    for (const nodo of abiertos) {
      const c = llegadas.get(nodo)?.costo ?? Infinity
      if (c < costo) [actual, costo] = [nodo, c]
    }
    if (!actual || !seguir(actual, costo)) break
    abiertos.delete(actual)
    cerrados.add(actual)
    for (const tramo of actual.tramos) {
      probar(otroExtremo(tramo, actual), costo + tramo.largo, tramo, actual)
    }
  }
  return llegadas
}

/** El camino más corto en unidades de mapa, o `null` si no hay ninguno. */
export function buscarCamino(desde: PuntoEnRed, hasta: PuntoEnRed): Ruta | null {
  if (desde.tramo === hasta.tramo) return [hasta]

  let mejorCosto = Infinity
  let ultimo = null as Nodo | null
  const llegadas = recorrer(desde, (nodo, costo) => {
    if (costo >= mejorCosto) return false
    if (nodo === hasta.tramo.a || nodo === hasta.tramo.b) {
      const total = costo + distancia(nodo, hasta)
      if (total < mejorCosto) [mejorCosto, ultimo] = [total, nodo]
    }
    return true
  })
  if (!ultimo) return null

  const ruta: PuntoEnRed[] = [hasta]
  for (let nodo: Nodo | null = ultimo; nodo; ) {
    const llegada = llegadas.get(nodo)
    if (!llegada) break
    ruta.unshift(enNodo(llegada.tramo, nodo))
    nodo = llegada.previo
  }
  return ruta
}

/**
 * Prepara las distancias por las calles desde un punto a toda la red. Es la parte costosa y se hace
 * una vez: la función que devuelve solo mira los dos extremos del tramo.
 */
export function medirDesde(origen: PuntoEnRed): (punto: PuntoEnRed) => number {
  const llegadas = recorrer(origen, () => true)
  const hasta = (nodo: Nodo) => llegadas.get(nodo)?.costo ?? Infinity
  return (punto) => {
    const { a, b, largo } = punto.tramo
    if (punto.tramo === origen.tramo) return distancia(punto, origen)
    return Math.min(hasta(a) + punto.parte * largo, hasta(b) + (1 - punto.parte) * largo)
  }
}

/** Lo que mide el recorrido que sale de un punto y pasa por los demás. */
export function largoDeRuta(desde: Punto, ruta: readonly Punto[]): number {
  let largo = 0
  let anterior = desde
  for (const punto of ruta) {
    largo += distancia(anterior, punto)
    anterior = punto
  }
  return largo
}

/** Hasta dónde se mira una calle para saber hacia dónde va. */
const VISTA = 45
/** Los cruces más cercanos que esto se toman como uno solo. */
const CRUCE_PEGADO = 26
/** Coseno de 60°: más desviada que eso, una calle no sigue la dirección pedida. */
const DESVIO_MAXIMO = 0.5

/** Lo que tiene que ganar en dirección una calle que sale del cruce de al lado. */
const PREFERIR_ESTE_CRUCE = 0.1

/** La ruta hasta el próximo cruce por la calle que mejor sigue la dirección, o `null` si no hay. */
export function rutaHaciaElCruce(desde: PuntoEnRed, direccion: Punto): Ruta | null {
  let mejor: Ruta | null = null
  let mejorParecido = DESVIO_MAXIMO
  const probar = (cruce: PuntoEnRed, previo: Ruta) => {
    for (const cuadra of cuadrasDesde(cruce, previo.at(-1)?.tramo)) {
      const ruta = [...previo, ...cuadra]
      const fin = cuadra.at(-1)
      if (fin && largoDeRuta(desde, ruta) < CRUCE_PEGADO) {
        // Al lado hay otro cruce: también sirven las calles que salen de ahí. Un resto de
        // sendero que termina enseguida no lleva a ningún lado, y así queda descartado.
        probar(fin, ruta)
        continue
      }
      const parecido =
        parecidoCon(direccion, cruce, mirar(cruce, cuadra, VISTA)) -
        (previo.length > 0 ? PREFERIR_ESTE_CRUCE : 0)
      if (parecido > mejorParecido) [mejor, mejorParecido] = [ruta, parecido]
    }
  }
  probar(desde, [])
  return mejor
}

/** El coseno del ángulo entre la dirección y lo que va de un punto al otro. */
function parecidoCon(direccion: Punto, desde: Punto, hasta: Punto): number {
  const [x, y] = [hasta.x - desde.x, hasta.y - desde.y]
  return (x * direccion.x + y * direccion.y) / (Math.hypot(x, y) * Math.hypot(direccion.x, direccion.y))
}

/** Las calles que salen de un punto, cada una hasta su próximo cruce. */
function cuadrasDesde(desde: PuntoEnRed, yaRecorrido?: Tramo): Ruta[] {
  const { a, b } = desde.tramo
  const nodo = [a, b].find((extremo) => distancia(extremo, desde) < 0.01)
  if (!nodo) return [a, b].map((hacia) => seguirHastaElCruce(desde.tramo, hacia))
  return nodo.tramos
    .filter((tramo) => tramo !== yaRecorrido)
    .map((tramo) => seguirHastaElCruce(tramo, otroExtremo(tramo, nodo)))
}

function seguirHastaElCruce(tramo: Tramo, hacia: Nodo): Ruta {
  const ruta = [enNodo(tramo, hacia)]
  const vistos = new Set([tramo])
  let nodo = hacia
  while (nodo.tramos.length === 2) {
    const siguiente = nodo.tramos.find((t) => !vistos.has(t))
    if (!siguiente) break
    vistos.add(siguiente)
    nodo = otroExtremo(siguiente, nodo)
    ruta.push(enNodo(siguiente, nodo))
  }
  return ruta
}

/** El punto al que se llega después de recorrer `largo` por la ruta. */
function mirar(desde: Punto, ruta: Ruta, largo: number): Punto {
  let anterior = desde
  let resta = largo
  for (const punto of ruta) {
    const d = distancia(anterior, punto)
    if (d >= resta) return entrePuntos(anterior, punto, resta / d)
    resta -= d
    anterior = punto
  }
  return anterior
}
