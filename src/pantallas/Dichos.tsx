import type { Vecino } from '../contenido'
import type { Partida } from '../reglas'

export const quienesHablaronDe = (lugar: string, vecinos: readonly Vecino[], partida: Partida) =>
  vecinos.filter(({ id, pistas }) => partida.vecinosHablados.includes(id) && pistas[lugar])

/** Lo que contaron los vecinos sobre un lugar. */
export function Dichos({ lugar, de }: { lugar: string; de: readonly Vecino[] }) {
  return de.map(({ id, nombre, pistas }) => (
    <p key={id} className="manuscrito dato">
      <strong>{nombre} dice:</strong> {pistas[lugar]}
    </p>
  ))
}
