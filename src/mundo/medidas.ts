/** Distancias del juego, en unidades de mapa. */

/** Un lugar se encuentra a esta distancia de su punto de llegada, o menos. */
export const RADIO_DE_LLEGADA = 40
/** A esta distancia de su punto de llegada, o menos, se le puede hablar a un vecino. */
export const RADIO_DE_SALUDO = 85

/** Los avisos de cercanía de la foto buscada. Se miden caminando por las calles, no en línea recta. */
export const HASTA_CERCA = 500
export const HASTA_MUY_CERCA = 180
/** Distancia a la que ya se está en un lugar encontrado. */
export const HASTA_ACA = 80
/** Lo que hay que alejarse de más para volver al aviso anterior, así no parpadea en el límite. */
export const MARGEN_DE_CERCANIA = 30

/** Radios de lo que se despeja al empezar, al caminar y al encontrar un lugar. */
export const CLARO_INICIAL = 350
export const CLARO_AL_CAMINAR = 235
export const CLARO_DE_LUGAR = 350

/** Unidades por milisegundo. */
export const VELOCIDAD = 0.27

/** Ancho total de cada clase de calle, con su borde. */
export const ANCHO_DE_CALLE = { sendero: 9, calle: 20, avenida: 31 } as const
/** Ancho total del río, con sus orillas. */
export const ANCHO_DEL_RIO = 74
