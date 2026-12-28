import type { Partida } from '../reglas'
import { escribirPartida, leerPartida, type Entorno } from './formato'
import type { Progreso, ResultadoDeEscritura } from './tipos'

export const CLAVE = 'bitacora-de-niebla:partida'
export const CLAVE_DANADA = `${CLAVE}:danada`

type Almacen = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/**
 * Guarda la partida en el dispositivo. El almacén se pide en cada uso porque algunos
 * navegadores lanzan un error con solo nombrarlo.
 */
export function crearProgresoLocal(
  entorno: Entorno,
  abrir: () => Almacen = () => localStorage,
): Progreso {
  /** Escribe solo si lo que hay no es de una versión más nueva, y aparta antes lo que esté dañado. */
  function escribir(cambio: (almacen: Almacen) => void): Promise<ResultadoDeEscritura> {
    try {
      const almacen = abrir()
      const anterior = almacen.getItem(CLAVE)
      if (anterior !== null) {
        const { tipo } = leerPartida(anterior, entorno)
        if (tipo === 'versionNueva') return Promise.resolve('versionNueva')
        if (tipo === 'danada') almacen.setItem(CLAVE_DANADA, anterior)
      }
      cambio(almacen)
      return Promise.resolve('hecho')
    } catch {
      return Promise.resolve('sinAcceso')
    }
  }

  return {
    cargar() {
      try {
        const almacen = abrir()
        const texto = almacen.getItem(CLAVE)
        if (texto === null) return Promise.resolve({ tipo: 'vacia' })
        const lectura = leerPartida(texto, entorno)
        if (lectura.tipo === 'partida') {
          return Promise.resolve({ tipo: 'recuperada', partida: lectura.partida })
        }
        if (lectura.tipo === 'danada') almacen.setItem(CLAVE_DANADA, texto)
        return Promise.resolve({ tipo: lectura.tipo })
      } catch {
        return Promise.resolve({ tipo: 'sinAcceso' })
      }
    },
    guardar: (partida: Partida) =>
      escribir((almacen) => {
        almacen.setItem(CLAVE, escribirPartida(partida))
      }),
    borrar: () =>
      escribir((almacen) => {
        almacen.removeItem(CLAVE)
      }),
  }
}
