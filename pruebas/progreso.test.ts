import { beforeEach, describe, expect, it } from 'vitest'
import { escribirPartida, leerPartida, VERSION_ACTUAL } from '../src/progreso/formato'
import { CLAVE, CLAVE_DANADA, crearProgresoLocal } from '../src/progreso/local'
import { ajustarAlContenido, aplicar, crearPartida } from '../src/reglas'

const partida = aplicar(
  aplicar(
    aplicar(crearPartida(['molino']), { tipo: 'terminarIntro' }),
    { tipo: 'crearPersonaje', personaje: { nombre: 'Ana', apariencia: 'monte', camino: 'sociable' } },
  ),
  { tipo: 'encontrarLugar', lugar: 'molino' },
)

let datos: Map<string, string>
const almacen = {
  getItem: (clave: string) => datos.get(clave) ?? null,
  setItem: (clave: string, valor: string) => void datos.set(clave, valor),
  removeItem: (clave: string) => void datos.delete(clave),
}
const progreso = crearProgresoLocal(() => almacen)

beforeEach(() => {
  datos = new Map()
})

describe('guardar y recuperar', () => {
  it('sin nada guardado está vacía', async () => {
    expect(await progreso.cargar()).toEqual({ tipo: 'vacia' })
  })

  it('recupera lo que guardó, con su número de versión', async () => {
    expect(await progreso.guardar(partida)).toBe('hecho')
    expect(await progreso.cargar()).toEqual({ tipo: 'recuperada', partida })
    expect(JSON.parse(datos.get(CLAVE) ?? '')).toMatchObject({ version: VERSION_ACTUAL })
  })

  it('borra', async () => {
    await progreso.guardar(partida)
    expect(await progreso.borrar()).toBe('hecho')
    expect(await progreso.cargar()).toEqual({ tipo: 'vacia' })
  })

  it('una partida vieja recibe como pendiente un lugar agregado', async () => {
    await progreso.guardar(partida)
    const carga = await progreso.cargar()
    if (carga.tipo !== 'recuperada') throw new Error('no se recuperó')
    expect(ajustarAlContenido(carga.partida, ['molino', 'vado']).lugares).toEqual({
      molino: 'encontrado',
      vado: 'pendiente',
    })
  })
})

describe('partida dañada', () => {
  it.each([
    ['texto cortado', escribirPartida(partida).slice(0, 40)],
    ['otra cosa', '"hola"'],
    ['sin versión', JSON.stringify({ partida })],
    ['versión sin conversión', JSON.stringify({ version: 0, partida })],
    ['estado desconocido', JSON.stringify({ version: 1, partida: { ...partida, lugares: { molino: 'x' } } })],
    ['campo faltante', JSON.stringify({ version: 1, partida: { ...partida, posicion: undefined } })],
  ])('%s: arranca de cero y conserva una copia', async (_, roto) => {
    datos.set(CLAVE, roto)
    expect(await progreso.cargar()).toEqual({ tipo: 'danada' })
    expect(await progreso.guardar(partida)).toBe('hecho')
    expect(datos.get(CLAVE_DANADA)).toBe(roto)
    expect(await progreso.cargar()).toEqual({ tipo: 'recuperada', partida })
  })
})

describe('versiones', () => {
  it('no pisa ni borra una partida de una versión más nueva', async () => {
    const nueva = JSON.stringify({ version: VERSION_ACTUAL + 1, partida: { otra: 'forma' } })
    datos.set(CLAVE, nueva)
    expect(await progreso.cargar()).toEqual({ tipo: 'versionNueva' })
    expect(await progreso.guardar(partida)).toBe('versionNueva')
    expect(await progreso.borrar()).toBe('versionNueva')
    expect([...datos]).toEqual([[CLAVE, nueva]])
  })

  it('convierte una versión vieja paso a paso', () => {
    const vieja = JSON.stringify({ version: 1, partida: { ...partida, finalVisto: 'no' } })
    const lectura = leerPartida(vieja, 3, {
      1: (p) => ({ ...(p as object), finalVisto: 0 }),
      2: (p) => ({ ...(p as object), finalVisto: false }),
    })
    expect(lectura).toEqual({ tipo: 'partida', partida })
  })
})

it('si el dispositivo no permite guardar, lo informa sin lanzar errores', async () => {
  const cerrado = crearProgresoLocal(() => {
    throw new Error('SecurityError')
  })
  expect(await cerrado.cargar()).toEqual({ tipo: 'sinAcceso' })
  expect(await cerrado.guardar(partida)).toBe('sinAcceso')
  expect(await cerrado.borrar()).toBe('sinAcceso')
})
