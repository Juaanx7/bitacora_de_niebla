import { useState } from 'react'
import { direccionDeFoto, type Contenido } from '../contenido'
import { Dialogo } from './Dialogo'
import { Titulo } from './Titulo'

interface Props {
  contenido: Contenido
  alVolver: () => void
  alComenzarDeNuevo: () => void
}

export function Final({ contenido, alVolver, alComenzarDeNuevo }: Props) {
  const [confirmando, setConfirmando] = useState(false)
  const { titulo, autor, bio, instagram, youtube, creditoMapa } = contenido.textos.final

  return (
    <main className="pantalla">
      <Titulo>{titulo}</Titulo>
      <div className="papel">
        <ul className="contactos">
          {contenido.lugares.map((lugar) => (
            <li key={lugar.id}>
              <img src={direccionDeFoto(lugar.foto)} alt={lugar.nombre} />
            </li>
          ))}
        </ul>
        <h2>¿De quién eran las fotos?</h2>
        <p>
          <strong>{autor}</strong>
        </p>
        <p className="manuscrito">{bio}</p>
        <p className="enlaces">
          <a href={instagram} target="_blank" rel="noopener noreferrer">
            Ver más fotos en Instagram
          </a>
          <a href={youtube} target="_blank" rel="noopener noreferrer">
            Ver los videos en YouTube
          </a>
        </p>
        <div className="botonera">
          <button type="button" onClick={alVolver}>
            Volver al mapa
          </button>
          <button
            type="button"
            className="secundario"
            onClick={() => {
              setConfirmando(true)
            }}
          >
            Comenzar de nuevo desde cero
          </button>
        </div>
        <small>{creditoMapa}</small>
      </div>

      {confirmando && (
        <Dialogo
          titulo="titulo-confirmar"
          alCerrar={() => {
            setConfirmando(false)
          }}
        >
          <h2 id="titulo-confirmar">¿Comenzar de nuevo?</h2>
          <p>Se borran tu personaje, lo que recorriste y todas las fotos reveladas. No se puede deshacer.</p>
          <div className="botonera">
            <button
              type="button"
              onClick={() => {
                setConfirmando(false)
              }}
            >
              No, guardar mi rollo
            </button>
            <button type="button" className="secundario" onClick={alComenzarDeNuevo}>
              Sí, borrar todo
            </button>
          </div>
        </Dialogo>
      )}
    </main>
  )
}
