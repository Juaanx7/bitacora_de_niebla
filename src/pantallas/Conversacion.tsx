import { useState } from 'react'
import type { Vecino } from '../contenido'
import { Dialogo } from './Dialogo'

interface Props {
  vecino: Vecino
  alEscucharTodo: () => void
  alCerrar: () => void
}

export function Conversacion({ vecino, alEscucharTodo, alCerrar }: Props) {
  const [frase, setFrase] = useState(0)
  const esLaUltima = frase >= vecino.dialogo.length - 1

  return (
    <Dialogo titulo="quien-habla" alCerrar={alCerrar}>
      <h2 id="quien-habla">{vecino.nombre}</h2>
      <p className="manuscrito" aria-live="polite">
        {vecino.dialogo[frase]}
      </p>
      <button
        type="button"
        onClick={() => {
          if (!esLaUltima) {
            setFrase(frase + 1)
            return
          }
          alEscucharTodo()
          alCerrar()
        }}
      >
        {esLaUltima ? '¡Gracias!' : 'Seguir'}
      </button>
    </Dialogo>
  )
}
