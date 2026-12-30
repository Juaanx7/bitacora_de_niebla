import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { leerFuentes } from '../herramientas/contenido'
import { validarContenido, validarMapa } from '../src/contenido/validar'
import { centrarEn, escalaNatural, limitarCentro, limitesDeEscala } from '../src/mundo/camara'
import { avanzar, pasoCerca, quieto, tomarRuta, type Caminante } from '../src/mundo/caminata'
import { cercaniaSegun, type Cercania } from '../src/mundo/cercania'
import { ANCHO_DE_CALLE, ANCHO_DEL_RIO, RADIO_DE_LLEGADA, RADIO_DE_SALUDO } from '../src/mundo/medidas'
import {
  celdasDelCirculo,
  COLUMNAS,
  FILAS,
  Mascara,
  pieDelDibujo,
  type Dibujado,
} from '../src/mundo/niebla'
import { crearPaisaje, pisa, silueta } from '../src/mundo/paisaje'
import { ALTO, ANCHO, desproyectar, distancia, proyectar, type Punto } from '../src/mundo/proyeccion'
import {
  buscarCamino,
  crearRed,
  enTramo,
  largoDeRuta,
  medirDesde,
  partesSueltas,
  puntoMasCercano,
  redCaminable,
  rutaHaciaElCruce,
} from '../src/mundo/red'
import { Resolucion } from '../src/mundo/resolucion'
import { celdaDe } from '../src/reglas'

const fuentes = leerFuentes(process.cwd())
const { lugares, vecinos } = validarContenido(fuentes)
const mapa = validarMapa(fuentes.mapa)
const red = redCaminable(crearRed(mapa.calles))
const inicio = puntoMasCercano(red, proyectar(mapa.inicio))

/** Red de juguete armada con puntos de mapa. */
const redDe = (...calles: [x: number, y: number][][]) =>
  crearRed(
    calles.map((puntos) => ({
      puntos: puntos.map(([x, y]) => {
        const { lon, lat } = desproyectar({ x, y })
        return [lon, lat] as const
      }),
    })),
  )
const redondo = ({ x, y }: Punto) => ({ x: Math.round(x), y: Math.round(y) })

/** El cálculo de referencia: rehace toda la máscara cada vez, sin guardar nada. */
class MascaraEntera {
  readonly valores = new Uint8Array(COLUMNAS * FILAS)
  readonly actuales = new Float32Array(COLUMNAS * FILAS)
  metas = new Float32Array(COLUMNAS * FILAS)
  private readonly despejadas = new Set<number>()
  private readonly celdas = Array.from({ length: COLUMNAS * FILAS }, (_, i) =>
    celdaDe(desproyectar({ x: ((i % COLUMNAS) + 0.5) * 20, y: (Math.floor(i / COLUMNAS) + 0.5) * 20 })),
  )
  private quieta = true

  abrir(celdas: readonly number[]) {
    const nuevas = celdas.filter((celda) => !this.despejadas.has(celda))
    if (nuevas.length === 0) return nuevas
    for (const celda of nuevas) this.despejadas.add(celda)
    let metas = Float32Array.from(this.celdas, (celda) => (this.despejadas.has(celda ?? -1) ? 255 : 0))
    for (let i = 0; i < 3; i++) metas = this.desenfocar(this.desenfocar(metas, 1, 0), 0, 1)
    this.metas = metas
    this.quieta = false
    return nuevas
  }

  mover(milisegundos: number, deUnaVez: boolean) {
    if (this.quieta) return false
    const parte = deUnaVez ? 1 : 1 - Math.exp(-milisegundos / 260)
    this.quieta = true
    this.metas.forEach((meta, i) => {
      const actual = this.actuales[i] ?? 0
      const nuevo = Math.abs(meta - actual) < 0.5 ? meta : actual + (meta - actual) * parte
      this.actuales[i] = this.valores[i] = nuevo
      if (nuevo !== meta) this.quieta = false
    })
    return true
  }

  private desenfocar(origen: Float32Array, dx: number, dy: number) {
    const acotar = (valor: number, total: number) => Math.max(0, Math.min(total - 1, valor))
    return origen.map((_, i) => {
      let suma = 0
      for (let k = -2; k <= 2; k++) {
        const x = acotar((i % COLUMNAS) + k * dx, COLUMNAS)
        const y = acotar(Math.floor(i / COLUMNAS) + k * dy, FILAS)
        suma += origen[y * COLUMNAS + x] ?? 0
      }
      return suma / 5
    })
  }
}

function caminarHastaElFinal(caminante: Caminante, paso = 5) {
  const huella: Punto[] = [caminante.punto]
  let actual = caminante
  while (actual.ruta.length > 0) {
    const avance = avanzar(actual, paso)
    huella.push(...avance.huella.slice(1))
    actual = avance.caminante
  }
  return { final: actual, huella }
}

it('la proyección va y vuelve sin perder el lugar', () => {
  for (const { posicion } of [...lugares, ...vecinos]) {
    const vuelta = desproyectar(proyectar(posicion))
    expect(vuelta.lon).toBeCloseTo(posicion.lon, 9)
    expect(vuelta.lat).toBeCloseTo(posicion.lat, 9)
  }
})

describe('red de calles', () => {
  it('la parte por la que se camina es una sola y no sale del mundo', () => {
    expect(partesSueltas(red)).toHaveLength(1)
    for (const { x, y } of red.nodos) {
      expect(x >= 0 && x <= ANCHO && y >= 0 && y <= ALTO).toBe(true)
    }
  })

  it.each(lugares.map((l) => [l.id, l.llegada, RADIO_DE_LLEGADA] as const))(
    'desde el inicio se llega caminando al lugar %s',
    (_, llegada, radio) => {
      const meta = puntoMasCercano(red, proyectar(llegada))
      const ruta = buscarCamino(inicio, meta)
      if (!ruta) throw new Error('no hay camino')
      const { final } = caminarHastaElFinal(tomarRuta(quieto(inicio), ruta))
      expect(distancia(final.punto, proyectar(llegada))).toBeLessThanOrEqual(radio)
    },
  )

  it.each(vecinos.map((v) => [v.id, v.posicion] as const))(
    'desde el inicio se llega caminando al vecino %s',
    (_, posicion) => {
      const meta = puntoMasCercano(red, proyectar(posicion))
      expect(buscarCamino(inicio, meta)).not.toBeNull()
      expect(distancia(meta, proyectar(posicion))).toBeLessThanOrEqual(RADIO_DE_SALUDO)
    },
  )

  it('el punto más cercano puede caer en medio de una cuadra larga', () => {
    const cuadra = redDe([[1000, 1000], [1400, 1000]])
    expect(redondo(puntoMasCercano(cuadra, { x: 1130, y: 1050 }))).toEqual({ x: 1130, y: 1000 })
  })

  it('elige el camino más corto, no el de menos vértices', () => {
    const vuelta = redDe(
      [[1000, 1000], [1000, 1400], [1200, 1400], [1200, 1000]],
      [[1000, 1000], [1050, 1010], [1100, 1000], [1150, 1010], [1200, 1000]],
    )
    const desde = puntoMasCercano(vuelta, { x: 1000, y: 1040 })
    const ruta = buscarCamino(desde, puntoMasCercano(vuelta, { x: 1200, y: 1040 }))
    if (!ruta) throw new Error('no hay camino')
    expect(largoDeRuta(desde, ruta)).toBeCloseTo(80 + 4 * Math.hypot(50, 10), 3)
  })

  it('no hay camino entre dos calles que no se tocan', () => {
    const sueltas = redDe([[1000, 1000], [1100, 1000]], [[1000, 1200], [1100, 1200]])
    const [a, b] = sueltas.tramos
    if (!a || !b) throw new Error('faltan tramos')
    expect(buscarCamino(enTramo(a, 0.5), enTramo(b, 0.5))).toBeNull()
  })
})

describe('cercanía', () => {
  it.each(lugares.map((l) => [l.id, l.llegada] as const))(
    'la distancia hasta %s es el largo del camino más corto, desde cualquier calle',
    (_, llegada) => {
      const meta = puntoMasCercano(red, proyectar(llegada))
      const medir = medirDesde(meta)
      const otros = red.tramos.filter((__, i) => i % 40 === 0).map((tramo) => enTramo(tramo, 0.3))
      for (const punto of [inicio, meta, enTramo(meta.tramo, 0.1), ...otros]) {
        const ruta = buscarCamino(punto, meta)
        if (!ruta) throw new Error('no hay camino')
        expect(medir(punto)).toBeCloseTo(largoDeRuta(punto, ruta), 6)
      }
    },
  )

  const recorrer = (encontrado: boolean, distancias: number[]) => {
    const avisos: Cercania[] = []
    let anterior: Cercania | null = null
    for (const porCalle of distancias) {
      const aviso = cercaniaSegun({ porCalle, recta: porCalle, encontrado }, anterior)
      if (aviso !== anterior) avisos.push(aviso)
      anterior = aviso
    }
    return avisos
  }

  it('avisa según la distancia y si el lugar ya se encontró', () => {
    expect(recorrer(false, [900, 501, 499, 181, 179, 20])).toEqual(['lejos', 'cerca', 'muyCerca'])
    expect(recorrer(false, [20, 200, 220, 520, 540])).toEqual(['muyCerca', 'cerca', 'lejos'])
    expect(recorrer(true, [900, 81, 79, 0, 100, 120])).toEqual(['conocido', 'aca', 'conocido'])
  })

  it.each([
    [500, false, ['lejos', 'cerca']],
    [180, false, ['cerca', 'muyCerca']],
    [80, true, ['conocido', 'aca']],
  ])('al ir y volver por el límite de %i no parpadea', (limite, encontrado, esperado) => {
    const vaiven = Array.from({ length: 40 }, (_, i) => limite + 12 * Math.cos(i))
    expect(recorrer(encontrado, vaiven)).toEqual(esperado)
  })

  it('donde un lugar se encuentra, siempre es acá', () => {
    for (const { llegada } of lugares) {
      const meta = puntoMasCercano(red, proyectar(llegada))
      const medir = medirDesde(meta)
      for (const tramo of red.tramos) {
        for (const parte of [0, 0.25, 0.5, 0.75, 1]) {
          const punto = enTramo(tramo, parte)
          const recta = distancia(punto, meta)
          if (recta > RADIO_DE_LLEGADA) continue
          expect(cercaniaSegun({ porCalle: medir(punto), recta, encontrado: true }, null)).toBe('aca')
        }
      }
    }
  })
})

describe('caminata', () => {
  it('cambiar de destino a mitad de cuadra no produce saltos ni vuelve atrás', () => {
    const metas = [...lugares.map((l) => l.llegada), ...vecinos.map((v) => v.posicion)].map((p) =>
      puntoMasCercano(red, proyectar(p)),
    )
    let caminante = quieto(inicio)
    const paso = 11
    for (let vuelta = 0; vuelta < 60; vuelta++) {
      const meta = metas[(vuelta * 5) % metas.length]
      if (!meta) throw new Error('falta la meta')
      const antes = caminante.punto
      const ruta = buscarCamino(antes, meta)
      if (!ruta) throw new Error('no hay camino')
      caminante = tomarRuta(caminante, ruta)
      expect(caminante.punto).toBe(antes)
      let falta = largoDeRuta(antes, ruta)
      for (let i = 0; i < 9 + (vuelta % 7) && caminante.ruta.length > 0; i++) {
        const { caminante: siguiente } = avanzar(caminante, paso)
        expect(distancia(caminante.punto, siguiente.punto)).toBeLessThanOrEqual(paso + 1e-6)
        // Lo que falta baja exactamente lo que se caminó: nunca se aleja del destino.
        const ahora = largoDeRuta(siguiente.punto, siguiente.ruta)
        expect(ahora).toBeCloseTo(Math.max(0, falta - paso), 5)
        expect(distancia(siguiente.punto, puntoMasCercano(red, siguiente.punto))).toBeLessThan(1e-6)
        caminante = siguiente
        falta = ahora
      }
    }
  })

  it('un paso muy largo no saltea un lugar por el que se pasó', () => {
    const calle = redDe([[1000, 1000], [2000, 1000]])
    const ruta = buscarCamino(
      puntoMasCercano(calle, { x: 1000, y: 1000 }),
      puntoMasCercano(calle, { x: 2000, y: 1000 }),
    )
    const { huella } = avanzar(tomarRuta(quieto(puntoMasCercano(calle, { x: 1000, y: 1000 })), ruta ?? []), 900)
    expect(pasoCerca(huella, { x: 1500, y: 1039 }, RADIO_DE_LLEGADA)).toBe(true)
    expect(pasoCerca(huella, { x: 1500, y: 1042 }, RADIO_DE_LLEGADA)).toBe(false)
  })

  it('mira hacia donde camina', () => {
    const cruz = redDe([[1000, 1000], [1200, 1000]], [[1200, 1000], [1200, 1200]])
    const desde = puntoMasCercano(cruz, { x: 1000, y: 1000 })
    const ruta = buscarCamino(desde, puntoMasCercano(cruz, { x: 1200, y: 1200 })) ?? []
    const enCamino = avanzar(tomarRuta(quieto(desde), ruta), 50).caminante
    expect(enCamino.mirada).toBe('derecha')
    expect(avanzar(enCamino, 200).caminante.mirada).toBe('frente')
  })
})

describe('caminar con las flechas', () => {
  const cruz = redDe(
    [[1000, 1000], [1200, 1000], [1300, 1020], [1400, 1000]],
    [[1200, 800], [1200, 1000], [1200, 1200]],
    [[1400, 900], [1400, 1000], [1400, 1100]],
  )
  const desde = puntoMasCercano(cruz, { x: 1200, y: 1000 })
  const final = (x: number, y: number) => {
    const ultimo = rutaHaciaElCruce(desde, { x, y })?.at(-1)
    return ultimo ? redondo(ultimo) : null
  }

  it('llega hasta el próximo cruce, sin frenar en las curvas', () => {
    expect(final(1, 0)).toEqual({ x: 1400, y: 1000 })
    expect(final(-1, 0)).toEqual({ x: 1000, y: 1000 })
    expect(final(0, -1)).toEqual({ x: 1200, y: 800 })
  })

  it('no inventa una calle donde no hay', () => {
    const esquina = redDe([[1000, 1000], [1200, 1000]])
    const punta = puntoMasCercano(esquina, { x: 1200, y: 1000 })
    expect(rutaHaciaElCruce(punta, { x: 1, y: 0 })).toBeNull()
    expect(rutaHaciaElCruce(punta, { x: 0, y: 1 })).toBeNull()
  })

  it('toma la calle que sale del cruce de al lado', () => {
    const corrida = redDe(
      [[1200, 800], [1200, 1000], [1200, 1012], [1200, 1200]],
      [[1000, 1000], [1200, 1000]],
      [[1200, 1012], [1400, 1012]],
    )
    const cruce = puntoMasCercano(corrida, { x: 1200, y: 1000 })
    const derecha = rutaHaciaElCruce(cruce, { x: 1, y: 0 })
    expect(derecha?.map(redondo)).toEqual([{ x: 1200, y: 1012 }, { x: 1400, y: 1012 }])
    expect(rutaHaciaElCruce(cruce, { x: 0, y: 1 })?.map(redondo).at(-1)).toEqual({ x: 1200, y: 1200 })
  })

  it('con las flechas se llega a todos los lugares y vecinos', () => {
    const faltan = new Map<string, { punto: Punto; radio: number }>([
      ...lugares.map(({ id, llegada }) => [id, { punto: proyectar(llegada), radio: RADIO_DE_LLEGADA }] as const),
      ...vecinos.map(({ id, posicion }) => [id, { punto: proyectar(posicion), radio: RADIO_DE_SALUDO }] as const),
    ])
    const vistos = new Set<string>()
    const cruces = [inicio]
    for (const cruce of cruces) {
      for (const [x, y] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
        const ruta = rutaHaciaElCruce(cruce, { x, y })
        const fin = ruta?.at(-1)
        if (!ruta || !fin) continue
        for (const [id, { punto, radio }] of faltan) {
          if (pasoCerca([cruce, ...ruta], punto, radio)) faltan.delete(id)
        }
        const clave = `${fin.x.toFixed(1)},${fin.y.toFixed(1)}`
        if (vistos.has(clave)) continue
        vistos.add(clave)
        cruces.push(fin)
      }
    }
    expect([...faltan.keys()]).toEqual([])
  })

  it('no se mete en un resto de sendero que termina enseguida', () => {
    const conResto = redDe([[1000, 1000], [1200, 1000]], [[1200, 1000], [1213, 1000]], [[1200, 1000], [1200, 800]])
    const esquina = puntoMasCercano(conResto, { x: 1200, y: 1000 })
    expect(rutaHaciaElCruce(esquina, { x: 1, y: 0 })).toBeNull()
    const punta = puntoMasCercano(conResto, { x: 1213, y: 1000 })
    expect(rutaHaciaElCruce(punta, { x: -1, y: 0 })).not.toBeNull()
  })
})

describe('niebla', () => {
  it('despeja un círculo de celdas sin repetir', () => {
    const centro = proyectar(mapa.inicio)
    const celdas = celdasDelCirculo(centro, 200)
    expect(new Set(celdas).size).toBe(celdas.length)
    expect(celdas).toContain(celdaDe(mapa.inicio))
    expect(celdas).not.toContain(celdaDe(desproyectar({ x: centro.x + 260, y: centro.y })))
  })

  it('la máscara abre lo despejado con un borde suave', () => {
    const mascara = new Mascara()
    const centro = { x: 1400, y: 1200 }
    mascara.abrir(celdasDelCirculo(centro, 250))
    expect(mascara.mover(0, true)).toBe(true)
    expect(mascara.en(centro)).toBe(1)
    expect(mascara.en({ x: 1900, y: 1200 })).toBe(0)
    const borde = mascara.en({ x: 1650, y: 1200 })
    expect(borde).toBeGreaterThan(0.2)
    expect(borde).toBeLessThan(0.8)
    expect(mascara.mover(16, false)).toBe(false)
  })

  it('recalcular solo lo que cambia da exactamente lo mismo que recalcular todo', () => {
    const mascara = new Mascara()
    const entera = new MascaraEntera()
    // Byte por byte: con miles de valores, `toEqual` tarda demasiado.
    const iguales = (a: ArrayBufferView, b: ArrayBufferView) =>
      Buffer.from(a.buffer).equals(Buffer.from(b.buffer))
    const comparar = () => {
      expect(iguales(mascara['metas'], entera.metas)).toBe(true)
      expect(iguales(mascara['actuales'], entera.actuales)).toBe(true)
      expect(iguales(mascara.valores, entera.valores)).toBe(true)
    }
    const abrir = (punto: Punto, radio: number) => {
      const celdas = celdasDelCirculo(punto, radio)
      expect(mascara.abrir(celdas)).toEqual(entera.abrir(celdas))
    }
    const mover = (milisegundos: number, deUnaVez = false) => {
      expect(mascara.mover(milisegundos, deUnaVez)).toBe(entera.mover(milisegundos, deUnaVez))
    }

    // Como al empezar, y también contra los bordes y las esquinas del mundo.
    abrir(proyectar(mapa.inicio), 350)
    mover(0, true)
    comparar()
    for (const x of [0, ANCHO]) for (const y of [0, ALTO / 2, ALTO]) abrir({ x, y }, 150)
    mover(16)
    comparar()

    // Un paseo por todos los lugares, con cuadros parejos y otros lentos, sin esperar a que termine de abrirse.
    let caminante = quieto(inicio)
    let cuadro = 0
    for (const { llegada } of lugares) {
      const ruta = buscarCamino(caminante.punto, puntoMasCercano(red, proyectar(llegada)))
      caminante = tomarRuta(caminante, ruta ?? [])
      while (caminante.ruta.length > 0) {
        caminante = avanzar(caminante, 16).caminante
        abrir(caminante.punto, 235)
        for (let i = 0; i < 3; i++) mover(++cuadro % 40 === 0 ? 90 : 16.7)
        if (cuadro % 5 === 0) comparar()
      }
      abrir(caminante.punto, 350)
    }
    for (let i = 0; i < 200; i++) mover(16.7)
    comparar()
    expect(mascara.mover(16.7, false)).toBe(false)
  }, 30_000)
})

describe('resolución que se adapta', () => {
  /** Camina un rato con cuadros de una duración fija y devuelve cuántas veces cambió. */
  const caminar = (resolucion: Resolucion, duracion: number, segundos = 3, puntos = 3) => {
    let cambios = 0
    for (let t = 0; t < segundos * 1000; t += duracion) {
      if (resolucion.anotar(duracion, puntos)) cambios++
    }
    return cambios
  }

  it('baja de a un nivel mientras sirva, no pasa del mínimo y no vuelve a subir', () => {
    const resolucion = new Resolucion()
    expect(resolucion.enUso(3)).toBe(2)
    expect(caminar(resolucion, 16.7, 20)).toBe(0)
    expect(caminar(resolucion, 40)).toBe(1)
    expect(resolucion.enUso(3)).toBe(1.5)
    expect(caminar(resolucion, 28)).toBe(1)
    expect(resolucion.enUso(3)).toBe(1.25)
    expect(caminar(resolucion, 22, 20)).toBe(0)
    expect(caminar(resolucion, 16.7, 20)).toBe(0)
    expect(resolucion.enUso(3)).toBe(1.25)
  })

  it('si bajar no mejora, como en bajo consumo, vuelve y no prueba más', () => {
    const resolucion = new Resolucion()
    expect(caminar(resolucion, 33.3)).toBe(1)
    expect(caminar(resolucion, 33.3)).toBe(1)
    expect(resolucion.enUso(3)).toBe(2)
    expect(caminar(resolucion, 50, 30)).toBe(0)
  })

  it('si la segunda bajada no mejora, vuelve a la primera', () => {
    const resolucion = new Resolucion()
    caminar(resolucion, 40)
    caminar(resolucion, 30)
    expect(resolucion.enUso(3)).toBe(1.25)
    caminar(resolucion, 30)
    expect(resolucion.enUso(3)).toBe(1.5)
  })

  it('no cuenta lo que sigue a una pausa ni los tropiezos sueltos', () => {
    const resolucion = new Resolucion()
    for (let i = 0; i < 20; i++) {
      resolucion.interrumpir()
      expect(resolucion.anotar(5000, 3)).toBe(false)
      expect(caminar(resolucion, 40, 1.8)).toBe(0)
    }
    resolucion.interrumpir()
    for (let i = 0; i < 20; i++) {
      expect(caminar(resolucion, 16.7, 2)).toBe(0)
      expect(resolucion.anotar(400, 3)).toBe(false)
    }
    expect(resolucion.enUso(3)).toBe(2)
  })

  it('en una pantalla común no hay nada que bajar', () => {
    const resolucion = new Resolucion()
    expect(caminar(resolucion, 40, 20, 1)).toBe(0)
    expect(resolucion.enUso(1)).toBe(1)
  })
})

it('la cámara no muestra nada de afuera del mundo', () => {
  for (const [ancho, alto] of [[360, 740], [1280, 800], [3840, 1600]] as const) {
    const pantalla = { ancho, alto }
    for (const escala of Object.values(limitesDeEscala(pantalla))) {
      for (const [x, y] of [[0, 0], [ANCHO, ALTO], [-500, 9000]] as const) {
        const vista = limitarCentro({ x, y, escala }, pantalla)
        expect(vista.x - ancho / 2 / escala).toBeGreaterThanOrEqual(-1e-6)
        expect(vista.x + ancho / 2 / escala).toBeLessThanOrEqual(ANCHO + 1e-6)
        expect(vista.y - alto / 2 / escala).toBeGreaterThanOrEqual(-1e-6)
        expect(vista.y + alto / 2 / escala).toBeLessThanOrEqual(ALTO + 1e-6)
      }
    }
  }
})

it('la bandeja no tapa al personaje en ninguna calle, y lo de afuera solo queda detrás de ella', () => {
  for (const [ancho, alto] of [[360, 640], [393, 852], [1280, 800], [740, 360]] as const) {
    const abajo = 130
    const pantalla = { ancho, alto, abajo }
    const escala = Math.max(escalaNatural(pantalla), limitesDeEscala(pantalla).minima)
    for (const { x, y } of red.nodos) {
      const vista = centrarEn({ x, y: y - 30 }, escala, pantalla)
      const pies = alto / 2 + (y - vista.y) * escala
      expect(pies).toBeGreaterThan(0)
      expect(pies).toBeLessThan(alto - abajo)
      expect(vista.y - alto / 2 / escala).toBeGreaterThanOrEqual(-1e-6)
      expect(vista.y + (alto / 2 - abajo) / escala).toBeLessThanOrEqual(ALTO + 1e-6)
    }
  }
})

describe('paisaje', () => {
  /** Zona que ocupa un dibujo. El tamaño está en el encabezado del PNG. */
  const zona = (ficha: Dibujado) => {
    const png = readFileSync(`public/dibujos/${ficha.dibujo.archivo}`)
    const pie = pieDelDibujo(ficha)
    const x0 = pie.x - ficha.dibujo.ancla.x / 2
    const y0 = pie.y - ficha.dibujo.ancla.y / 2
    return { x0, y0, x1: x0 + png.readUInt32BE(16) / 2, y1: y0 + png.readUInt32BE(20) / 2 }
  }
  const dibujos = [...lugares, ...vecinos].map(zona)
  const llegadas = [...lugares.map((l) => l.llegada), ...vecinos.map((v) => v.posicion)].map((p) =>
    puntoMasCercano(red, proyectar(p)),
  )
  const paisaje = crearPaisaje(mapa, { dibujos, llegadas })

  it('sale siempre igual', () => {
    expect(crearPaisaje(mapa, { dibujos, llegadas })).toEqual(paisaje)
  })

  it('ninguna casa ni árbol tapa una calle, el río, un dibujo o un punto de llegada', () => {
    const franjas = [
      ...mapa.calles.map(({ puntos, clase }) => ({ puntos, radio: ANCHO_DE_CALLE[clase] / 2 })),
      ...mapa.rio.map((puntos) => ({ puntos, radio: ANCHO_DEL_RIO / 2 })),
    ].flatMap(({ puntos, radio }) => {
      const linea = puntos.map(([lon, lat]) => proyectar({ lon, lat }))
      return linea.slice(1).map((b, i) => ({ a: linea[i] ?? b, b, radio }))
    })
    const problemas: string[] = []
    for (const objeto of paisaje.objetos) {
      const s = silueta(objeto)
      if (franjas.some((franja) => pisa(s, franja))) problemas.push(`${objeto.tipo} sobre una calle o el río`)
      if (dibujos.some((d) => s.x0 < d.x1 && s.x1 > d.x0 && s.y0 < d.y1 && s.y1 > d.y0)) {
        problemas.push(`${objeto.tipo} sobre un dibujo`)
      }
      if (llegadas.some(({ x, y }) => x > s.x0 && x < s.x1 && y > s.y0 && y < s.y1)) {
        problemas.push(`${objeto.tipo} sobre un punto de llegada`)
      }
    }
    expect(problemas).toEqual([])
  })

  it('conserva la mayoría de las casas reales', () => {
    const casas = paisaje.objetos.filter(({ tipo }) => tipo === 'casa').length

    expect(casas).toBeGreaterThan(mapa.casas.length * 0.7)
  })
})
