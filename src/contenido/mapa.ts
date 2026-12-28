import datos from '../../contenido/mapa.json'
import { validarMapa } from './validar'

/** Está separado del resto del contenido para que se descargue recién junto con el mundo. */
export const mapa = validarMapa(datos)
