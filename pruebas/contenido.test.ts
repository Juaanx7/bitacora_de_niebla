import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { leerFuentes } from '../herramientas/contenido'
import { ErrorDeContenido, validarContenido } from '../src/contenido/validar'

const reales = leerFuentes(process.cwd())

type Ficha = Record<string, unknown>
type Mapa = { calles: Ficha[]; casas: number[][]; inicio: unknown }

/** Copia el contenido real, le aplica un cambio y devuelve los errores que aparecen. */
function erroresAlCambiar(
  cambio: (lugares: Ficha[], vecinos: Ficha[], mapa: Mapa) => void,
): readonly string[] {
  const copia = structuredClone(reales) as typeof reales & {
    lugares: Ficha[]
    vecinos: Ficha[]
    mapa: Mapa
  }
  cambio(copia.lugares, copia.vecinos, copia.mapa)
  try {
    validarContenido(copia)
    return []
  } catch (error) {
    if (error instanceof ErrorDeContenido) return error.errores
    throw error
  }
}

const primera = (fichas: Ficha[]) => {
  const ficha = fichas[0]
  if (!ficha) throw new Error('no hay fichas')
  return ficha
}

it('el contenido del juego es válido y sale ordenado', () => {
  const { lugares } = validarContenido(reales)
  const orden = lugares.map((lugar) => lugar.orden)
  expect(orden).toEqual([...orden].sort((a, b) => a - b))
})

describe('una ficha con un error dice archivo, ficha y campo', () => {
  it('campo obligatorio que falta', () => {
    const errores = erroresAlCambiar((lugares) => {
      Object.assign(primera(lugares), { id: 'molino', pista: '' })
    })
    expect(errores).toContain(
      'contenido/lugares.json, ficha 1 ("molino"), campo "pista": falta y es obligatorio',
    )
  })

  it('campo interno que falta', () => {
    const errores = erroresAlCambiar((lugares) => {
      primera(lugares).toma = { hora: '10:00', lente: '28 mm', apertura: 'f/4', velocidad: '1 s' }
    })
    expect(errores).toHaveLength(1)
    expect(errores[0]).toContain('campo "toma.iso": falta y es obligatorio')
  })

  it('foto que no existe, también si solo cambian las mayúsculas', () => {
    const errores = erroresAlCambiar((lugares) => {
      const ficha = primera(lugares)
      ficha.foto = 'no-esta.jpg'
      ficha.fotoDanada = String(ficha.fotoDanada).toUpperCase()
    })
    expect(errores).toHaveLength(2)
    expect(errores[0]).toContain('campo "foto": la foto "no-esta.jpg" no existe en public/fotos')
    expect(errores[1]).toContain('campo "fotoDanada"')
  })

  it('identificador repetido', () => {
    const errores = erroresAlCambiar((lugares) => {
      lugares.push({ ...primera(lugares), orden: 99 })
    })
    expect(errores).toHaveLength(1)
    expect(errores[0]).toMatch(/lugares\.json, ficha \d+ .*campo "id": .* ya se usa en la ficha 1/)
  })

  it('pista de un vecino que apunta a un lugar inexistente', () => {
    const errores = erroresAlCambiar((_, vecinos) => {
      Object.assign(primera(vecinos), { id: 'rosa', pistas: { molino: 'Por allá.' } })
    })
    expect(errores).toEqual([
      'contenido/vecinos.json, ficha 1 ("rosa"), campo "pistas.molino": no hay ningún lugar con ese id',
    ])
  })
})

describe('mapa', () => {
  it('calle suelta', () => {
    const errores = erroresAlCambiar((_, __, mapa) => {
      mapa.calles.push({ clase: 'calle', puntos: [[-64.64, -30.781], [-64.6401, -30.7811]] })
    })
    expect(errores).toEqual([
      expect.stringMatching(/mapa\.json, calles, ficha \d+: está suelta, no comparte ningún vértice/),
    ])
  })

  it('dibujo que falta, de un lugar, de un vecino o del personaje', () => {
    const errores = erroresAlCambiar((lugares, vecinos) => {
      for (const ficha of [primera(lugares), primera(vecinos)]) {
        ficha.dibujo = { ...(ficha.dibujo as Ficha), archivo: 'no-esta.png' }
      }
    })
    expect(errores).toHaveLength(2)
    for (const error of errores) {
      expect(error).toContain('"dibujo.archivo": el dibujo "no-esta.png" no existe en public/dibujos')
    }
    const dibujos = reales.dibujos?.filter((archivo) => archivo !== 'personaje-rio.png')
    expect(() => validarContenido({ ...reales, dibujos })).toThrow('falta "personaje-rio.png"')
  })

  it('lugar y vecino a los que no se llega caminando', () => {
    const errores = erroresAlCambiar((lugares, vecinos) => {
      primera(lugares).llegada = { lon: -64.625, lat: -30.788 }
      primera(vecinos).posicion = { lon: -64.625, lat: -30.788 }
    })
    expect(errores).toHaveLength(2)
    expect(errores[0]).toMatch(/lugares\.json, ficha 1 .*"llegada": no se puede llegar caminando/)
    expect(errores[1]).toMatch(/vecinos\.json, ficha 1 .*"posicion": no se puede llegar caminando/)
  })

  it('coordenadas fuera del mapa', () => {
    const errores = erroresAlCambiar((lugares, _, mapa) => {
      primera(lugares).posicion = { lon: -64.7, lat: -30.78 }
      mapa.casas.push([-64.6, -30.78])
      mapa.inicio = { lon: 0, lat: 0 }
    })
    expect(errores).toHaveLength(3)
    for (const error of errores) expect(error).toContain('queda fuera del mapa')
  })
})

it('sumar un lugar es agregar una ficha, sus dos fotos y su dibujo', () => {
  const lugares = structuredClone(reales.lugares) as Ficha[]
  lugares.push({
    ...primera(lugares),
    id: 'molino',
    orden: 99,
    foto: 'molino.jpg',
    fotoDanada: 'molino_rollo.jpg',
    dibujo: { ...(primera(lugares).dibujo as Ficha), archivo: 'lugar-molino.png' },
  })
  const fotos = [...(reales.fotos ?? []), 'molino.jpg', 'molino_rollo.jpg']
  const dibujos = [...(reales.dibujos ?? []), 'lugar-molino.png']
  expect(validarContenido({ ...reales, lugares, fotos, dibujos }).lugares.at(-1)?.id).toBe('molino')
})

it('ningún archivo de src nombra un lugar concreto', () => {
  const { lugares } = validarContenido(reales)
  const prohibidos = lugares.flatMap((lugar) => [
    lugar.nombre,
    lugar.foto,
    lugar.fotoDanada,
    lugar.dibujo.archivo,
  ])
  const archivos = readdirSync('src', { recursive: true, withFileTypes: true }).filter((a) => a.isFile())
  for (const archivo of archivos) {
    const texto = readFileSync(join(archivo.parentPath, archivo.name), 'utf8')
    for (const palabra of prohibidos) {
      expect(texto.includes(palabra), `${archivo.name} nombra "${palabra}"`).toBe(false)
    }
  }
})
