import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { direccionDeFoto, type Contenido, type Lugar } from '../contenido'
import { estadoDe, type Accion, type Partida } from '../reglas'
import { Dialogo } from './Dialogo'
import { Dichos, quienesHablaronDe } from './Dichos'
import { LoRevelado } from './LoRevelado'

export const textoDeFoto = (lugar: Lugar, numero: number, revelada: boolean) =>
  revelada
    ? `Fotografía real: ${lugar.nombre}, ${lugar.pieDeFoto}`
    : `Foto ${numero} del rollo, dañada por la humedad: no se distingue el lugar`

interface Props {
  contenido: Contenido
  partida: Partida
  /** Id del lugar de la foto con la que se abre. */
  inicial: string
  /** Ids de los lugares en los que está el personaje, donde se puede sacar la foto. */
  aca: readonly string[]
  hacer: (accion: Accion) => void
  alCerrar: () => void
  alAbrirCamara: (lugar: string) => void
  /** Cierra y lleva al personaje caminando. No está si no hay un mapa por donde caminar. */
  alIrAlLugar: ((lugar: string) => void) | null
  alVerEnElDiario: (lugar: string) => void
}

/** Una foto del rollo con su pista. Se puede pasar a las otras sin cambiar la que se busca. */
export function FotoEnGrande(props: Props) {
  const { contenido, partida, inicial, aca, hacer, alCerrar, alAbrirCamara, alIrAlLugar, alVerEnElDiario } = props
  const { lugares, vecinos } = contenido
  const [id, setId] = useState(inicial)
  const titulo = useRef<HTMLHeadingElement>(null)
  const principal = useRef<HTMLButtonElement>(null)
  const indice = lugares.findIndex((lugar) => lugar.id === id)
  const lugar = lugares[indice]
  const estado = estadoDe(partida, id)
  const revelada = estado === 'revelado'

  useEffect(() => {
    ;(principal.current ?? titulo.current)?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const dialogo = titulo.current?.closest('dialog')
    dialogo?.scrollTo(0, 0)
    // Una foto revelada no tiene los botones de las otras: si el foco estaba ahí, pasa al título.
    if (!dialogo?.contains(document.activeElement)) titulo.current?.focus({ preventScroll: true })
  }, [id, revelada])

  if (!lugar) return null
  const numero = indice + 1
  const pasar = (cuantas: number) => {
    const otra = lugares[(indice + cuantas + lugares.length) % lugares.length]
    if (otra) setId(otra.id)
  }
  const alTeclear = (evento: KeyboardEvent) => {
    if (evento.ctrlKey || evento.metaKey || evento.altKey) return
    if (evento.key !== 'ArrowLeft' && evento.key !== 'ArrowRight') return
    evento.preventDefault()
    pasar(evento.key === 'ArrowLeft' ? -1 : 1)
  }
  const estaAca = aca.includes(id)
  const paraSacarla = estado === 'encontrado' && (estaAca || alIrAlLugar !== null)

  return (
    <Dialogo
      titulo="titulo-de-la-foto"
      clase={revelada ? 'en-grande revelada' : 'en-grande'}
      alCerrar={alCerrar}
      alTeclear={alTeclear}
    >
      <div className="cabeza">
        <div className="pasar">
          <button
            type="button"
            className="secundario cuadrado"
            aria-label="Foto anterior"
            onClick={() => {
              pasar(-1)
            }}
          >
            ‹
          </button>
          <h2 id="titulo-de-la-foto" ref={titulo} tabIndex={-1} aria-live="polite">
            Foto {numero} de {lugares.length}
          </h2>
          <button
            type="button"
            className="secundario cuadrado"
            aria-label="Foto siguiente"
            onClick={() => {
              pasar(1)
            }}
          >
            ›
          </button>
        </div>
        <button type="button" className="secundario cuadrado" aria-label="Cerrar" onClick={alCerrar}>
          ×
        </button>
      </div>

      <div className="copia">
        <img
          key={`${id} ${revelada ? 'real' : 'danada'}`}
          src={direccionDeFoto(revelada ? lugar.foto : lugar.fotoDanada)}
          alt={textoDeFoto(lugar, numero, revelada)}
        />
      </div>

      <div className="detalle">
        {estado !== 'pendiente' && <h3>{lugar.nombre}</h3>}
        {revelada ? (
          <>
            <p className="manuscrito">«{lugar.pieDeFoto}»</p>
            <LoRevelado lugar={lugar} />
          </>
        ) : (
          <>
            <p className="manuscrito">{lugar.pista}</p>
            <Dichos lugar={id} de={quienesHablaronDe(id, vecinos, partida)} />
          </>
        )}
      </div>

      <div className="botonera">
        {paraSacarla && (
          <button
            ref={principal}
            type="button"
            onClick={() => {
              if (estaAca) alAbrirCamara(id)
              else alIrAlLugar?.(id)
            }}
          >
            {estaAca ? 'Abrir la cámara' : 'Ir al lugar'}
          </button>
        )}
        {!revelada && (
          <button
            ref={paraSacarla ? undefined : principal}
            type="button"
            className={paraSacarla ? 'secundario' : undefined}
            onClick={() => {
              hacer({ tipo: 'buscarFoto', lugar: id })
              alCerrar()
            }}
          >
            {partida.buscado === id ? 'Volver al mapa' : 'Buscar esta foto'}
          </button>
        )}
        <button
          type="button"
          className="secundario"
          onClick={() => {
            alVerEnElDiario(id)
          }}
        >
          Ver en el diario
        </button>
      </div>
    </Dialogo>
  )
}
