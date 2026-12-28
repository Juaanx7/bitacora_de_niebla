import { useMemo, useState } from 'react'
import type { Contenido } from '../contenido'
import type { Progreso } from '../progreso'
import { finalHabilitado } from '../reglas'
import { Final } from './Final'
import { Introduccion } from './Introduccion'
import { CrearPersonaje } from './CrearPersonaje'
import { Mapa } from './Mapa'
import { Rollo } from './Rollo'
import { usePartida, type Aviso } from './usePartida'

const AVISOS: Record<Aviso, string> = {
  sinAcceso:
    'Este dispositivo no nos deja guardar la partida. Podés jugar igual, pero si cerrás la página vas a empezar de nuevo.',
  versionNueva:
    'Tu partida se guardó con una versión más nueva del juego y no la vamos a tocar. Podés jugar igual, pero lo de ahora no se guarda.',
}

interface Props {
  contenido: Contenido
  progreso: Progreso
}

export function App({ contenido, progreso }: Props) {
  const ids = useMemo(() => contenido.lugares.map((lugar) => lugar.id), [contenido])
  const { partida, hacer, aviso, cerrarAviso } = usePartida(progreso, ids)
  const [pantalla, setPantalla] = useState<'mapa' | 'rollo' | 'final'>('mapa')

  if (!partida) return <p className="cargando">Abriendo la bitácora…</p>

  const verFinal = () => {
    hacer({ tipo: 'verFinal' })
    setPantalla('final')
  }

  const contenidoDePantalla = () => {
    if (!partida.introVista) {
      return (
        <Introduccion
          textos={contenido.textos}
          alTerminar={() => {
            hacer({ tipo: 'terminarIntro' })
          }}
        />
      )
    }
    const { personaje } = partida
    if (!personaje) {
      return (
        <CrearPersonaje
          caminos={contenido.textos.caminos}
          alCrear={(nuevo) => {
            hacer({ tipo: 'crearPersonaje', personaje: nuevo })
          }}
        />
      )
    }
    const actual = pantalla === 'final' && !finalHabilitado(partida) ? 'mapa' : pantalla
    return (
      <>
        {/* Sigue montado detrás de las otras pantallas, en pausa, para que volver sea inmediato. */}
        <Mapa
          contenido={contenido}
          partida={partida}
          visible={actual === 'mapa'}
          hacer={hacer}
          alVerRollo={() => {
            setPantalla('rollo')
          }}
          alVerFinal={verFinal}
        />
        {actual === 'rollo' && (
          <Rollo
            contenido={contenido}
            partida={partida}
            personaje={personaje}
            hacer={hacer}
            alVolver={() => {
              setPantalla('mapa')
            }}
            alVerFinal={verFinal}
          />
        )}
        {actual === 'final' && (
          <Final
            contenido={contenido}
            alVolver={() => {
              setPantalla('mapa')
            }}
            alComenzarDeNuevo={() => {
              setPantalla('mapa')
              hacer({ tipo: 'comenzarDeNuevo' })
            }}
          />
        )}
      </>
    )
  }

  return (
    <>
      {aviso && (
        <div className="aviso" role="alert">
          <p>{AVISOS[aviso]}</p>
          <button type="button" onClick={cerrarAviso}>
            Entendido
          </button>
        </div>
      )}
      {contenidoDePantalla()}
    </>
  )
}
