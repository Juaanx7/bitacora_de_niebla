import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { leerFuentes } from '../herramientas/contenido'
import { validarContenido, validarMapa } from '../src/contenido/validar'
import { limitarCentro, limitesDeEscala } from '../src/mundo/camara'
import { avanzar, pasoCerca, quieto, tomarRuta, type Caminante } from '../src/mundo/caminata'
import { ANCHO_DE_CALLE, ANCHO_DEL_RIO, RADIO_DE_LLEGADA, RADIO_DE_SALUDO } from '../src/mundo/medidas'
import { celdasDelCirculo, Mascara, pieDelDibujo, type Dibujado } from '../src/mundo/niebla'
import { crearPaisaje, pisa, silueta } from '../src/mundo/paisaje'
import { ALTO, ANCHO, desproyectar, distancia, proyectar, type Punto } from '../src/mundo/proyeccion'
import {
  buscarCamino,
  crearRed,
  enTramo,
  largoDeRuta,
  partesSueltas,
  puntoMasCercano,
  redCaminable,
  rutaHaciaElCruce,
} from '../src/mundo/red'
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
