import type { Cercania } from '../mundo'

/** El aviso orienta sin resolver: no dice hacia dónde ni cuánto falta. */
export const AVISOS_DE_CERCANIA: Record<Cercania, string> = {
  lejos: 'Todavía está lejos',
  cerca: 'Está cerca',
  muyCerca: 'Estás muy cerca',
  conocido: 'Ya sabés dónde es',
  aca: '¡Es acá!',
}
