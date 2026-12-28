import { useRef } from 'react'
import { direccionDeFoto, type Lugar, type Vecino } from '../contenido'
import type { EstadoLugar } from '../reglas'

interface Props {
  lugar: Lugar
  numero: number
  estado: EstadoLugar
  vecinosHablados: readonly Vecino[]
  alRevelar: () => void
}

export function FichaDeLugar(props: Props) {
  const { lugar, numero, estado, vecinosHablados, alRevelar } = props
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
            {/* Provisorio: la cámara reemplaza a este botón en la etapa 4. */}
            {estado === 'encontrado' && (
              <button
                type="button"
                aria-label={`Revelar la foto ${numero}`}
                onClick={() => {
                  alRevelar()
                  // El botón desaparece, así que el foco pasa al título de la foto revelada.
                  titulo.current?.focus({ preventScroll: true })
                }}
              >
                Revelar
              </button>
            )}
          </>
        )}
      </div>
    </li>
  )
}
