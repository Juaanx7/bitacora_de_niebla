import { Dialogo } from './Dialogo'

interface Props {
  direccion: string
  texto: string
  alCerrar: () => void
}

/** Una foto del diario a pantalla completa, entera. */
export function FotoSola({ direccion, texto, alCerrar }: Props) {
  return (
    <Dialogo titulo="titulo-de-la-foto-sola" clase="foto-sola" alCerrar={alCerrar}>
      <h2 id="titulo-de-la-foto-sola" className="solo-lectores">
        Foto en grande
      </h2>
      <button type="button" className="de-papel cuadrado" aria-label="Cerrar" onClick={alCerrar}>
        ×
      </button>
      <div className="copia">
        <img src={direccion} alt={texto} />
      </div>
    </Dialogo>
  )
}
