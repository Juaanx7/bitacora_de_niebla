import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import type { Tamano } from '../src/contenido/tipos.ts'
import { ErrorDeContenido, validarContenido, type Fuentes } from '../src/contenido/validar.ts'
import { medidasDeImagen } from './medidas.ts'

function leerJson(raiz: string, archivo: string): unknown {
  try {
    return JSON.parse(readFileSync(join(raiz, archivo), 'utf8'))
  } catch (error) {
    const detalle = error instanceof Error ? error.message : String(error)
    throw new ErrorDeContenido([`${archivo}: no se pudo leer (${detalle})`])
  }
}

export function leerFuentes(raiz: string): Fuentes {
  // Se compara contra la lista de archivos porque Windows no distingue mayúsculas y otros servidores sí.
  const listar = (carpeta: string) => readdirSync(join(raiz, 'public', carpeta))
  const medidas: Record<string, Tamano> = {}
  for (const carpeta of ['fotos', 'paisajes']) {
    for (const archivo of listar(carpeta)) {
      const medida = medidasDeImagen(readFileSync(join(raiz, 'public', carpeta, archivo)))
      if (medida) medidas[`${carpeta}/${archivo}`] = medida
    }
  }
  return {
    lugares: leerJson(raiz, 'contenido/lugares.json'),
    vecinos: leerJson(raiz, 'contenido/vecinos.json'),
    textos: leerJson(raiz, 'contenido/textos.json'),
    mapa: leerJson(raiz, 'contenido/mapa.json'),
    fotos: listar('fotos'),
    dibujos: listar('dibujos'),
    paisajes: listar('paisajes'),
    adornos: listar('adornos'),
    medidas,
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
