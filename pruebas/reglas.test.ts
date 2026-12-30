import { describe, expect, it } from 'vitest'
import {
  ajustarAlContenido,
  aplicar,
  celdaDe,
  centroDeCelda,
  crearPartida,
  finalHabilitado,
  LARGO_MAXIMO_NOMBRE,
  type Accion,
  type Partida,
  type Personaje,
} from '../src/reglas'

const IDS = ['molino', 'vado']
const personaje: Personaje = { nombre: 'Ana', apariencia: 'rio', camino: 'observador' }

const jugar = (partida: Partida, ...acciones: Accion[]) => acciones.reduce(aplicar, partida)

const conPersonaje = jugar(
  crearPartida(IDS),
  { tipo: 'terminarIntro' },
  { tipo: 'crearPersonaje', personaje },
)
const encontrar = (lugar: string): Accion => ({ tipo: 'encontrarLugar', lugar })
const buscar = (lugar: string): Accion => ({ tipo: 'buscarFoto', lugar })
const revelar = (lugar: string): Accion => ({ tipo: 'revelarFoto', lugar })
const completa = jugar(
  conPersonaje,
  encontrar('molino'),
  revelar('molino'),
  encontrar('vado'),
  revelar('vado'),
)

describe('orden de las acciones', () => {
  it('empieza con todo pendiente', () => {
    expect(crearPartida(IDS)).toEqual({
      introVista: false,
      personaje: null,
      lugares: { molino: 'pendiente', vado: 'pendiente' },
      buscado: 'molino',
      vecinosHablados: [],
      posicion: null,
      despejado: [],
      finalVisto: false,
    })
  })

  it.each<[string, Partida, Accion]>([
    ['crear el personaje antes de la introducción', crearPartida(IDS), { tipo: 'crearPersonaje', personaje }],
    ['encontrar sin personaje', crearPartida(IDS), encontrar('molino')],
    ['hablar sin personaje', crearPartida(IDS), { tipo: 'hablarConVecino', vecino: 'rosa' }],
    ['mover sin personaje', crearPartida(IDS), { tipo: 'moverPersonaje', posicion: { lon: 1, lat: 1 } }],
    ['despejar sin personaje', crearPartida(IDS), { tipo: 'despejar', celdas: [1] }],
    ['despejar celdas que no existen', conPersonaje, { tipo: 'despejar', celdas: [-1, 0.5, NaN, 1e9] }],
    ['revelar un lugar que no fue encontrado', conPersonaje, revelar('molino')],
    ['encontrar un lugar que no existe', conPersonaje, encontrar('toString')],
    ['buscar sin personaje', crearPartida(IDS), buscar('vado')],
    ['buscar un lugar que no existe', conPersonaje, buscar('toString')],
    ['buscar una foto revelada', jugar(conPersonaje, encontrar('vado'), revelar('vado')), buscar('vado')],
    ['ver el final sin completar el rollo', conPersonaje, { tipo: 'verFinal' }],
    ['comenzar de nuevo sin haber empezado', crearPartida(IDS), { tipo: 'comenzarDeNuevo' }],
    ['mover a una posición inválida', conPersonaje, { tipo: 'moverPersonaje', posicion: { lon: NaN, lat: 1 } }],
  ])('%s devuelve la misma partida', (_, partida, accion) => {
    expect(aplicar(partida, accion)).toBe(partida)
  })

  it('limpia el nombre y rechaza uno vacío o demasiado largo', () => {
    const lista = aplicar(crearPartida(IDS), { tipo: 'terminarIntro' })
    const crear = (nombre: string) =>
      aplicar(lista, { tipo: 'crearPersonaje', personaje: { ...personaje, nombre } })
    expect(crear('  Ana ').personaje?.nombre).toBe('Ana')
    expect(crear('   ')).toBe(lista)
    expect(crear('a'.repeat(LARGO_MAXIMO_NOMBRE + 1))).toBe(lista)
  })

  it('no modifica la partida que recibe', () => {
    const antes = structuredClone(conPersonaje)
    aplicar(conPersonaje, encontrar('molino'))
    expect(conPersonaje).toEqual(antes)
  })
})

describe('repeticiones', () => {
  const finalVisto = aplicar(completa, { tipo: 'verFinal' })
  const charlada = aplicar(conPersonaje, { tipo: 'hablarConVecino', vecino: 'rosa' })
  const despejada = aplicar(conPersonaje, { tipo: 'despejar', celdas: [3, 1, 3] })
  const movida = aplicar(conPersonaje, { tipo: 'moverPersonaje', posicion: { lon: 1, lat: 2 } })

  it.each<[string, Partida, Accion]>([
    ['terminar la introducción', conPersonaje, { tipo: 'terminarIntro' }],
    ['crear otro personaje', conPersonaje, { tipo: 'crearPersonaje', personaje: { ...personaje, nombre: 'Beto' } }],
    ['encontrar un lugar ya revelado', completa, encontrar('molino')],
    ['revelar dos veces', completa, revelar('molino')],
    ['buscar la que ya se busca', conPersonaje, buscar('molino')],
    ['hablar dos veces', charlada, { tipo: 'hablarConVecino', vecino: 'rosa' }],
    ['mover al mismo punto', movida, { tipo: 'moverPersonaje', posicion: { lon: 1, lat: 2 } }],
    ['despejar dos veces lo mismo', despejada, { tipo: 'despejar', celdas: [1, 3] }],
    ['ver el final dos veces', finalVisto, { tipo: 'verFinal' }],
  ])('%s devuelve la misma partida', (_, partida, accion) => {
    expect(aplicar(partida, accion)).toBe(partida)
  })

  it('las primeras veces quedaron registradas', () => {
    expect(charlada.vecinosHablados).toEqual(['rosa'])
    expect(movida.posicion).toEqual({ lon: 1, lat: 2 })
    expect(finalVisto.finalVisto).toBe(true)
    expect(despejada.despejado).toEqual([3, 1])
    expect(aplicar(despejada, { tipo: 'despejar', celdas: [1, 2] }).despejado).toEqual([3, 1, 2])
  })
})

describe('foto buscada', () => {
  const tres = jugar(
    crearPartida(['molino', 'vado', 'mirador']),
    { tipo: 'terminarIntro' },
    { tipo: 'crearPersonaje', personaje },
  )

  it('encontrar un lugar no cambia la búsqueda, tampoco si es otro', () => {
    expect(jugar(tres, encontrar('molino'), encontrar('vado')).buscado).toBe('molino')
  })

  it('al revelar la buscada pasa a la siguiente sin revelar, dando la vuelta', () => {
    const ultima = jugar(tres, buscar('mirador'), encontrar('mirador'), revelar('mirador'))
    expect(ultima.buscado).toBe('molino')
    const salteada = jugar(ultima, encontrar('vado'), revelar('vado'), encontrar('molino'))
    expect(salteada.buscado).toBe('molino')
    expect(aplicar(salteada, revelar('molino')).buscado).toBeNull()
  })

  it('revelar otra deja la búsqueda como estaba', () => {
    expect(jugar(tres, encontrar('vado'), revelar('vado')).buscado).toBe('molino')
  })

  it('si la buscada ya no existe, se busca la primera sin revelar', () => {
    const partida = jugar(tres, encontrar('molino'), revelar('molino'), buscar('mirador'))
    expect(ajustarAlContenido(partida, ['molino', 'puerto', 'vado']).buscado).toBe('puerto')
    expect(ajustarAlContenido(partida, ['mirador', 'vado']).buscado).toBe('mirador')
  })

  it('con todo revelado no se busca nada, hasta que se suma un lugar', () => {
    expect(completa.buscado).toBeNull()
    expect(ajustarAlContenido(completa, [...IDS, 'mirador']).buscado).toBe('mirador')
  })
})

it('cada celda de la niebla contiene su centro', () => {
  const celda = celdaDe({ lon: -64.6362, lat: -30.7829 })
  if (celda === null) throw new Error('la plaza está fuera de la cuadrícula')
  expect(celdaDe(centroDeCelda(celda))).toBe(celda)
  expect(celdaDe({ lon: 0, lat: 0 })).toBeNull()
})

describe('final y comienzo desde cero', () => {
  it('el final se habilita recién con todos los lugares revelados', () => {
    const casi = jugar(conPersonaje, encontrar('molino'), revelar('molino'), encontrar('vado'))
    expect(finalHabilitado(casi)).toBe(false)
    expect(finalHabilitado(aplicar(casi, revelar('vado')))).toBe(true)
  })

  it('un lugar sumado después vuelve a cerrar el final hasta revelarlo', () => {
    const ampliada = ajustarAlContenido(completa, [...IDS, 'mirador'])
    expect(ampliada.lugares).toEqual({ molino: 'revelado', vado: 'revelado', mirador: 'pendiente' })
    expect(finalHabilitado(ampliada)).toBe(false)
  })

  it('comenzar de nuevo deja la partida como recién creada', () => {
    const vista = jugar(completa, { tipo: 'despejar', celdas: [1] }, { tipo: 'verFinal' })
    expect(aplicar(vista, { tipo: 'comenzarDeNuevo' })).toEqual(crearPartida(IDS))
  })
})
