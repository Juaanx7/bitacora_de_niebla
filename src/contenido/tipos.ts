import type { Camino, Posicion } from '../reglas'

export const MOMENTOS = ['mañana', 'tarde', 'atardecer', 'noche'] as const
export type Momento = (typeof MOMENTOS)[number]

export interface Toma {
  readonly hora: string
  readonly lente: string
  readonly apertura: string
  readonly velocidad: string
  readonly iso: string
}

export interface Lugar {
  readonly id: string
  readonly orden: number
  readonly nombre: string
  readonly posicion: Posicion
  readonly llegada: Posicion
  readonly momento: Momento
  readonly pista: string
  readonly pieDeFoto: string
  readonly relato: string
  readonly toma: Toma
  readonly foto: string
  readonly fotoDanada: string
  readonly enlace: string
}

export interface Vecino {
  readonly id: string
  readonly nombre: string
  readonly posicion: Posicion
  readonly dialogo: readonly string[]
  /** Id del lugar → pista. */
  readonly pistas: Readonly<Record<string, string>>
}

export interface TextoCamino {
  readonly id: Camino
  readonly nombre: string
  readonly descripcion: string
  readonly ayuda: string
}

export interface Textos {
  readonly titulo: string
  readonly zona: string
  readonly intro: {
    readonly llegada: string
    readonly nota: readonly string[]
    readonly firma: string
  }
  readonly caminos: readonly TextoCamino[]
  readonly final: {
    readonly titulo: string
    readonly autor: string
    readonly bio: string
    readonly instagram: string
    readonly youtube: string
    readonly creditoMapa: string
  }
}

export interface Contenido {
  /** Ordenados por el campo `orden`. */
  readonly lugares: readonly Lugar[]
  readonly vecinos: readonly Vecino[]
  readonly textos: Textos
}
