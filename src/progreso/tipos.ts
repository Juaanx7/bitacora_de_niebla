import type { Partida } from '../reglas'

export type ResultadoDeCarga =
  | { readonly tipo: 'recuperada'; readonly partida: Partida }
  /** No había nada guardado. */
  | { readonly tipo: 'vacia' }
  /** Había algo ilegible. Ya se guardó una copia aparte. */
  | { readonly tipo: 'danada' }
  /** La guardó una versión más nueva del juego. No se toca. */
  | { readonly tipo: 'versionNueva' }
  | { readonly tipo: 'sinAcceso' }

export type ResultadoDeEscritura = 'hecho' | 'versionNueva' | 'sinAcceso'

/** Los tres métodos informan los problemas en el resultado; no rechazan la promesa. */
export interface Progreso {
  cargar(): Promise<ResultadoDeCarga>
  guardar(partida: Partida): Promise<ResultadoDeEscritura>
  borrar(): Promise<ResultadoDeEscritura>
}
