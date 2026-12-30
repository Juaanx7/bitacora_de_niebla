import type { Revision } from './encuadre.ts'

export const ENCUADRADA = '¡Ese es el encuadre! Sacá la foto'

const haciaDonde = ({ horizontal, vertical }: Revision) =>
  [
    horizontal && (horizontal > 0 ? 'a la derecha' : 'a la izquierda'),
    vertical && (vertical > 0 ? 'abajo' : 'arriba'),
  ]
    .filter(Boolean)
    .join(' y ')

const sobreElZoom = ({ zoom }: Revision) =>
  zoom > 0 ? 'Acercá un poco el zoom' : 'Alejá un poco el zoom'

/** El texto de arriba del visor. `tarde` es que ya pasó un rato sin encontrar el encuadre. */
export function textoDeAyuda(revision: Revision, ayuda: string, tarde: boolean): string {
  if (revision.coincide) return ENCUADRADA
  const donde = haciaDonde(revision)
  if (!donde) return sobreElZoom(revision)
  return tarde ? `Pista: ${ayuda}. Probá un poco más ${donde}` : `Pista: ${ayuda}`
}

/** El texto más largo que puede aparecer: con él se reserva el lugar, para que el visor no salte. */
export const textoMasLargo = (ayuda: string) =>
  textoDeAyuda({ coincide: false, horizontal: -1, vertical: -1, zoom: 0 }, ayuda, true)

/** Lo que escucha quien no ve la pantalla después de cada movimiento. */
export function loQueFalta(revision: Revision): string {
  if (revision.coincide) return ENCUADRADA
  const donde = haciaDonde(revision)
  return donde ? `Falta mirar más ${donde}.` : `El centro está bien. ${sobreElZoom(revision)}.`
}
