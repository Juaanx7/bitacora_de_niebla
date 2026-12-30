import { RADIO_DE_LLEGADA, RADIO_DE_SALUDO } from '../mundo/medidas.ts'
import { distancia, enElMundo, proyectar } from '../mundo/proyeccion.ts'
import { crearRed, partesSueltas, puntoMasCercano, redCaminable, type Red } from '../mundo/red.ts'
import { APARIENCIAS, CAMINOS, type Posicion } from '../reglas/index.ts'
import {
  ADORNOS_GENERALES,
  archivoDelPersonaje,
  CLASES_DE_CALLE,
  MOMENTOS,
  TIPOS_DE_ROTULO,
  type Contenido,
  type Coordenada,
  type Lugar,
  type Mapa,
  type Rectangulo,
  type Tamano,
  type Textos,
  type Vecino,
} from './tipos.ts'

/** Cuánto pueden seguir las calles, el río y las casas más allá del borde del mundo. */
const MARGEN_DEL_MUNDO = 100
/** Cuánto puede diferir la proporción del encuadre de la de su foto. */
const MARGEN_DE_PROPORCION = 0.01

export interface Fuentes {
  readonly lugares: unknown
  readonly vecinos: unknown
  readonly textos: unknown
  /** Sin el mapa no se controla que se llegue caminando a cada lugar y a cada vecino. */
  readonly mapa?: unknown
  /** Nombres de los archivos de public/fotos. Sin esta lista no se controla que existan. */
  readonly fotos?: readonly string[]
  /** Lo mismo, para public/dibujos. */
  readonly dibujos?: readonly string[]
  /** Lo mismo, para public/paisajes. */
  readonly paisajes?: readonly string[]
  /** Lo mismo, para public/adornos. */
  readonly adornos?: readonly string[]
  /** Tamaño de las fotos y los paisajes, por carpeta y nombre: `fotos/plaza.jpg`. */
  readonly medidas?: Readonly<Record<string, Tamano>>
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

  numeros(...campos: string[]) {
    for (const campo of campos) this.exige(campo, Number.isFinite, 'un número')
  }

  dibujo(dibujos: readonly string[] | undefined) {
    if (!this.exige('dibujo', esObjeto, 'un objeto con archivo, ancla y desplazamiento')) return
    this.numeros('dibujo.ancla.x', 'dibujo.ancla.y')
    this.numeros('dibujo.desplazamiento.x', 'dibujo.desplazamiento.y')
    if (!this.exige('dibujo.archivo', esTexto, 'el nombre de un archivo')) return
    const nombre = this.valor('dibujo.archivo') as string
    if (dibujos && !dibujos.includes(nombre)) {
      this.falla('dibujo.archivo', `el dibujo "${nombre}" no existe en public/dibujos`)
    }
  }

  paisaje({ paisajes, fotos, medidas }: Fuentes) {
    if (!this.exige('paisaje', esObjeto, 'un objeto con archivo, encuadre, inicio y ayuda')) return
    this.texto('paisaje.ayuda')
    this.numeros('paisaje.inicio.x', 'paisaje.inicio.y')
    const lados = ['x', 'y', 'ancho', 'alto'].map((lado) => `paisaje.encuadre.${lado}`)
    this.numeros(...lados)
    if (!this.exige('paisaje.archivo', esTexto, 'el nombre de un archivo')) return
    const archivo = this.valor('paisaje.archivo') as string
    if (paisajes && !paisajes.includes(archivo)) {
      this.falla('paisaje.archivo', `el paisaje "${archivo}" no existe en public/paisajes`)
      return
    }
    if (!medidas || !lados.every((lado) => Number.isFinite(this.valor(lado)))) return

    const { x, y, ancho, alto } = this.valor('paisaje.encuadre') as Rectangulo
    if (ancho <= 0 || alto <= 0) {
      this.falla('paisaje.encuadre', 'el ancho y el alto tienen que ser mayores que 0')
      return
    }
    const imagen = medidas[`paisajes/${archivo}`]
    if (!imagen) {
      this.falla('paisaje.archivo', `no se pudo leer el tamaño de "${archivo}": tiene que ser WebP o JPEG`)
    } else if (x < 0 || y < 0 || x + ancho > imagen.ancho || y + alto > imagen.alto) {
      this.falla('paisaje.encuadre', `se sale de la imagen, que mide ${imagen.ancho} × ${imagen.alto}`)
    }
    const nombre = this.valor('foto')
    // Si la foto falta, ya está anotado en su campo.
    if (typeof nombre !== 'string' || !fotos?.includes(nombre)) return
    const foto = medidas[`fotos/${nombre}`]
    if (!foto) {
      this.falla('foto', `no se pudo leer el tamaño de "${nombre}": tiene que ser WebP o JPEG`)
    } else if (Math.abs(ancho / alto / (foto.ancho / foto.alto) - 1) > MARGEN_DE_PROPORCION) {
      this.falla(
        'paisaje.encuadre',
        `no tiene la misma proporción que la foto "${nombre}", que mide ${foto.ancho} × ${foto.alto}`,
      )
    }
  }

  adornos(adornos: readonly string[] | undefined) {
    this.textos('adornos')
    const nombres = this.valor('adornos')
    if (!adornos || !Array.isArray(nombres)) return
    for (const nombre of nombres) {
      if (!esTexto(nombre) || adornos.includes(nombre as string)) continue
      this.falla('adornos', `el adorno "${nombre as string}" no existe en public/adornos`)
    }
  }

  posicionEnElMundo(campo: string) {
    this.posicion(campo)
    const valor = this.valor(campo)
    if (esPosicion(valor) && !enElMundo(proyectar(valor))) this.falla(campo, 'queda fuera del mapa')
  }

  coordenadas(campo: string, minimo: number, margen = 0) {
    const cumple = (v: unknown) => Array.isArray(v) && v.length >= minimo && v.every(esCoordenada)
    if (!this.exige(campo, cumple, `una lista de ${minimo} o más pares [longitud, latitud]`)) return
    for (const [lon, lat] of this.valor(campo) as Coordenada[]) {
      if (enElMundo(proyectar({ lon, lat }), margen)) continue
      this.falla(campo, `la coordenada [${lon}, ${lat}] queda fuera del mapa`)
    }
  }

  /** Controla que haya una calle a `radio` unidades o menos. */
  alcanzable(campo: string, red: Red, radio: number) {
    const valor = this.valor(campo)
    if (!esPosicion(valor)) return
    const punto = proyectar(valor)
    const lejos = distancia(punto, puntoMasCercano(red, punto))
    if (lejos <= radio) return
    this.falla(
      campo,
      `no se puede llegar caminando: la calle más cercana está a ${Math.round(lejos)} unidades y el máximo es ${radio}`,
    )
  }
}

const esTexto = (valor: unknown) => typeof valor === 'string' && valor.trim() !== ''
const esPosicion = (valor: unknown): valor is Posicion =>
  esObjeto(valor) && Number.isFinite(valor.lon) && Number.isFinite(valor.lat)
const esCoordenada = (valor: unknown) =>
  Array.isArray(valor) && valor.length === 2 && valor.every(Number.isFinite)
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

/** Anota los problemas del mapa y devuelve la red de calles si se la pudo armar. */
function revisarMapa(datos: unknown, errores: string[]): Red | null {
  const archivo = 'contenido/mapa.json'
  if (!esObjeto(datos)) {
    errores.push(`${archivo}: tiene que ser un objeto`)
    return null
  }
  const antes = errores.length
  const r = new Revisor(datos, archivo, errores)
  r.texto('creditos', 'plaza.nombre')
  r.posicionEnElMundo('inicio')
  r.coordenadas('plaza.esquinas', 3)
  r.coordenadas('casas', 0, MARGEN_DEL_MUNDO)
  revisarFichas(datos.rotulos, `${archivo}, rotulos`, errores, [], (rotulo) => {
    rotulo.texto('texto')
    rotulo.unoDe('tipo', TIPOS_DE_ROTULO)
    rotulo.posicionEnElMundo('posicion')
    rotulo.numeros('giro')
  })
  const rio = Array.isArray(datos.rio) ? datos.rio.map((puntos: unknown) => ({ puntos })) : null
  revisarFichas(rio, `${archivo}, rio`, errores, [], (brazo) => {
    brazo.coordenadas('puntos', 2, MARGEN_DEL_MUNDO)
  })
  revisarFichas(datos.calles, `${archivo}, calles`, errores, [], (calle) => {
    calle.unoDe('clase', CLASES_DE_CALLE)
    calle.coordenadas('puntos', 2, MARGEN_DEL_MUNDO)
  })
  if (errores.length > antes) return null

  const { calles } = datos as unknown as Mapa
  const red = crearRed(calles)
  const [principal] = partesSueltas(red)
  const sueltas = calles.flatMap(({ puntos: [inicio] }, indice) => {
    if (!inicio) return []
    const { x, y } = proyectar({ lon: inicio[0], lat: inicio[1] })
    const unida = [...(principal ?? [])].some((nodo) => nodo.x === x && nodo.y === y)
    return unida ? [] : [indice + 1]
  })
  for (const numero of sueltas) {
    errores.push(`${archivo}, calles, ficha ${numero}: está suelta, no comparte ningún vértice con el resto`)
  }
  return sueltas.length > 0 ? null : redCaminable(red)
}

/** Devuelve el mapa con tipos, o lanza un `ErrorDeContenido` con todos los problemas juntos. */
export function validarMapa(datos: unknown): Mapa {
  const errores: string[] = []
  revisarMapa(datos, errores)
  if (errores.length > 0) throw new ErrorDeContenido(errores)
  return datos as Mapa
}

/** Devuelve el contenido con tipos, o lanza un `ErrorDeContenido` con todos los problemas juntos. */
export function validarContenido(fuentes: Fuentes): Contenido {
  const { lugares, vecinos, textos, mapa, fotos, dibujos, adornos } = fuentes
  const errores: string[] = []
  const red = mapa === undefined ? null : revisarMapa(mapa, errores)

  revisarFichas(lugares, 'contenido/lugares.json', errores, ['id', 'orden'], (r) => {
    r.id()
    r.entero('orden')
    r.texto('nombre', 'pista', 'pieDeFoto', 'relato')
    r.posicionEnElMundo('posicion')
    r.posicionEnElMundo('llegada')
    if (red) r.alcanzable('llegada', red, RADIO_DE_LLEGADA)
    r.unoDe('momento', MOMENTOS)
    r.texto('toma.hora', 'toma.lente', 'toma.apertura', 'toma.velocidad', 'toma.iso')
    r.foto('foto', fotos)
    r.foto('fotoDanada', fotos)
    r.enlace('enlace')
    r.dibujo(dibujos)
    r.numeros('dibujo.rotuloY')
    r.paisaje(fuentes)
    r.adornos(adornos)
  })

  const ids = new Set(
    Array.isArray(lugares) ? lugares.map((l: unknown) => (esObjeto(l) ? l.id : undefined)) : [],
  )
  revisarFichas(vecinos, 'contenido/vecinos.json', errores, ['id'], (r) => {
    r.id()
    r.texto('nombre')
    r.posicionEnElMundo('posicion')
    if (red) r.alcanzable('posicion', red, RADIO_DE_SALUDO)
    r.dibujo(dibujos)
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

  for (const apariencia of APARIENCIAS) {
    const archivo = archivoDelPersonaje(apariencia)
    if (dibujos && !dibujos.includes(archivo)) {
      errores.push(`public/dibujos: falta "${archivo}", la hoja del personaje`)
    }
  }

  for (const adorno of ADORNOS_GENERALES) {
    if (adornos && !adornos.includes(adorno)) {
      errores.push(`public/adornos: falta "${adorno}", que acompaña a las fotos sin encontrar`)
    }
  }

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
