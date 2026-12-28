import { esCelda } from './niebla.ts'

export const ESTADOS = ['pendiente', 'encontrado', 'revelado'] as const
export type EstadoLugar = (typeof ESTADOS)[number]

export const APARIENCIAS = ['monte', 'rio', 'tierra'] as const
export type Apariencia = (typeof APARIENCIAS)[number]

export const CAMINOS = ['sociable', 'aventurero', 'observador'] as const
export type Camino = (typeof CAMINOS)[number]

export const LARGO_MAXIMO_NOMBRE = 20

export interface Personaje {
  readonly nombre: string
  readonly apariencia: Apariencia
  readonly camino: Camino
}

export interface Posicion {
  readonly lon: number
  readonly lat: number
}

export interface Partida {
  readonly introVista: boolean
  readonly personaje: Personaje | null
  /** Un estado por cada lugar del contenido, con el id como clave. */
  readonly lugares: Readonly<Record<string, EstadoLugar>>
  readonly vecinosHablados: readonly string[]
  /** `null` mientras el personaje no se haya movido. */
  readonly posicion: Posicion | null
  /** Celdas sin niebla de la cuadrícula de `niebla.ts`, sin repetir. */
  readonly despejado: readonly number[]
  readonly finalVisto: boolean
}

export type Accion =
  | { readonly tipo: 'terminarIntro' }
  | { readonly tipo: 'crearPersonaje'; readonly personaje: Personaje }
  | { readonly tipo: 'encontrarLugar'; readonly lugar: string }
  | { readonly tipo: 'revelarFoto'; readonly lugar: string }
  | { readonly tipo: 'hablarConVecino'; readonly vecino: string }
  | { readonly tipo: 'moverPersonaje'; readonly posicion: Posicion }
  | { readonly tipo: 'despejar'; readonly celdas: readonly number[] }
  | { readonly tipo: 'verFinal' }
  | { readonly tipo: 'comenzarDeNuevo' }

export function crearPartida(idsDeLugares: readonly string[]): Partida {
  return {
    introVista: false,
    personaje: null,
    lugares: Object.fromEntries(idsDeLugares.map((id) => [id, 'pendiente' as const])),
    vecinosHablados: [],
    posicion: null,
    despejado: [],
    finalVisto: false,
  }
}

/**
 * Pone la partida al día con el contenido actual: un lugar nuevo entra como
 * `pendiente` y uno que ya no existe se descarta.
 */
export function ajustarAlContenido(partida: Partida, idsDeLugares: readonly string[]): Partida {
  const lugares = Object.fromEntries(
    idsDeLugares.map((id) => [id, estadoDe(partida, id) ?? ('pendiente' as const)]),
  )
  return { ...partida, lugares }
}

export function estadoDe(partida: Partida, lugar: string): EstadoLugar | undefined {
  return Object.hasOwn(partida.lugares, lugar) ? partida.lugares[lugar] : undefined
}

export function contarRevelados(partida: Partida): number {
  return Object.values(partida.lugares).filter((estado) => estado === 'revelado').length
}

export function finalHabilitado(partida: Partida): boolean {
  const total = Object.keys(partida.lugares).length
  return partida.personaje !== null && total > 0 && contarRevelados(partida) === total
}

/** Una acción repetida, inválida o fuera de orden devuelve la misma partida, sin copiarla. */
export function aplicar(partida: Partida, accion: Accion): Partida {
  switch (accion.tipo) {
    case 'terminarIntro':
      return partida.introVista ? partida : { ...partida, introVista: true }

    case 'crearPersonaje': {
      const nombre = accion.personaje.nombre.trim()
      if (!partida.introVista || partida.personaje) return partida
      if (nombre === '' || nombre.length > LARGO_MAXIMO_NOMBRE) return partida
      return { ...partida, personaje: { ...accion.personaje, nombre } }
    }

    case 'encontrarLugar':
      return avanzarLugar(partida, accion.lugar, 'pendiente', 'encontrado')

    case 'revelarFoto':
      return avanzarLugar(partida, accion.lugar, 'encontrado', 'revelado')

    case 'hablarConVecino':
      if (!partida.personaje || partida.vecinosHablados.includes(accion.vecino)) return partida
      return { ...partida, vecinosHablados: [...partida.vecinosHablados, accion.vecino] }

    case 'moverPersonaje': {
      const { lon, lat } = accion.posicion
      if (!partida.personaje || !Number.isFinite(lon) || !Number.isFinite(lat)) return partida
      if (partida.posicion?.lon === lon && partida.posicion.lat === lat) return partida
      return { ...partida, posicion: { lon, lat } }
    }

    case 'despejar': {
      if (!partida.personaje) return partida
      const yaDespejado = new Set(partida.despejado)
      const nuevas = new Set(accion.celdas.filter((c) => esCelda(c) && !yaDespejado.has(c)))
      if (nuevas.size === 0) return partida
      return { ...partida, despejado: [...partida.despejado, ...nuevas] }
    }

    case 'verFinal':
      if (partida.finalVisto || !finalHabilitado(partida)) return partida
      return { ...partida, finalVisto: true }

    case 'comenzarDeNuevo':
      // Todo lo demás necesita haber visto la introducción, así que sin ella no hay nada que borrar.
      return partida.introVista ? crearPartida(Object.keys(partida.lugares)) : partida
  }
}

function avanzarLugar(
  partida: Partida,
  lugar: string,
  desde: EstadoLugar,
  hasta: EstadoLugar,
): Partida {
  if (!partida.personaje || estadoDe(partida, lugar) !== desde) return partida
  return { ...partida, lugares: { ...partida.lugares, [lugar]: hasta } }
}
