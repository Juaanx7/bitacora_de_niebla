import { useMemo, useState } from 'react'
import type { Contenido } from '../contenido'
import type { Progreso } from '../progreso'
import { estadoDe, finalHabilitado } from '../reglas'
import { Final } from './Final'
import { Introduccion } from './Introduccion'
import { CrearPersonaje } from './CrearPersonaje'
import { Camara } from './Camara'
import { Diario, paginaDe } from './Diario'
import { Mapa } from './Mapa'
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
  const [pantalla, setPantalla] = useState<'mapa' | 'camara' | 'diario' | 'final'>('mapa')
  /** La última página del diario que se vio. */
  const [pagina, setPagina] = useState(0)
  const [revelando, setRevelando] = useState(false)
  const [idCamara, setIdCamara] = useState<string | null>(null)

  if (!partida) return <p className="cargando">Abriendo la bitácora…</p>

  const verFinal = () => {
    hacer({ tipo: 'verFinal' })
    setRevelando(false)
    setPantalla('final')
  }
  const volverAlMapa = () => {
    setRevelando(false)
    setPantalla('mapa')
  }
  const verDiario = (lugar?: string) => {
    if (lugar !== undefined) setPagina(paginaDe(ids.indexOf(lugar)))
    setPantalla('diario')
  }
  const enfocado = contenido.lugares.find(({ id }) => id === idCamara)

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
    const vale =
      (pantalla !== 'final' || finalHabilitado(partida)) &&
      (pantalla !== 'camara' || (idCamara !== null && estadoDe(partida, idCamara) === 'encontrado'))
    const actual = vale ? pantalla : 'mapa'
    return (
      <>
        {/* Sigue montado detrás de las otras pantallas, en pausa, para que volver sea inmediato. */}
        <Mapa
          contenido={contenido}
          partida={partida}
          visible={actual === 'mapa'}
          hacer={hacer}
          alVerDiario={verDiario}
          alAbrirCamara={(lugar) => {
            setIdCamara(lugar)
            setPantalla('camara')
          }}
          alVerFinal={verFinal}
        />
        {actual === 'camara' && enfocado && (
          <Camara
            lugar={enfocado}
            alSacar={() => {
              // Se guarda en este instante: lo que sigue es solo mirarla aparecer.
              hacer({ tipo: 'revelarFoto', lugar: enfocado.id })
              setRevelando(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
              verDiario(enfocado.id)
            }}
            alVolver={volverAlMapa}
          />
        )}
        {actual === 'diario' && (
          <Diario
            contenido={contenido}
            partida={partida}
            personaje={personaje}
            pagina={pagina}
            revelando={revelando}
            hacer={hacer}
            alPasar={(otra) => {
              setRevelando(false)
              setPagina(otra)
            }}
            alTerminarDeRevelar={() => {
              setRevelando(false)
            }}
            alVolver={volverAlMapa}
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
              setPagina(0)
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
