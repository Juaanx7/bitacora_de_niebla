import { Application, Container, Sprite, type Texture } from 'pixi.js'
import { mapa } from '../contenido/mapa.ts'
import { archivoDelPersonaje, type Dibujo, type Lugar, type Vecino } from '../contenido/tipos.ts'
import type { Partida, Posicion } from '../reglas/index.ts'
import { Bruma } from './bruma.ts'
import {
  acercarEn,
  aMundo,
  centrarEn,
  CENTRO,
  escalaEntera,
  escalaNatural,
  limitarCentro,
  limitarEscala,
  limitesDeEscala,
  type Vista,
} from './camara.ts'
import { avanzar, pasoCerca, quieto, tomarRuta, type Caminante } from './caminata.ts'
import { ubicarCarteles } from './carteles.ts'
import {
  DETALLE_DE_DIBUJO,
  FiguraDelPersonaje,
  FiguraDeLugar,
  FiguraDeVecino,
  Huellas,
} from './figuras.ts'
import { cercaniaSegun, type Cercania } from './cercania.ts'
import { escucharGestos } from './gestos.ts'
import {
  CLARO_AL_CAMINAR,
  CLARO_DE_LUGAR,
  CLARO_INICIAL,
  RADIO_DE_LLEGADA,
  RADIO_DE_SALUDO,
  VELOCIDAD,
} from './medidas.ts'
import type { Medidor } from './medidor.ts'
import { celdasDelCirculo, centroDelDibujo, Mascara, pieDelDibujo, type Dibujado } from './niebla.ts'
import { centroDeLaPlaza, crearPaisaje, type Rectangulo } from './paisaje.ts'
import { crearPintor, PASTO } from './pintar.ts'
import { desproyectar, distancia, enElMundo, proyectar, type Punto } from './proyeccion.ts'
import {
  buscarCamino,
  crearRed,
  largoDeRuta,
  medirDesde,
  puntoMasCercano,
  redCaminable,
  rutaHaciaElCruce,
  type PuntoEnRed,
  type Ruta,
} from './red.ts'
import { Resolucion } from './resolucion.ts'
import { Suelo } from './suelo.ts'
import { cargarImagen, cargarLetra, pintarRotulo, subirTexturas } from './texturas.ts'

export type { Cercania } from './cercania.ts'

/** Lo que pasa en el mundo y le interesa al resto del juego. */
export type Suceso =
  /** Lo que conviene guardar: dónde está el personaje y qué se despejó desde el último aviso. */
  | { readonly tipo: 'avance'; readonly posicion: Posicion; readonly celdas: readonly number[] }
  | { readonly tipo: 'lugarEncontrado'; readonly lugar: string }
  /** El personaje se detuvo en un lugar que ya conocía. */
  | { readonly tipo: 'lugarVisitado'; readonly lugar: string }
  /** Cambió el aviso de la foto buscada, o la foto. */
  | { readonly tipo: 'cercania'; readonly lugar: string; readonly cercania: Cercania }
  /** Los lugares encontrados y sin revelar en los que está el personaje: del más cercano al más lejano. */
  | { readonly tipo: 'aca'; readonly lugares: readonly string[] }
  | { readonly tipo: 'vecinoCerca'; readonly vecino: string | null }
  | { readonly tipo: 'hablar'; readonly vecino: string }
  | { readonly tipo: 'sinCamino' }
  | { readonly tipo: 'vista'; readonly vista: EstadoDeLaVista }

export interface EstadoDeLaVista {
  readonly todo: boolean
  readonly puedeAcercar: boolean
  readonly puedeAlejar: boolean
}

export type Orden =
  /** Va hasta el próximo cruce por la calle que mejor sigue la dirección. */
  | { readonly tipo: 'caminarHacia'; readonly x: number; readonly y: number }
  | { readonly tipo: 'irAlLugar'; readonly lugar: string }
  | { readonly tipo: 'acercar' }
  | { readonly tipo: 'alejar' }
  | { readonly tipo: 'verTodo'; readonly todo: boolean }
  /** Cuánto tapa la bandeja en el borde de abajo, en puntos de pantalla. */
  | { readonly tipo: 'dejarLibre'; readonly abajo: number }
  | { readonly tipo: 'pausar'; readonly pausa: boolean }
  /** Avisa ya mismo lo que falta guardar. */
  | { readonly tipo: 'guardar' }

export interface Mundo {
  actualizar(partida: Partida): void
  ordenar(orden: Orden): void
  destruir(): void
}

export interface Opciones {
  readonly contenedor: HTMLElement
  readonly lugares: readonly Lugar[]
  readonly vecinos: readonly Vecino[]
  /** Tiene que tener un personaje. */
  readonly partida: Partida
  /** Como en la orden `dejarLibre`. */
  readonly abajo: number
  readonly direccionDeDibujo: (archivo: string) => string
  readonly alOcurrir: (suceso: Suceso) => void
}

/** Cada cuánto se avisa lo que hay que guardar mientras se camina, en milisegundos. */
const ENTRE_AVISOS = 4000
/** Cuánto se camina entre un claro y el siguiente. */
const ENTRE_CLAROS = 16
const PASO_DE_ZOOM = 1.25

/** Es una sola para toda la visita: lo que se aprendió del dispositivo sirve si el mapa se vuelve a crear. */
const resolucion = new Resolucion()

/** Prepara el mapa dentro del contenedor. Falla si el dispositivo no lo puede mostrar. */
export async function crearMundo(opciones: Opciones): Promise<Mundo> {
  const { contenedor, lugares, vecinos, partida, direccionDeDibujo } = opciones
  if (!partida.personaje) throw new Error('El mundo necesita un personaje')

  const app = new Application()
  await app.init({
    preference: ['webgl'],
    width: Math.max(1, contenedor.clientWidth),
    height: Math.max(1, contenedor.clientHeight),
    resolution: resolucion.enUso(window.devicePixelRatio),
    autoDensity: true,
    background: PASTO,
    autoStart: false,
    // El suelo se sube una sola vez y su lienzo se reusa: no se puede descartar por falta de uso.
    gcActive: false,
    skipExtensionImports: true,
  })

  const cargar = ({ archivo }: Pick<Dibujo, 'archivo'>) => cargarImagen(direccionDeDibujo(archivo))
  try {
    const [hoja, deLugares, deVecinos] = await Promise.all([
      cargar({ archivo: archivoDelPersonaje(partida.personaje.apariencia) }),
      Promise.all(lugares.map(({ dibujo }) => cargar(dibujo))),
      Promise.all(vecinos.map(({ dibujo }) => cargar(dibujo))),
      cargarLetra(),
    ])
    const mundo = new MundoEnMarcha(app, opciones, { hoja, deLugares, deVecinos })
    try {
      await mundo.preparar()
    } catch (error) {
      mundo.destruir()
      throw error
    }
    return mundo
  } catch (error) {
    // Si el mundo llegó a armarse, ya se destruyó solo.
    if (app.renderer) app.destroy({ removeView: true, releaseGlobalResources: true })
    throw error
  }
}

interface Texturas {
  readonly hoja: Texture
  readonly deLugares: readonly Texture[]
  readonly deVecinos: readonly Texture[]
}

interface LugarMedido {
  readonly lugar: FiguraDeLugar
  readonly medir: (punto: PuntoEnRed) => number
  cercania: Cercania | null
}

class MundoEnMarcha implements Mundo {
  private readonly app: Application
  private readonly contenedor: HTMLElement
  private readonly alOcurrir: (suceso: Suceso) => void
  private readonly red = redCaminable(crearRed(mapa.calles))
  private readonly mascara = new Mascara()

  private readonly escena = new Container({ isRenderGroup: true })
  private readonly suelo: Suelo
  private readonly rotulos = new Container()
  private readonly huellas = new Huellas()
  private readonly bruma: Bruma
  private readonly capaDeCarteles = new Container()
  private readonly lugares: readonly FiguraDeLugar[]
  private readonly vecinos: readonly FiguraDeVecino[]
  private readonly personaje: FiguraDelPersonaje

  private caminante: Caminante
  private vista: Vista
  private escalaMeta: number
  private verTodo = false
  private sigue = true

  private readonly celdasSinAvisar = new Set<number>()
  private posicionSinAvisar = false
  private desdeElAviso = 0
  private desdeElClaro = 0
  /** Los que todavía no se revelaron. */
  private sinRevelar: readonly LugarMedido[]
  private buscado: string | null = null
  /** Lo último que se avisó, para no repetirlo. */
  private avisado: { readonly cercania: string; readonly aca: string } = { cercania: '', aca: '' }
  private vecinoCerca: string | null = null
  private estadoDeLaVista = ''
  private reloj = 0

  private pausado = false
  private destruido = false
  /** El último tamaño pedido. El de PixiJS puede diferir en décimas, porque redondea a píxeles enteros. */
  private medida: { readonly ancho: number; readonly alto: number }
  private abajo: number
  private medidor: Medidor | null = null
  private readonly quietud = window.matchMedia('(prefers-reduced-motion: reduce)')
  private readonly observador: ResizeObserver
  private readonly control = new AbortController()
  private readonly dejarDeEscuchar: () => void

  constructor(app: Application, opciones: Opciones, texturas: Texturas) {
    const { contenedor, lugares, vecinos, partida, alOcurrir } = opciones
    this.app = app
    this.contenedor = contenedor
    this.alOcurrir = alOcurrir
    this.medida = { ancho: contenedor.clientWidth, alto: contenedor.clientHeight }
    this.abajo = opciones.abajo

    const { posicion } = partida
    const inicio = puntoMasCercano(this.red, proyectar(posicion ?? mapa.inicio))
    this.caminante = quieto(inicio)
    this.mascara.abrir(partida.despejado)
    this.posicionSinAvisar = posicion === null
    this.despejar(inicio, posicion ? CLARO_AL_CAMINAR : CLARO_INICIAL)
    this.mascara.mover(0, true)

    const llegadaDe = (p: Posicion) => puntoMasCercano(this.red, proyectar(p))
    this.lugares = lugares.map((lugar, i) => {
      const encontrado = partida.lugares[lugar.id] !== 'pendiente'
      const textura = enLista(texturas.deLugares, i)
      return new FiguraDeLugar(lugar, textura, pieDelDibujo(lugar), llegadaDe(lugar.llegada), encontrado)
    })
    this.sinRevelar = this.lugares.map((lugar) => ({ lugar, medir: medirDesde(lugar.llegada), cercania: null }))
    this.vecinos = vecinos.map((vecino, i) => {
      const hablado = partida.vecinosHablados.includes(vecino.id)
      const textura = enLista(texturas.deVecinos, i)
      return new FiguraDeVecino(vecino, textura, pieDelDibujo(vecino), llegadaDe(vecino.posicion), hablado)
    })
    this.personaje = new FiguraDelPersonaje(texturas.hoja)

    const dibujos = [
      ...lugares.map((lugar, i) => zonaDelDibujo(lugar, enLista(texturas.deLugares, i))),
      ...vecinos.map((vecino, i) => zonaDelDibujo(vecino, enLista(texturas.deVecinos, i))),
    ]
    const llegadas = [...this.lugares, ...this.vecinos].map(({ llegada }) => llegada)
    this.suelo = new Suelo(crearPintor(mapa, crearPaisaje(mapa, { dibujos, llegadas })), app.renderer)
    this.bruma = new Bruma(this.mascara)

    const figuras = new Container({ sortableChildren: true })
    figuras.addChild(...[...this.lugares, ...this.vecinos, this.personaje].map(({ cuerpo }) => cuerpo))
    this.capaDeCarteles.addChild(...this.lugares.map(({ cartel }) => cartel))
    this.ponerRotulos()
    this.escena.addChild(
      this.suelo.capa,
      this.rotulos,
      this.huellas.capa,
      figuras,
      this.bruma.malla,
      this.capaDeCarteles,
    )
    app.stage.addChild(this.escena)

    this.escalaMeta = limitarEscala(escalaNatural(this.pantalla), this.pantalla)
    this.vista = centrarEn(this.foco(), this.escalaMeta, this.pantalla)

    const { canvas } = app
    this.dejarDeEscuchar = escucharGestos(canvas, {
      tocar: (punto) => {
        this.tocar(aMundo(punto, this.vista, this.pantalla))
      },
      arrastrar: (dx, dy) => {
        this.arrastrar(dx, dy)
      },
      acercar: (factor, centro) => {
        this.cambiarEscala(factor, centro)
      },
    })
    this.observador = new ResizeObserver(() => {
      this.cambiarTamano()
    })
    this.observador.observe(contenedor)
    const { signal } = this.control
    document.addEventListener(
      'visibilitychange',
      () => {
        this.ajustarPausa()
      },
      { signal },
    )
    // Si la placa de video pierde lo que tenía, hay que subir todo otra vez.
    canvas.addEventListener('webglcontextrestored', () => void this.llenarLaPlaca(), { signal })
  }

  /** Sube todas las texturas de una vez: hacerlo cuando algo aparece entre la niebla traba la caminata. */
  private async llenarLaPlaca() {
    subirTexturas(this.app.renderer, this.escena, [this.huellas.textura])
    await this.suelo.preparar()
  }

  async preparar() {
    await this.llenarLaPlaca()
    if (new URLSearchParams(window.location.search).has('medir')) {
      const { Medidor } = await import('./medidor.ts')
      if (!this.destruido) this.medidor = new Medidor(this.contenedor)
    }
    if (this.destruido) return
    this.app.ticker.add(({ deltaMS, elapsedMS }) => {
      this.cuidarLaFluidez(elapsedMS)
      this.cuadro(deltaMS)
    })
    this.cuadro(0)
    this.app.render()
    this.contenedor.append(this.app.canvas)
    this.ajustarPausa()
    this.avisarAvance()
    this.mirarAlrededor([this.caminante.punto])
  }

  actualizar(partida: Partida) {
    for (const lugar of this.lugares) {
      if (partida.lugares[lugar.id] !== 'pendiente') lugar.encontrado = true
    }
    for (const vecino of this.vecinos) vecino.hablado = partida.vecinosHablados.includes(vecino.id)
    this.sinRevelar = this.sinRevelar.filter(({ lugar }) => partida.lugares[lugar.id] !== 'revelado')
    this.buscado = partida.buscado
    this.medirCercania()
  }

  ordenar(orden: Orden) {
    if (this.destruido) return
    switch (orden.tipo) {
      case 'caminarHacia':
        this.caminar(rutaHaciaElCruce(this.caminante.punto, orden))
        return
      case 'irAlLugar': {
        const lugar = this.lugares.find(({ id }) => id === orden.lugar)
        if (lugar) this.caminar(buscarCamino(this.caminante.punto, lugar.llegada))
        return
      }
      case 'acercar':
        this.cambiarEscala(PASO_DE_ZOOM)
        return
      case 'alejar':
        this.cambiarEscala(1 / PASO_DE_ZOOM)
        return
      case 'verTodo':
        this.verTodo = orden.todo
        this.sigue = true
        return
      case 'dejarLibre':
        this.abajo = orden.abajo
        return
      case 'pausar':
        this.pausado = orden.pausa
        this.ajustarPausa()
        return
      case 'guardar':
        this.avisarAvance()
    }
  }

  destruir() {
    if (this.destruido) return
    this.destruido = true
    this.control.abort()
    this.observador.disconnect()
    this.dejarDeEscuchar()
    this.app.stop()
    this.medidor?.destruir()
    this.suelo.destruir()
    this.bruma.destruir()
    this.huellas.destruir()
    this.personaje.destruir()
    for (const figura of [...this.lugares, ...this.vecinos]) figura.destruir()
    this.rotulos.destroy({ children: true, texture: true, textureSource: true })
    this.app.destroy({ removeView: true, releaseGlobalResources: true }, { children: true })
  }

  private get pantalla() {
    const { width, height } = this.app.screen
    return { ancho: width, alto: height, abajo: this.abajo }
  }

  /** Lo que la cámara mantiene en el centro: un poco más arriba que los pies. */
  private foco(): Punto {
    const { x, y } = this.caminante.punto
    return { x, y: y - 30 }
  }

  private ponerRotulos() {
    const poner = (textura: Texture, { x, y }: Punto, giro: number) => {
      const rotulo = new Sprite({ texture: textura, anchor: 0.5, rotation: giro })
      rotulo.position.set(x, y)
      this.rotulos.addChild(rotulo)
    }
    for (const { texto, tipo, posicion, giro } of mapa.rotulos) {
      poner(pintarRotulo(texto, tipo), proyectar(posicion), giro)
    }
    const plaza = centroDeLaPlaza(mapa)
    poner(pintarRotulo(mapa.plaza.nombre, 'plaza'), { x: plaza.x, y: plaza.y + 32 }, 0)
  }

  // Caminata

  private tocar(punto: Punto) {
    if (!enElMundo(punto)) {
      this.alOcurrir({ tipo: 'sinCamino' })
      return
    }
    const tamano = this.tamanoDeLasFiguras()
    const tocada = <T extends FiguraDeLugar | FiguraDeVecino>(figuras: readonly T[], alto: number, radio: number) =>
      figuras.find(
        ({ pie, visible }) =>
          visible && distancia(punto, { x: pie.x, y: pie.y - alto * tamano }) < radio * tamano,
      )
    const vecino = tocada(this.vecinos, 35, 42)
    if (vecino && vecino.id === this.vecinoCerca) {
      this.alOcurrir({ tipo: 'hablar', vecino: vecino.id })
      return
    }
    const figura = vecino ?? tocada(this.lugares, 30, 62)
    this.caminar(
      buscarCamino(this.caminante.punto, figura?.llegada ?? puntoMasCercano(this.red, punto)),
    )
  }

  private caminar(ruta: Ruta | null) {
    if (!ruta) {
      this.alOcurrir({ tipo: 'sinCamino' })
      return
    }
    this.caminante = tomarRuta(this.caminante, ruta)
    this.huellas.mostrar(this.caminante.punto, this.caminante.ruta)
    this.verTodo = false
    this.sigue = true
  }

  private darPaso(milisegundos: number) {
    if (this.caminante.ruta.length === 0) return
    const { caminante, huella } = avanzar(this.caminante, milisegundos * VELOCIDAD)
    this.caminante = caminante
    this.posicionSinAvisar = true
    this.desdeElClaro += largoDeRuta(huella[0] ?? caminante.punto, huella)
    const llego = caminante.ruta.length === 0
    if (llego || this.desdeElClaro >= ENTRE_CLAROS) {
      this.desdeElClaro = 0
      this.despejar(caminante.punto, CLARO_AL_CAMINAR)
    }
    this.desdeElAviso += milisegundos
    if (llego || this.desdeElAviso >= ENTRE_AVISOS) this.avisarAvance()
    this.mirarAlrededor(huella)
    this.medirCercania()
  }

  /**
   * Avisa si cambió la cercanía de la foto buscada o en qué lugares se puede sacar la foto. Las dos
   * cosas salen de la misma medida. Se llama en cada paso, así que tiene que costar poco.
   */
  private medirCercania() {
    const { punto } = this.caminante
    const aca: { readonly id: string; readonly recta: number }[] = []
    let deLaBuscada: Cercania | null = null
    for (const medido of this.sinRevelar) {
      const { lugar, medir } = medido
      const recta = distancia(punto, lugar.llegada)
      medido.cercania = cercaniaSegun(
        { porCalle: medir(punto), recta, encontrado: lugar.encontrado },
        medido.cercania,
      )
      if (medido.cercania === 'aca') aca.push({ id: lugar.id, recta })
      if (lugar.id === this.buscado) deLaBuscada = medido.cercania
    }
    const lugares = aca.sort((a, b) => a.recta - b.recta).map(({ id }) => id)
    const anterior = this.avisado
    this.avisado = { cercania: `${this.buscado ?? ''} ${deLaBuscada ?? ''}`, aca: lugares.join(' ') }
    if (this.buscado && deLaBuscada && this.avisado.cercania !== anterior.cercania) {
      this.alOcurrir({ tipo: 'cercania', lugar: this.buscado, cercania: deLaBuscada })
    }
    if (this.avisado.aca !== anterior.aca) this.alOcurrir({ tipo: 'aca', lugares })
  }

  /** Encuentra los lugares por los que se pasó y avisa si hay un vecino a mano. */
  private mirarAlrededor(huella: readonly Punto[]) {
    const { punto, ruta } = this.caminante
    for (const lugar of this.lugares) {
      if (!pasoCerca(huella, lugar.llegada, RADIO_DE_LLEGADA)) continue
      if (!lugar.encontrado) {
        lugar.destacar()
        this.despejar(centroDelDibujo(lugar.origen), CLARO_DE_LUGAR)
        this.avisarAvance()
        this.alOcurrir({ tipo: 'lugarEncontrado', lugar: lugar.id })
      } else if (ruta.length === 0 && huella.length > 1) {
        this.alOcurrir({ tipo: 'lugarVisitado', lugar: lugar.id })
      }
    }
    let cerca: string | null = null
    let menor = RADIO_DE_SALUDO
    for (const { id, llegada } of this.vecinos) {
      const d = distancia(punto, llegada)
      if (d <= menor) [cerca, menor] = [id, d]
    }
    if (cerca === this.vecinoCerca) return
    this.vecinoCerca = cerca
    this.alOcurrir({ tipo: 'vecinoCerca', vecino: cerca })
  }

  // Niebla y guardado

  private despejar({ x, y }: Punto, radio: number) {
    const nuevas = this.mascara.abrir(celdasDelCirculo({ x, y: y - 25 }, radio))
    for (const celda of nuevas) this.celdasSinAvisar.add(celda)
  }

  private avisarAvance() {
    this.desdeElAviso = 0
    if (!this.posicionSinAvisar && this.celdasSinAvisar.size === 0) return
    const celdas = [...this.celdasSinAvisar]
    this.celdasSinAvisar.clear()
    this.posicionSinAvisar = false
    this.alOcurrir({ tipo: 'avance', posicion: desproyectar(this.caminante.punto), celdas })
  }

  // Cámara

  private arrastrar(dx: number, dy: number) {
    if (this.verTodo) return
    this.sigue = false
    const { x, y, escala } = this.vista
    this.vista = limitarCentro({ x: x - dx / escala, y: y - dy / escala, escala }, this.pantalla)
  }

  private cambiarEscala(factor: number, centro?: Punto) {
    if (this.verTodo) {
      // Desde la vista completa solo se puede acercar, y eso vuelve al personaje.
      if (factor > 1) this.verTodo = false
      return
    }
    this.escalaMeta = limitarEscala(this.escalaMeta * factor, this.pantalla)
    if (this.sigue || !centro) return
    this.vista = acercarEn(centro, this.escalaMeta, this.vista, this.pantalla)
  }

  private moverCamara(milisegundos: number) {
    const quieta = this.quietud.matches || milisegundos === 0
    const acercarse = (velocidad: number) => (quieta ? 1 : 1 - Math.exp(-milisegundos * velocidad))
    const meta = this.verTodo ? escalaEntera(this.pantalla) : this.escalaMeta
    const parte = acercarse(0.009)
    let { x, y, escala } = this.vista
    escala = Math.abs(meta - escala) < 0.0005 ? meta : escala * (meta / escala) ** parte
    if (this.sigue) {
      const destino = this.verTodo
        ? centrarEn(CENTRO, escala, this.pantalla)
        : centrarEn(this.foco(), Math.max(escala, 0.01), this.pantalla)
      const arrimo = acercarse(this.verTodo ? 0.009 : 0.0057)
      x += (destino.x - x) * arrimo
      y += (destino.y - y) * arrimo
    }
    this.vista = limitarCentro({ x, y, escala }, this.pantalla)
    const { ancho, alto } = this.pantalla
    this.escena.scale.set(this.vista.escala)
    this.escena.position.set(ancho / 2 - this.vista.x * escala, alto / 2 - this.vista.y * escala)
    this.avisarVista()
  }

  private avisarVista() {
    const { minima, maxima } = limitesDeEscala(this.pantalla)
    const vista = {
      todo: this.verTodo,
      puedeAcercar: this.verTodo || this.escalaMeta < maxima - 0.001,
      puedeAlejar: !this.verTodo && this.escalaMeta > minima + 0.001,
    }
    const clave = JSON.stringify(vista)
    if (clave === this.estadoDeLaVista) return
    this.estadoDeLaVista = clave
    this.alOcurrir({ tipo: 'vista', vista })
  }

  private cambiarTamano() {
    const { clientWidth: ancho, clientHeight: alto } = this.contenedor
    // Mientras el mapa está escondido mide cero.
    if (ancho === 0 || alto === 0) return
    if (ancho === this.medida.ancho && alto === this.medida.alto) return
    this.medida = { ancho, alto }
    this.ajustarLienzo()
    this.escalaMeta = limitarEscala(this.escalaMeta, this.pantalla)
    this.vista = { ...this.vista, escala: this.verTodo ? escalaEntera(this.pantalla) : this.escalaMeta }
    this.cuadro(0)
    this.app.render()
  }

  private ajustarLienzo() {
    const { ancho, alto } = this.medida
    this.app.renderer.resize(ancho, alto, resolucion.enUso(window.devicePixelRatio))
    resolucion.interrumpir()
  }

  // Cuadro a cuadro

  /** Mira cuánto tardó el último cuadro y, si al caminar no alcanza, baja la resolución. */
  private cuidarLaFluidez(milisegundos: number) {
    this.medidor?.anotar(milisegundos, this.app.renderer.resolution)
    if (this.caminante.ruta.length === 0) return
    if (resolucion.anotar(milisegundos, window.devicePixelRatio)) this.ajustarLienzo()
  }

  private ajustarPausa() {
    resolucion.interrumpir()
    this.medidor?.interrumpir()
    if (this.pausado || document.hidden) this.app.stop()
    else this.app.start()
  }

  /** Alejado, todo se agranda un poco para que se siga reconociendo. */
  private tamanoDeLasFiguras() {
    return Math.max(1, Math.min(2.2, 0.3 / this.vista.escala))
  }

  private cuadro(milisegundos: number) {
    const quieta = this.quietud.matches
    this.reloj += quieta ? 0 : milisegundos
    this.darPaso(milisegundos)
    this.moverCamara(milisegundos)
    if (this.mascara.mover(milisegundos, quieta)) this.bruma.actualizar()

    const { escala } = this.vista
    const entera = escalaEntera(this.pantalla)
    const minima = limitesDeEscala(this.pantalla).minima
    this.bruma.mover(this.reloj, Math.max(0, Math.min(1, (minima - escala) / ((minima - entera) * 0.6))))

    const tamano = this.tamanoDeLasFiguras()
    for (const lugar of this.lugares) {
      const claridad = this.mascara.en({ x: lugar.pie.x, y: lugar.pie.y - 30 })
      lugar.mover(milisegundos, claridad, tamano, this.verTodo, quieta)
    }
    for (const vecino of this.vecinos) {
      vecino.mover(this.reloj, this.mascara.en({ x: vecino.pie.x, y: vecino.pie.y - 30 }), tamano, quieta)
    }
    const { punto, mirada, ruta } = this.caminante
    const agrandado = Math.max(1, Math.min(3, 0.42 / escala))
    this.personaje.mover(milisegundos, punto, mirada, ruta.length > 0, agrandado)
    this.huellas.avanzar(largoDeRuta(punto, ruta), Math.max(1, 0.5 / escala))
    this.rotulos.visible = escala > 0.2
    ubicarCarteles(this.lugares, escala, tamano)
  }
}

function enLista<T>(lista: readonly T[], indice: number): T {
  const valor = lista[indice]
  if (valor === undefined) throw new Error('Falta la textura de un dibujo')
  return valor
}

function zonaDelDibujo(ficha: Dibujado, textura: Texture): Rectangulo {
  const pie = pieDelDibujo(ficha)
  const { ancla } = ficha.dibujo
  const x0 = pie.x - ancla.x / DETALLE_DE_DIBUJO
  const y0 = pie.y - ancla.y / DETALLE_DE_DIBUJO
  return {
    x0,
    y0,
    x1: x0 + textura.width / DETALLE_DE_DIBUJO,
    y1: y0 + textura.height / DETALLE_DE_DIBUJO,
  }
}
