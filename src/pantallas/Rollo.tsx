import { useState } from 'react'
import type { Contenido, Vecino } from '../contenido'
import {
  contarRevelados,
  estadoDe,
  finalHabilitado,
  type Accion,
  type Partida,
  type Personaje,
} from '../reglas'
import { Conversacion } from './Conversacion'
import { FichaDeLugar } from './FichaDeLugar'
import { Titulo } from './Titulo'

interface Props {
  contenido: Contenido
  partida: Partida
  personaje: Personaje
  hacer: (accion: Accion) => void
  alVerFinal: () => void
}

export function Rollo({ contenido, partida, personaje, hacer, alVerFinal }: Props) {
  const [hablandoCon, setHablandoCon] = useState<Vecino | null>(null)
  const { lugares, vecinos, textos } = contenido
  const hablados = vecinos.filter((vecino) => partida.vecinosHablados.includes(vecino.id))
  const camino = textos.caminos.find(({ id }) => id === personaje.camino)

  return (
    <main className="pantalla">
      <Titulo>El rollo de {personaje.nombre}</Titulo>
      <p className="bajada">
        Camino {camino?.nombre}. Fotos reveladas:{' '}
        <strong>
          {contarRevelados(partida)} de {lugares.length}
        </strong>
      </p>

      <section className="papel" aria-labelledby="titulo-vecinos">
        <h2 id="titulo-vecinos">Gente del pueblo</h2>
        <div className="botonera">
          {vecinos.map((vecino) => (
            <button
              key={vecino.id}
              type="button"
              onClick={() => {
                setHablandoCon(vecino)
              }}
            >
              Hablar con {vecino.nombre}
            </button>
          ))}
        </div>
      </section>

      <ol className="rollo">
        {lugares.map((lugar, indice) => (
          <FichaDeLugar
            key={lugar.id}
            lugar={lugar}
            numero={indice + 1}
            estado={estadoDe(partida, lugar.id) ?? 'pendiente'}
            vecinosHablados={hablados}
            alEncontrar={() => {
              hacer({ tipo: 'encontrarLugar', lugar: lugar.id })
            }}
            alRevelar={() => {
              hacer({ tipo: 'revelarFoto', lugar: lugar.id })
            }}
          />
        ))}
      </ol>

      {finalHabilitado(partida) && (
        <div className="barra-final" role="status">
          <p>Ya están todas las fotos.</p>
          <button type="button" onClick={alVerFinal}>
            Ver el final
          </button>
        </div>
      )}

      {hablandoCon && (
        <Conversacion
          vecino={hablandoCon}
          alEscucharTodo={() => {
            hacer({ tipo: 'hablarConVecino', vecino: hablandoCon.id })
          }}
          alCerrar={() => {
            setHablandoCon(null)
          }}
        />
      )}
    </main>
  )
}
