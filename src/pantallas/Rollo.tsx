import { useState } from 'react'
import { direccionDeFoto, type Contenido } from '../contenido'
import {
  contarRevelados,
  estadoDe,
  finalHabilitado,
  type Accion,
  type EstadoLugar,
  type Partida,
  type Personaje,
} from '../reglas'
import { BarraFinal } from './BarraFinal'
import { FotoEnGrande, textoDeFoto } from './FotoEnGrande'
import { Titulo } from './Titulo'

const ESTADOS: Record<EstadoLugar, string> = {
  pendiente: 'Sin encontrar',
  encontrado: 'Encontrada',
  revelado: 'Revelada',
}

interface Props {
  contenido: Contenido
  partida: Partida
  personaje: Personaje
  hacer: (accion: Accion) => void
  alVolver: () => void
  alVerFinal: () => void
}

export function Rollo({ contenido, partida, personaje, hacer, alVolver, alVerFinal }: Props) {
  const { lugares, textos } = contenido
  const [abierta, setAbierta] = useState<string | null>(null)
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

      <button type="button" onClick={alVolver}>
        Volver al mapa
      </button>

      <ol className="tira">
        {lugares.map((lugar, indice) => {
          const estado = estadoDe(partida, lugar.id) ?? 'pendiente'
          const revelada = estado === 'revelado'
          const buscada = partida.buscado === lugar.id
          return (
            <li key={lugar.id}>
              <button
                type="button"
                className={buscada ? 'cuadro buscada' : 'cuadro'}
                onClick={() => {
                  setAbierta(lugar.id)
                }}
              >
                <img
                  src={direccionDeFoto(revelada ? lugar.foto : lugar.fotoDanada)}
                  alt={textoDeFoto(lugar, indice + 1, revelada)}
                />
                {buscada && <span className="etiqueta">La que buscás</span>}
                <span className="rotulo">
                  <strong>{estado === 'pendiente' ? `Foto ${indice + 1}` : lugar.nombre}</strong>
                  <span>{ESTADOS[estado]}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      {finalHabilitado(partida) && <BarraFinal alVerFinal={alVerFinal} />}

      {abierta && (
        <FotoEnGrande
          contenido={contenido}
          partida={partida}
          inicial={abierta}
          hacer={hacer}
          alCerrar={() => {
            setAbierta(null)
          }}
          alSalirABuscar={alVolver}
        />
      )}
    </main>
  )
}
