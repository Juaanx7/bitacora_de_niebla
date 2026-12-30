import type { Apariencia, Camino, Posicion } from '../reglas'

export const MOMENTOS = ['mañana', 'tarde', 'atardecer', 'noche'] as const
export type Momento = (typeof MOMENTOS)[number]

export const archivoDelPersonaje = (apariencia: Apariencia) => `personaje-${apariencia}.png`

export interface Toma {
  readonly hora: string
  readonly lente: string
  readonly apertura: string
  readonly velocidad: string
  readonly iso: string
}

export interface Medida {
  readonly x: number
  readonly y: number
}

export interface Dibujo {
  /** Nombre del archivo en public/dibujos, a 2 píxeles por unidad de mapa. */
  readonly archivo: string
  /** Píxel del dibujo que se apoya en el suelo. */
  readonly ancla: Medida
  /** Corrimiento respecto de `posicion`, en unidades de mapa. */
  readonly desplazamiento: Medida
}

export interface DibujoDeLugar extends Dibujo {
  /** Altura del cartel con el nombre, medida desde el ancla. */
  readonly rotuloY: number
}

export interface Tamano {
  readonly ancho: number
  readonly alto: number
}

export interface Rectangulo extends Medida, Tamano {}

/** Lo que se ve al abrir la cámara. Todo se mide en píxeles de la imagen. */
export interface Paisaje {
  /** Nombre del archivo en public/paisajes. */
  readonly archivo: string
  /** El rectángulo exacto de la foto real. */
  readonly encuadre: Rectangulo
  /** Cuánto está corrido el centro del visor respecto del centro del encuadre al empezar. */
  readonly inicio: Medida
  /** Qué buscar, en palabras. Sigue a «Pista:», así que va en minúscula y sin punto final. */
  readonly ayuda: string
}

/** Dibujos del diario que no pertenecen a ningún lugar: acompañan a las fotos sin encontrar. */
export const ADORNOS_GENERALES = ['camara.svg', 'pino.svg', 'pajaros.svg', 'sierra.svg'] as const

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
  readonly dibujo: DibujoDeLugar
  readonly paisaje: Paisaje
  /** Nombres de archivos en public/adornos. */
  readonly adornos: readonly string[]
}

export interface Vecino {
  readonly id: string
  readonly nombre: string
  readonly posicion: Posicion
  readonly dialogo: readonly string[]
  /** Id del lugar → pista. */
  readonly pistas: Readonly<Record<string, string>>
  readonly dibujo: Dibujo
}

export const CLASES_DE_CALLE = ['sendero', 'calle', 'avenida'] as const
export type ClaseDeCalle = (typeof CLASES_DE_CALLE)[number]

export const TIPOS_DE_ROTULO = ['calle', 'rio', 'salida'] as const
export type TipoDeRotulo = (typeof TIPOS_DE_ROTULO)[number]

/** Longitud y latitud, en ese orden. */
export type Coordenada = readonly [lon: number, lat: number]

export interface Calle {
  readonly clase: ClaseDeCalle
  readonly puntos: readonly Coordenada[]
}

export interface Rotulo {
  readonly texto: string
  readonly tipo: TipoDeRotulo
  readonly posicion: Posicion
  /** En radianes. */
  readonly giro: number
}

export interface Mapa {
  readonly creditos: string
  readonly inicio: Posicion
  readonly plaza: { readonly nombre: string; readonly esquinas: readonly Coordenada[] }
  readonly calles: readonly Calle[]
  readonly rio: readonly (readonly Coordenada[])[]
  readonly casas: readonly Coordenada[]
  readonly rotulos: readonly Rotulo[]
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
