import { useState } from 'react'
import type { Textos } from '../contenido'
import { Titulo } from './Titulo'

interface Props {
  textos: Textos
  alTerminar: () => void
}

export function Introduccion({ textos, alTerminar }: Props) {
  const [leyendoNota, setLeyendoNota] = useState(false)
  const { llegada, nota, firma } = textos.intro

  return (
    <main className="pantalla centrada">
      <Titulo>{textos.titulo}</Titulo>
      <div className="papel" aria-live="polite">
        {leyendoNota ? (
          <>
            {nota.map((parrafo) => (
              <p key={parrafo} className="manuscrito">
                {parrafo}
              </p>
            ))}
            <p className="manuscrito firma">{firma}</p>
          </>
        ) : (
          <p className="manuscrito">{llegada}</p>
        )}
      </div>
      {/* Es un solo botón para que el foco no se pierda entre un paso y el otro. */}
      <button
        type="button"
        onClick={() => {
          if (leyendoNota) alTerminar()
          else setLeyendoNota(true)
        }}
      >
        {leyendoNota ? 'Agarrar la cámara' : 'Leer la nota'}
      </button>
    </main>
  )
}
