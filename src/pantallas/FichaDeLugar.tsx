import { useRef } from 'react'
import { direccionDeFoto, type Lugar, type Vecino } from '../contenido'
import type { EstadoLugar } from '../reglas'

interface Props {
  lugar: Lugar
  numero: number
  estado: EstadoLugar
  vecinosHablados: readonly Vecino[]
  alEncontrar: () => void
  alRevelar: () => void
}

export function FichaDeLugar(props: Props) {
  const { lugar, numero, estado, vecinosHablados, alEncontrar, alRevelar } = props
  const titulo = useRef<HTMLHeadingElement>(null)
  const revelado = estado === 'revelado'

  return (
    <li className="papel ficha">
      <figure className="foto">
        <img
          key={revelado ? 'real' : 'danada'}
          src={direccionDeFoto(revelado ? lugar.foto : lugar.fotoDanada)}
          alt={
            revelado
              ? `Fotografía real: ${lugar.nombre}, ${lugar.pieDeFoto}`
              : `Foto ${numero} del rollo, dañada por la humedad: no se distingue el lugar`
          }
        />
        <figcaption className="manuscrito">
          {revelado ? lugar.pieDeFoto : `foto ${numero}, ¿dónde será?`}
        </figcaption>
      </figure>

      <div className="detalle">
        <h2 ref={titulo} tabIndex={-1}>
          {estado === 'pendiente' ? '¿Dónde es esto?' : lugar.nombre}
        </h2>
        {revelado ? (
          <>
            <p className="manuscrito">{lugar.relato}</p>
            <dl>
              <div>
                <dt>Hora</dt>
                <dd>{lugar.toma.hora}</dd>
              </div>
              <div>
                <dt>Lente</dt>
                <dd>{lugar.toma.lente}</dd>
              </div>
              <div>
                <dt>Apertura</dt>
                <dd>{lugar.toma.apertura}</dd>
              </div>
              <div>
                <dt>Velocidad</dt>
                <dd>{lugar.toma.velocidad}</dd>
              </div>
              <div>
                <dt>ISO</dt>
                <dd>{lugar.toma.iso}</dd>
              </div>
            </dl>
            <a href={lugar.enlace} target="_blank" rel="noopener noreferrer">
              Así llegué a esta foto
            </a>
          </>
        ) : (
          <>
            <p className="manuscrito">{lugar.pista}</p>
            {vecinosHablados.map(
              ({ id, nombre, pistas }) =>
                pistas[lugar.id] && (
                  <p key={id} className="manuscrito dato">
                    <strong>{nombre} dice:</strong> {pistas[lugar.id]}
                  </p>
                ),
            )}
            {/* Provisorio: el mapa y la cámara reemplazan a este botón en las próximas etapas. */}
            <button
              type="button"
              aria-label={`${estado === 'pendiente' ? 'Encontrar' : 'Revelar'} la foto ${numero}`}
              onClick={() => {
                if (estado === 'pendiente') {
                  alEncontrar()
                  return
                }
                alRevelar()
                // El botón desaparece, así que el foco pasa al título de la foto revelada.
                titulo.current?.focus({ preventScroll: true })
              }}
            >
              {estado === 'pendiente' ? 'Encontrar' : 'Revelar'}
            </button>
          </>
        )}
      </div>
    </li>
  )
}
