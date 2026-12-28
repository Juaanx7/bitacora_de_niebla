import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { ErrorDeContenido, validarContenido, type Fuentes } from '../src/contenido/validar.ts'

function leerJson(raiz: string, archivo: string): unknown {
  try {
    return JSON.parse(readFileSync(join(raiz, archivo), 'utf8'))
  } catch (error) {
    const detalle = error instanceof Error ? error.message : String(error)
    throw new ErrorDeContenido([`${archivo}: no se pudo leer (${detalle})`])
  }
}

export function leerFuentes(raiz: string): Fuentes {
  return {
    lugares: leerJson(raiz, 'contenido/lugares.json'),
    vecinos: leerJson(raiz, 'contenido/vecinos.json'),
    textos: leerJson(raiz, 'contenido/textos.json'),
    mapa: leerJson(raiz, 'contenido/mapa.json'),
    // Se compara contra la lista de archivos porque Windows no distingue mayúsculas y otros servidores sí.
    fotos: readdirSync(join(raiz, 'public/fotos')),
    dibujos: readdirSync(join(raiz, 'public/dibujos')),
  }
}

/** Frena la compilación, y el arranque en desarrollo, si alguna ficha tiene un error. */
export function pluginDeContenido(): Plugin {
  let raiz = process.cwd()
  return {
    name: 'validar-contenido',
    configResolved(config) {
      raiz = config.root
    },
    buildStart() {
      validarContenido(leerFuentes(raiz))
    },
  }
}
