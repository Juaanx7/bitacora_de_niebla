import { useCallback, useEffect, useRef, useState } from 'react'
import type { Progreso, ResultadoDeEscritura } from '../progreso'
import { ajustarAlContenido, aplicar, crearPartida, type Accion, type Partida } from '../reglas'

export type Aviso = Exclude<ResultadoDeEscritura, 'hecho'>

/** Carga la partida, le aplica las acciones y guarda cada cambio. `partida` es `null` mientras carga. */
export function usePartida(progreso: Progreso, idsDeLugares: readonly string[]) {
  const [partida, setPartida] = useState<Partida | null>(null)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const actual = useRef<Partida | null>(null)
  const yaAviso = useRef(false)
  const escrituras = useRef<Promise<void>>(Promise.resolve())

  const avisar = useCallback((resultado: ResultadoDeEscritura) => {
    if (resultado === 'hecho' || yaAviso.current) return
    yaAviso.current = true
    setAviso(resultado)
  }, [])

  useEffect(() => {
    let vigente = true
    void progreso.cargar().then((carga) => {
      if (!vigente) return
      if (carga.tipo === 'sinAcceso' || carga.tipo === 'versionNueva') avisar(carga.tipo)
      actual.current =
        carga.tipo === 'recuperada'
          ? ajustarAlContenido(carga.partida, idsDeLugares)
          : crearPartida(idsDeLugares)
      setPartida(actual.current)
    })
    return () => {
      vigente = false
    }
  }, [progreso, idsDeLugares, avisar])

  const hacer = useCallback(
    (accion: Accion) => {
      if (!actual.current) return
      const nueva = aplicar(actual.current, accion)
      if (nueva === actual.current) return
      actual.current = nueva
      setPartida(nueva)
      // De a una y en orden, para que una escritura lenta no pise a otra posterior.
      escrituras.current = escrituras.current
        .then(() =>
          accion.tipo === 'comenzarDeNuevo' ? progreso.borrar() : progreso.guardar(nueva),
        )
        .then(avisar)
    },
    [progreso, avisar],
  )

  const cerrarAviso = useCallback(() => {
    setAviso(null)
  }, [])

  return { partida, hacer, aviso, cerrarAviso }
}
