import { APARIENCIAS, CAMINOS, ESTADOS, esCelda, type Partida, type Posicion } from '../reglas'

export const VERSION_ACTUAL = 2

/** Lo que una conversión necesita saber del mapa. Lo da quien crea el progreso. */
export interface Entorno {
  /** Celdas sin niebla que corresponden a una partida que todavía no las guardaba. */
  despejadoInicial(posicion: Posicion | null, lugaresEncontrados: readonly string[]): readonly number[]
}

/**
 * Conversiones de versiones viejas. La clave es la versión de origen y la función
 * devuelve la partida con la forma de la versión siguiente. Al subir VERSION_ACTUAL
 * a 3 se agrega acá `2: (partida) => ...`.
 */
export type Conversiones = Readonly<
  Record<number, (partida: unknown, entorno: Entorno) => unknown>
>
const CONVERSIONES: Conversiones = {
  1: (partida, entorno) => {
    if (!esPartidaSinNiebla(partida)) return null
    const encontrados = Object.keys(partida.lugares).filter((id) => partida.lugares[id] !== 'pendiente')
    return { ...partida, despejado: [...new Set(entorno.despejadoInicial(partida.posicion, encontrados))] }
  },
}

export type Lectura =
  | { readonly tipo: 'partida'; readonly partida: Partida }
  | { readonly tipo: 'danada' }
  | { readonly tipo: 'versionNueva' }

export function escribirPartida(partida: Partida): string {
  return JSON.stringify({ version: VERSION_ACTUAL, partida })
}

export function leerPartida(
  texto: string,
  entorno: Entorno,
  versionActual = VERSION_ACTUAL,
  conversiones = CONVERSIONES,
): Lectura {
  try {
    const sobre: unknown = JSON.parse(texto)
    if (!esObjeto(sobre) || !Number.isInteger(sobre.version)) return { tipo: 'danada' }
    let version = sobre.version as number
    if (version > versionActual) return { tipo: 'versionNueva' }

    let partida = sobre.partida
    for (; version < versionActual; version++) {
      const convertir = conversiones[version]
      if (!convertir) return { tipo: 'danada' }
      partida = convertir(partida, entorno)
    }
    return esPartida(partida) ? { tipo: 'partida', partida } : { tipo: 'danada' }
  } catch {
    return { tipo: 'danada' }
  }
}

const esObjeto = (valor: unknown): valor is Record<string, unknown> =>
  typeof valor === 'object' && valor !== null && !Array.isArray(valor)

const esUnoDe = (opciones: readonly string[], valor: unknown) =>
  typeof valor === 'string' && opciones.includes(valor)

const esPartida = (valor: unknown): valor is Partida =>
  esPartidaSinNiebla(valor) &&
  'despejado' in valor &&
  Array.isArray(valor.despejado) &&
  valor.despejado.every(esCelda)

function esPartidaSinNiebla(valor: unknown): valor is Omit<Partida, 'despejado'> {
  if (!esObjeto(valor)) return false
  const { introVista, personaje, lugares, vecinosHablados, posicion, finalVisto } = valor
  return (
    typeof introVista === 'boolean' &&
    typeof finalVisto === 'boolean' &&
    (personaje === null ||
      (esObjeto(personaje) &&
        typeof personaje.nombre === 'string' &&
        esUnoDe(APARIENCIAS, personaje.apariencia) &&
        esUnoDe(CAMINOS, personaje.camino))) &&
    esObjeto(lugares) &&
    Object.values(lugares).every((estado) => esUnoDe(ESTADOS, estado)) &&
    Array.isArray(vecinosHablados) &&
    vecinosHablados.every((id) => typeof id === 'string') &&
    (posicion === null ||
      (esObjeto(posicion) && Number.isFinite(posicion.lon) && Number.isFinite(posicion.lat)))
  )
}
