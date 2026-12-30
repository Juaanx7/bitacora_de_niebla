import {
  HASTA_ACA,
  HASTA_CERCA,
  HASTA_MUY_CERCA,
  MARGEN_DE_CERCANIA,
  RADIO_DE_LLEGADA,
} from './medidas.ts'

/** Los tres primeros son de un lugar pendiente; los otros dos, de uno encontrado sin revelar. */
export type Cercania = 'lejos' | 'cerca' | 'muyCerca' | 'conocido' | 'aca'

export interface Medicion {
  /** Lo que falta caminando por las calles. */
  readonly porCalle: number
  /** En línea recta. */
  readonly recta: number
  readonly encontrado: boolean
}

/** El aviso que corresponde. Acercarse lo cambia justo en el límite; alejarse, un poco después. */
export function cercaniaSegun({ porCalle, recta, encontrado }: Medicion, anterior: Cercania | null): Cercania {
  const dentroDe = (limite: number, ...yaEstaba: Cercania[]) =>
    porCalle <= limite + (anterior && yaEstaba.includes(anterior) ? MARGEN_DE_CERCANIA : 0)
  if (encontrado) {
    // Un lugar se encuentra en línea recta, a veces desde la calle de al lado: ahí también es acá.
    return recta <= RADIO_DE_LLEGADA || dentroDe(HASTA_ACA, 'aca') ? 'aca' : 'conocido'
  }
  if (dentroDe(HASTA_MUY_CERCA, 'muyCerca')) return 'muyCerca'
  return dentroDe(HASTA_CERCA, 'cerca', 'muyCerca') ? 'cerca' : 'lejos'
}
