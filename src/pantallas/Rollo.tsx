import type { Contenido } from '../contenido'
import {
  contarRevelados,
  estadoDe,
  finalHabilitado,
  type Accion,
  type Partida,
  type Personaje,
} from '../reglas'
import { BarraFinal } from './BarraFinal'
import { FichaDeLugar } from './FichaDeLugar'
import { Titulo } from './Titulo'

interface Props {
  contenido: Contenido
  partida: Partida
  personaje: Personaje
  hacer: (accion: Accion) => void
  alVolver: () => void
  alVerFinal: () => void
}

export function Rollo({ contenido, partida, personaje, hacer, alVolver, alVerFinal }: Props) {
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

      <button type="button" className="volver" onClick={alVolver}>
        Volver al mapa
      </button>

      <ol className="rollo">
        {lugares.map((lugar, indice) => (
          <FichaDeLugar
            key={lugar.id}
            lugar={lugar}
            numero={indice + 1}
            estado={estadoDe(partida, lugar.id) ?? 'pendiente'}
            vecinosHablados={hablados}
            alRevelar={() => {
              hacer({ tipo: 'revelarFoto', lugar: lugar.id })
            }}
          />
        ))}
      </ol>

      {finalHabilitado(partida) && <BarraFinal alVerFinal={alVerFinal} />}
    </main>
  )
}
