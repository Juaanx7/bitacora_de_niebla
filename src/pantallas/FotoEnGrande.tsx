import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { direccionDeFoto, type Contenido, type Lugar } from '../contenido'
import { estadoDe, type Accion, type Partida } from '../reglas'
import { Dialogo } from './Dialogo'

export const textoDeFoto = (lugar: Lugar, numero: number, revelada: boolean) =>
  revelada
    ? `Fotografía real: ${lugar.nombre}, ${lugar.pieDeFoto}`
    : `Foto ${numero} del rollo, dañada por la humedad: no se distingue el lugar`

interface Props {
  contenido: Contenido
  partida: Partida
  /** Id del lugar de la foto con la que se abre. */
  inicial: string
  hacer: (accion: Accion) => void
  alCerrar: () => void
  /** Se cierra para seguir en el mapa, buscando la foto elegida. */
  alSalirABuscar: () => void
}

/** Una foto del rollo con su pista. Se puede pasar a las otras sin cambiar la que se busca. */
export function FotoEnGrande({ contenido, partida, inicial, hacer, alCerrar, alSalirABuscar }: Props) {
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
  const dichos = vecinos.filter((v) => partida.vecinosHablados.includes(v.id) && v.pistas[id])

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
          <LoRevelado lugar={lugar} />
        ) : (
          <>
            <p className="manuscrito">{lugar.pista}</p>
            {dichos.map(({ id: quien, nombre, pistas }) => (
              <p key={quien} className="manuscrito dato">
                <strong>{nombre} dice:</strong> {pistas[id]}
              </p>
            ))}
          </>
        )}
      </div>

      {!revelada && (
        <div className="botonera">
          <button
            ref={principal}
            type="button"
            onClick={() => {
              hacer({ tipo: 'buscarFoto', lugar: id })
              alSalirABuscar()
            }}
          >
            {partida.buscado === id ? 'Volver al mapa' : 'Buscar esta foto'}
          </button>
          {/* Provisorio: la cámara reemplaza a este botón en la etapa 4. */}
          {estado === 'encontrado' && (
            <button
              type="button"
              className="secundario"
              aria-label={`Revelar la foto ${numero}`}
              onClick={() => {
                hacer({ tipo: 'revelarFoto', lugar: id })
              }}
            >
              Revelar
            </button>
          )}
        </div>
      )}
    </Dialogo>
  )
}

function LoRevelado({ lugar }: { lugar: Lugar }) {
  const { hora, lente, apertura, velocidad, iso } = lugar.toma
  const datos = { Hora: hora, Lente: lente, Apertura: apertura, Velocidad: velocidad, ISO: iso }
  return (
    <>
      <p className="manuscrito">«{lugar.pieDeFoto}»</p>
      <p className="manuscrito">{lugar.relato}</p>
      <dl>
        {Object.entries(datos).map(([nombre, valor]) => (
          <div key={nombre}>
            <dt>{nombre}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
      </dl>
      <a href={lugar.enlace} target="_blank" rel="noopener noreferrer">
        Así llegué a esta foto
      </a>
    </>
  )
}
