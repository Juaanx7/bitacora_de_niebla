import { APARIENCIAS, CAMINOS, ESTADOS, type Partida } from '../reglas'

export const VERSION_ACTUAL = 1

/**
 * Conversiones de versiones viejas. La clave es la versión de origen y la función
 * devuelve la partida con la forma de la versión siguiente. Al subir VERSION_ACTUAL
 * a 2 se agrega acá `1: (partida) => ...`.
 */
export type Conversiones = Readonly<Record<number, (partida: unknown) => unknown>>
const CONVERSIONES: Conversiones = {}

export type Lectura =
  | { readonly tipo: 'partida'; readonly partida: Partida }
  | { readonly tipo: 'danada' }
  | { readonly tipo: 'versionNueva' }

export function escribirPartida(partida: Partida): string {
  return JSON.stringify({ version: VERSION_ACTUAL, partida })
}

export function leerPartida(
  texto: string,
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
      partida = convertir(partida)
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

function esPartida(valor: unknown): valor is Partida {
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
