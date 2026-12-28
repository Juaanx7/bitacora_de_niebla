import { CAMINOS } from '../reglas/index.ts'
import { MOMENTOS, type Contenido, type Lugar, type Textos, type Vecino } from './tipos.ts'

export interface Fuentes {
  readonly lugares: unknown
  readonly vecinos: unknown
  readonly textos: unknown
  /** Nombres de los archivos de public/fotos. Sin esta lista no se controla que existan. */
  readonly fotos?: readonly string[]
}

export class ErrorDeContenido extends Error {
  readonly errores: readonly string[]

  constructor(errores: readonly string[]) {
    super(`Hay errores en el contenido:\n${errores.map((e) => `  - ${e}`).join('\n')}`)
    this.name = 'ErrorDeContenido'
    this.errores = errores
  }
}

type Objeto = Record<string, unknown>

const esObjeto = (valor: unknown): valor is Objeto =>
  typeof valor === 'object' && valor !== null && !Array.isArray(valor)

/** Revisa los campos de una ficha y anota cada problema con su archivo, su ficha y su campo. */
class Revisor {
  private readonly datos: Objeto
  private readonly donde: string
  private readonly errores: string[]

  constructor(datos: Objeto, donde: string, errores: string[]) {
    this.datos = datos
    this.donde = donde
    this.errores = errores
  }

  falla(campo: string, problema: string) {
    this.errores.push(`${this.donde}, campo "${campo}": ${problema}`)
  }

  valor(campo: string): unknown {
    return campo
      .split('.')
      .reduce<unknown>((dato, clave) => (esObjeto(dato) ? dato[clave] : undefined), this.datos)
  }

  /** Controla que el campo exista y cumpla la condición. Dice si se puede seguir revisándolo. */
  private exige(campo: string, cumple: (valor: unknown) => boolean, esperado: string): boolean {
    const valor = this.valor(campo)
    if (valor === undefined || valor === null || valor === '') {
      this.falla(campo, 'falta y es obligatorio')
      return false
    }
    if (!cumple(valor)) {
      this.falla(campo, `tiene que ser ${esperado}`)
      return false
    }
    return true
  }

  texto(...campos: string[]) {
    for (const campo of campos) this.exige(campo, esTexto, 'un texto no vacío')
  }

  textos(campo: string) {
    this.exige(
      campo,
      (v) => Array.isArray(v) && v.length > 0 && v.every(esTexto),
      'una lista con al menos un texto, sin textos vacíos',
    )
  }

  id() {
    this.exige(
      'id',
      (v) => typeof v === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v),
      'un identificador en minúsculas, sin espacios ni acentos',
    )
  }

  entero(campo: string) {
    this.exige(campo, (v) => Number.isInteger(v) && (v as number) > 0, 'un número entero mayor que 0')
  }

  unoDe(campo: string, opciones: readonly string[]) {
    this.exige(
      campo,
      (v) => typeof v === 'string' && opciones.includes(v),
      `uno de estos valores: ${opciones.join(', ')}`,
    )
  }

  posicion(campo: string) {
    if (!this.exige(campo, esObjeto, 'un objeto con lon y lat')) return
    this.exige(`${campo}.lon`, entre(-180, 180), 'un número entre -180 y 180')
    this.exige(`${campo}.lat`, entre(-90, 90), 'un número entre -90 y 90')
  }

  enlace(campo: string) {
    this.exige(
      campo,
      (v) => typeof v === 'string' && v.startsWith('https://') && URL.canParse(v),
      'una dirección completa que empiece con https://',
    )
  }

  foto(campo: string, fotos: readonly string[] | undefined) {
    if (!this.exige(campo, esTexto, 'el nombre de un archivo')) return
    const nombre = this.valor(campo) as string
    if (fotos && !fotos.includes(nombre)) {
      this.falla(campo, `la foto "${nombre}" no existe en public/fotos`)
    }
  }
}

const esTexto = (valor: unknown) => typeof valor === 'string' && valor.trim() !== ''
const entre = (minimo: number, maximo: number) => (valor: unknown) =>
  typeof valor === 'number' && valor >= minimo && valor <= maximo

/** Recorre una lista de fichas: abre un revisor por ficha y controla que los campos dados no se repitan. */
function revisarFichas(
  datos: unknown,
  archivo: string,
  errores: string[],
  unicos: readonly string[],
  revisar: (revisor: Revisor) => void,
) {
  if (!Array.isArray(datos) || datos.length === 0) {
    errores.push(`${archivo}: tiene que ser una lista con al menos una ficha`)
    return
  }
  const vistos = new Map<string, number>()
  datos.forEach((ficha: unknown, indice) => {
    const numero = indice + 1
    if (!esObjeto(ficha)) {
      errores.push(`${archivo}, ficha ${numero}: tiene que ser un objeto`)
      return
    }
    const nombre = esTexto(ficha.id) ? `"${ficha.id as string}"` : 'sin id'
    const revisor = new Revisor(ficha, `${archivo}, ficha ${numero} (${nombre})`, errores)
    revisar(revisor)
    for (const campo of unicos) {
      const valor = ficha[campo]
      if (typeof valor !== 'string' && typeof valor !== 'number') continue
      const clave = `${campo}:${valor}`
      const anterior = vistos.get(clave)
      if (anterior === undefined) vistos.set(clave, numero)
      else revisor.falla(campo, `"${valor}" ya se usa en la ficha ${anterior}`)
    }
  })
}

/** Devuelve el contenido con tipos, o lanza un `ErrorDeContenido` con todos los problemas juntos. */
export function validarContenido({ lugares, vecinos, textos, fotos }: Fuentes): Contenido {
  const errores: string[] = []

  revisarFichas(lugares, 'contenido/lugares.json', errores, ['id', 'orden'], (r) => {
    r.id()
    r.entero('orden')
    r.texto('nombre', 'pista', 'pieDeFoto', 'relato')
    r.posicion('posicion')
    r.posicion('llegada')
    r.unoDe('momento', MOMENTOS)
    r.texto('toma.hora', 'toma.lente', 'toma.apertura', 'toma.velocidad', 'toma.iso')
    r.foto('foto', fotos)
    r.foto('fotoDanada', fotos)
    r.enlace('enlace')
  })

  const ids = new Set(
    Array.isArray(lugares) ? lugares.map((l: unknown) => (esObjeto(l) ? l.id : undefined)) : [],
  )
  revisarFichas(vecinos, 'contenido/vecinos.json', errores, ['id'], (r) => {
    r.id()
    r.texto('nombre')
    r.posicion('posicion')
    r.textos('dialogo')
    const pistas = r.valor('pistas')
    if (!esObjeto(pistas)) {
      r.falla('pistas', 'falta o no es un objeto con el id de cada lugar y su pista')
      return
    }
    for (const lugar of Object.keys(pistas)) {
      if (!ids.has(lugar)) r.falla(`pistas.${lugar}`, 'no hay ningún lugar con ese id')
      r.texto(`pistas.${lugar}`)
    }
  })

  if (esObjeto(textos)) {
    const archivo = 'contenido/textos.json'
    const r = new Revisor(textos, archivo, errores)
    r.texto('titulo', 'zona', 'intro.llegada', 'intro.firma')
    r.textos('intro.nota')
    r.texto('final.titulo', 'final.autor', 'final.bio', 'final.creditoMapa')
    r.enlace('final.instagram')
    r.enlace('final.youtube')
    revisarFichas(textos.caminos, `${archivo}, caminos`, errores, ['id'], (camino) => {
      camino.unoDe('id', CAMINOS)
      camino.texto('nombre', 'descripcion', 'ayuda')
    })
    const presentes = Array.isArray(textos.caminos)
      ? textos.caminos.map((c: unknown) => (esObjeto(c) ? c.id : undefined))
      : []
    for (const camino of CAMINOS) {
      if (!presentes.includes(camino)) r.falla('caminos', `falta el camino "${camino}"`)
    }
  } else {
    errores.push('contenido/textos.json: tiene que ser un objeto')
  }

  if (errores.length > 0) throw new ErrorDeContenido(errores)

  return {
    lugares: [...(lugares as Lugar[])].sort((a, b) => a.orden - b.orden),
    vecinos: vecinos as Vecino[],
    textos: textos as Textos,
  }
}
