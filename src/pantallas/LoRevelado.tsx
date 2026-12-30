import type { Lugar } from '../contenido'

/** Lo que se cuenta de una foto recién cuando está revelada. */
export function LoRevelado({ lugar }: { lugar: Lugar }) {
  const { hora, lente, apertura, velocidad, iso } = lugar.toma
  const datos = { Hora: hora, Lente: lente, Apertura: apertura, Velocidad: velocidad, ISO: iso }
  return (
    <>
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
