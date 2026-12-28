import lugares from '../../contenido/lugares.json'
import textos from '../../contenido/textos.json'
import vecinos from '../../contenido/vecinos.json'
import { validarContenido } from './validar'

export type * from './tipos'

/**
 * Las fotos, los dibujos y los recorridos no se controlan acá, porque el navegador no puede
 * listar las carpetas y el mapa se descarga aparte: lo hace la compilación.
 */
export const contenido = validarContenido({ lugares, vecinos, textos })

export const direccionDeFoto = (archivo: string) => `${import.meta.env.BASE_URL}fotos/${archivo}`
export const direccionDeDibujo = (archivo: string) => `${import.meta.env.BASE_URL}dibujos/${archivo}`
