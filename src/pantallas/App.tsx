import { useMemo, useState } from 'react'
import type { Contenido } from '../contenido'
import type { Progreso } from '../progreso'
import { finalHabilitado } from '../reglas'
import { Final } from './Final'
import { Introduccion } from './Introduccion'
import { CrearPersonaje } from './CrearPersonaje'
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
  const [enFinal, setEnFinal] = useState(false)

  if (!partida) return <p className="cargando">Abriendo la bitácora…</p>

  const pantalla = () => {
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
    if (!partida.personaje) {
      return (
        <CrearPersonaje
          caminos={contenido.textos.caminos}
          alCrear={(personaje) => {
            hacer({ tipo: 'crearPersonaje', personaje })
          }}
        />
      )
    }
    if (enFinal && finalHabilitado(partida)) {
      return (
        <Final
          contenido={contenido}
          alVolver={() => {
            setEnFinal(false)
          }}
          alComenzarDeNuevo={() => {
            setEnFinal(false)
            hacer({ tipo: 'comenzarDeNuevo' })
          }}
        />
      )
    }
    return (
      <Rollo
        contenido={contenido}
        partida={partida}
        personaje={partida.personaje}
        hacer={hacer}
        alVerFinal={() => {
          hacer({ tipo: 'verFinal' })
          setEnFinal(true)
        }}
      />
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
      {pantalla()}
    </>
  )
}
