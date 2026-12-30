import lugares from '../../contenido/lugares.json'
import textos from '../../contenido/textos.json'
import vecinos from '../../contenido/vecinos.json'
import { validarContenido } from './validar'

export type * from './tipos'
export { ADORNOS_GENERALES } from './tipos'

/**
 * Las imágenes y los recorridos no se controlan acá, porque el navegador no puede
 * listar las carpetas y el mapa se descarga aparte: lo hace la compilación.
 */
export const contenido = validarContenido({ lugares, vecinos, textos })

export const direccionDeFoto = (archivo: string) => `${import.meta.env.BASE_URL}fotos/${archivo}`
export const direccionDeDibujo = (archivo: string) => `${import.meta.env.BASE_URL}dibujos/${archivo}`
export const direccionDePaisaje = (archivo: string) => `${import.meta.env.BASE_URL}paisajes/${archivo}`
export const direccionDeAdorno = (archivo: string) => `${import.meta.env.BASE_URL}adornos/${archivo}`
