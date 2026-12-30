import { direccionDeFoto, type Lugar } from '../contenido'
import type { Cercania } from '../mundo'
import { AVISOS_DE_CERCANIA } from './avisos'

interface Props {
  lugar: Lugar
  numero: number
  /** `null` mientras el mapa se prepara. */
  cercania: Cercania | null
  /** Se acaba de llegar al lugar. */
  celebra: boolean
  alAbrir: () => void
}

/** La foto que se está buscando, al pie del mapa. Toda la bandeja es un botón. */
export function Bandeja({ lugar, numero, cercania, celebra, alAbrir }: Props) {
  return (
    <button type="button" className={celebra ? 'bandeja celebra' : 'bandeja'} onClick={alAbrir}>
      <span className="miniatura">
        <img src={direccionDeFoto(lugar.fotoDanada)} alt="" />
        <span className="mas" aria-hidden="true">
          +
        </span>
      </span>
      <span className="solo-lectores">Ver en grande la foto {numero}, la que estás buscando.</span>
      <span>
        <strong className="cercania">{cercania ? AVISOS_DE_CERCANIA[cercania] : '\u00a0'}</strong>
        <span className="manuscrito comienzo">{lugar.pista}</span>
      </span>
    </button>
  )
}
