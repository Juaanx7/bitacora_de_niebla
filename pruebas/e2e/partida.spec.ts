import { expect, test, type Page } from '@playwright/test'
import { leerFuentes } from '../../herramientas/contenido'
import type { Vecino } from '../../src/contenido/tipos'
import { validarContenido, validarMapa } from '../../src/contenido/validar'
import { centrarEn, escalaNatural, limitarCentro } from '../../src/mundo/camara'
import { RADIO_DE_LLEGADA, RADIO_DE_SALUDO } from '../../src/mundo/medidas'
import { distancia, proyectar, type Punto } from '../../src/mundo/proyeccion'
import { CLAVE } from '../../src/progreso/local'
import type { Partida, Posicion } from '../../src/reglas'

const fuentes = leerFuentes(process.cwd())
const { lugares, vecinos, textos } = validarContenido(fuentes)
const mapa = validarMapa(fuentes.mapa)
const total = lugares.length

/** Nada se sale de los 360 px y todo lo que se toca mide 44 px o más. */
async function revisarPantalla(page: Page) {
  const problemas = await page.evaluate(() => {
    const lista: string[] = []
    if (document.documentElement.scrollWidth > window.innerWidth) lista.push('hay desborde horizontal')
    for (const control of document.querySelectorAll('button, a, input:not([type=radio]), .opcion')) {
      if (!control.checkVisibility()) continue
      const { width, height } = control.getBoundingClientRect()
      if (width < 44 || height < 44) lista.push(`${control.textContent}: ${width}x${height}`)
    }
    return lista
  })
  expect(problemas).toEqual([])
}

/** El nombre del fotógrafo no puede estar a la vista, ni en textos alternativos, ni en los metadatos. */
async function revisarAnonimato(page: Page) {
  const html = (await page.content()).replaceAll(/href="[^"]*"/g, '')
  for (const parte of textos.final.autor.split(' ')) expect(html).not.toContain(parte)
  expect(html).not.toContain(textos.final.creditoMapa)
}

/** Junta los pedidos a otros sitios y los errores, para comprobar al final que no hubo ninguno. */
function vigilar(page: Page, baseURL = '') {
  const problemas: string[] = []
  page.on('request', (pedido) => {
    if (!/^(data|blob):/.test(pedido.url()) && !pedido.url().startsWith(baseURL)) problemas.push(pedido.url())
  })
  page.on('pageerror', (error) => problemas.push(error.message))
  page.on('console', (mensaje) => {
    if (mensaje.type() === 'error') problemas.push(mensaje.text())
  })
  return problemas
}

async function crearPersonaje(page: Page) {
  await page.goto('/')
  await crearPersonajeSinRecargar(page)
  await expect(page.locator('.marco canvas')).toBeVisible()
}

async function crearPersonajeSinRecargar(page: Page) {
  await page.getByRole('button', { name: 'Leer la nota' }).click()
  await page.getByRole('button', { name: 'Agarrar la cámara' }).click()
  await page.getByLabel('Tu nombre').fill('Ana')
  await page.getByRole('radio', { name: /Observador/ }).check()
  await page.getByRole('button', { name: 'Salir a caminar' }).click()
}

const guardada = (page: Page) =>
  page.evaluate((clave) => {
    const texto = localStorage.getItem(clave)
    return (JSON.parse(texto ?? '{}') as { partida: Partida }).partida
  }, CLAVE)

async function dondeEsta(page: Page): Promise<Punto> {
  const { posicion } = await guardada(page)
  if (!posicion) throw new Error('la partida no tiene posición')
  return proyectar(posicion)
}

/**
 * Toca un punto del mundo como lo haría una persona: si no está a la vista, arrastra el mapa
 * hasta que aparezca. Necesita que el personaje esté quieto, con la cámara centrada en él.
 */
async function tocarEnElMapa(page: Page, meta: Punto) {
  const { width: ancho, height: alto } = page.viewportSize() ?? { width: 0, height: 0 }
  // Lo que tapa la bandeja, con el aire que le suma Mapa.tsx.
  const abajo = alto - (await page.locator('.base').evaluate((e) => e.getBoundingClientRect().top)) + 12
  const pantalla = { ancho, alto, abajo }
  const { x, y } = await dondeEsta(page)
  let vista = centrarEn({ x, y: y - 30 }, escalaNatural(pantalla), pantalla)
  const { escala } = vista
  // Más abajo están la bandeja y el botón para hablar.
  const limite = { x: ancho / 2 - 30, arriba: alto / 2 - 110, abajo: alto / 2 - abajo - 70 }
  const acotar = (valor: number, maximo: number) => Math.max(-maximo, Math.min(maximo, valor))
  for (let i = 0; i < 20; i++) {
    const falta = { x: (meta.x - vista.x) * escala, y: (meta.y - vista.y) * escala }
    if (Math.abs(falta.x) <= limite.x && falta.y >= -limite.arriba && falta.y <= limite.abajo) {
      await page.touchscreen.tap(ancho / 2 + falta.x, alto / 2 + falta.y)
      return
    }
    const dx = acotar(falta.x, ancho - 60)
    const dy = acotar(falta.y, limite.abajo * 2)
    await page.mouse.move(ancho / 2 + dx / 2, alto / 2 + dy / 2)
    await page.mouse.down()
    await page.mouse.move(ancho / 2 - dx / 2, alto / 2 - dy / 2)
    await page.mouse.up()
    vista = limitarCentro({ x: vista.x + dx / escala, y: vista.y + dy / escala, escala }, pantalla)
  }
  throw new Error('no se pudo llevar el punto a la vista')
}

/** Camina hasta una posición y espera a que el personaje se detenga y la cámara lo alcance. */
async function caminarHasta(page: Page, posicion: Posicion, radio: number) {
  const meta = proyectar(posicion)
  await tocarEnElMapa(page, meta)
  await expect
    .poll(async () => distancia(await dondeEsta(page), meta), { timeout: 40_000 })
    .toBeLessThanOrEqual(radio)
  await esperarQueSeDetenga(page)
}

/** A menos de 85 unidades de la meta, llegar y que la cámara se acomode lleva menos de un segundo. */
const esperarQueSeDetenga = (page: Page) => page.waitForTimeout(1000)

async function escuchar(page: Page, vecino: Vecino) {
  for (let i = 1; i < vecino.dialogo.length; i++) {
    await page.getByRole('button', { name: 'Seguir' }).click()
  }
  await page.getByRole('button', { name: '¡Gracias!' }).click()
}

const cercania = (page: Page) => page.locator('.bandeja .cercania')
const mensaje = (page: Page, texto: string) => page.locator('.mensaje', { hasText: texto })

/** Desde el rollo: abre la foto, la revela y vuelve a la grilla. */
async function revelar(page: Page, numero: number) {
  await page.locator('.cuadro').nth(numero - 1).click()
  await page.getByRole('button', { name: `Revelar la foto ${numero}`, exact: true }).click()
  await expect(page.getByRole('link', { name: 'Así llegué a esta foto' })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar' }).click()
}

const anuncio = (page: Page) => page.locator('.mapa [role=status].solo-lectores')

/** Diferencia media de color, de 0 a 255, entre dos capturas. */
const diferencia = (page: Page, a: Buffer, b: Buffer) =>
  page.evaluate(
    async (imagenes) => {
      const [una, otra] = await Promise.all(
        imagenes.map(async (base64) => {
          const imagen = new Image()
          imagen.src = `data:image/png;base64,${base64}`
          await imagen.decode()
          const lienzo = document.createElement('canvas')
          lienzo.width = imagen.width
          lienzo.height = imagen.height
          const c = lienzo.getContext('2d')
          c?.drawImage(imagen, 0, 0)
          return c?.getImageData(0, 0, imagen.width, imagen.height).data ?? []
        }),
      )
      if (!una || !otra || una.length !== otra.length) return Infinity
      let suma = 0
      for (let i = 0; i < una.length; i++) suma += Math.abs((una[i] ?? 0) - (otra[i] ?? 0))
      return suma / una.length
    },
    [a.toString('base64'), b.toString('base64')],
  )

test('del comienzo a la primera charla y el primer lugar, y seguir después de recargar', async ({
  page,
  baseURL,
}) => {
  const problemas = vigilar(page, baseURL)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.getByText(textos.intro.llegada)).toBeVisible()
  await revisarPantalla(page)
  await revisarAnonimato(page)
  await page.getByRole('button', { name: 'Leer la nota' }).click()
  await expect(page.getByText(textos.intro.firma)).toBeVisible()
  await page.getByRole('button', { name: 'Agarrar la cámara' }).click()
  await page.getByRole('button', { name: 'Salir a caminar' }).click()
  await expect(page.getByText('Escribí un nombre para seguir.')).toBeVisible()
  await revisarPantalla(page)
  await page.getByLabel('Tu nombre').fill('Ana')
  await page.getByRole('radio', { name: /Observador/ }).check()
  await page.getByRole('button', { name: 'Salir a caminar' }).click()

  // Aparece en el mapa, sin que se nombre ningún lugar.
  await expect(page.locator('.marco canvas')).toBeVisible()
  await revisarPantalla(page)
  await revisarAnonimato(page)
  for (const { nombre } of lugares) await expect(page.getByText(nombre)).toHaveCount(0)

  const vecino = vecinos[0]
  const lugar = lugares.find(({ id }) => vecino && Object.hasOwn(vecino.pistas, id))
  if (!vecino || !lugar) throw new Error('hace falta un vecino con una pista')
  await caminarHasta(page, vecino.posicion, RADIO_DE_SALUDO)
  await expect(anuncio(page)).toContainText(`Estás cerca de ${vecino.nombre}. Podés hablarle.`)
  const saludo = page.getByRole('button', { name: `Hablar con ${vecino.nombre}` })
  await saludo.click()
  await escuchar(page, vecino)
  await expect(mensaje(page, `Quedaron anotadas ${Object.keys(vecino.pistas).length} pistas`)).toBeVisible()
  await expect(saludo).toBeVisible()
  expect((await guardada(page)).vecinosHablados).toEqual([vecino.id])

  await caminarHasta(page, lugar.llegada, RADIO_DE_LLEGADA)
  await expect.poll(async () => (await guardada(page)).lugares[lugar.id]).toBe('encontrado')
  // No era la foto que se buscaba: se avisa y la búsqueda sigue igual.
  const hallazgo = `Encontraste otra foto del rollo: ${lugar.nombre}.`
  await expect(mensaje(page, hallazgo)).toBeVisible()
  await expect(anuncio(page)).toContainText(hallazgo)
  expect((await guardada(page)).buscado).toBe(lugares[0]?.id)
  await revisarPantalla(page)
  await expect(page.locator('.mensaje')).toHaveCount(0)

  // Al recargar sigue en el mismo sitio y se ve lo mismo. Se compara sin el personaje ni los botones.
  const costado = { x: 0, y: 90, width: 130, height: 420 }
  await page.waitForTimeout(3000)
  const antes = { partida: await guardada(page), captura: await page.screenshot({ clip: costado }) }
  await page.reload()
  await expect(page.locator('.marco canvas')).toBeVisible()
  const despues = { partida: await guardada(page), captura: await page.screenshot({ clip: costado }) }
  expect(despues.partida).toEqual(antes.partida)
  expect(await diferencia(page, antes.captura, despues.captura)).toBeLessThan(2)

  // En el rollo está el dato del vecino, y solo se puede revelar el lugar encontrado.
  await page.getByRole('button', { name: 'Rollo' }).click()
  await expect(page.getByRole('heading', { name: 'El rollo de Ana' })).toBeFocused()
  await revisarPantalla(page)
  await page.locator('.cuadro').first().click()
  let conDato = 0
  let revelables = 0
  for (const { pista } of lugares) {
    await expect(page.getByRole('dialog').getByText(pista)).toBeInViewport({ ratio: 1 })
    conDato += await page.getByText(`${vecino.nombre} dice:`).count()
    revelables += await page.getByRole('button', { name: /^Revelar/ }).count()
    await page.getByRole('button', { name: 'Foto siguiente' }).click()
  }
  expect([conDato, revelables]).toEqual([Object.keys(vecino.pistas).length, 1])
  await page.getByRole('button', { name: 'Cerrar' }).click()
  await page.locator('.cuadro').nth(lugares.indexOf(lugar)).click()
  await revisarPantalla(page)
  await page.getByRole('button', { name: `Revelar la foto ${lugares.indexOf(lugar) + 1}` }).click()
  await expect(page.getByText(lugar.relato)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Así llegué a esta foto' })).toHaveAttribute('href', lugar.enlace)
  await revisarAnonimato(page)
  await page.getByRole('button', { name: 'Cerrar' }).click()
  await page.getByRole('button', { name: 'Volver al mapa' }).click()
  await expect(page.locator('.marco')).toBeFocused()
  expect(problemas).toEqual([])
})

test('encontrar todos los lugares, revelarlos, ver el final y comenzar de nuevo', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(120_000)
  const problemas = vigilar(page, baseURL)
  await crearPersonaje(page)
  const claroInicial = (await guardada(page)).despejado.length
  for (const { id, llegada } of lugares) {
    if ((await guardada(page)).lugares[id] !== 'pendiente') continue
    await caminarHasta(page, llegada, RADIO_DE_LLEGADA)
  }
  await expect
    .poll(async () => Object.values((await guardada(page)).lugares))
    .toEqual(lugares.map(() => 'encontrado'))
  await expect(page.getByRole('button', { name: 'Ver el final' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Rollo' }).click()
  for (let numero = 1; numero <= total; numero++) {
    await revelar(page, numero)
  }
  await expect(page.getByText(`${total} de ${total}`)).toBeVisible()
  await revisarAnonimato(page)
  const cargadas = page.locator('.tira img')
  await expect(cargadas).toHaveCount(total)
  await expect
    .poll(() => cargadas.evaluateAll((fotos) => fotos.every((f) => (f as HTMLImageElement).naturalWidth > 0)))
    .toBe(true)

  await page.getByRole('button', { name: 'Volver al mapa' }).click()
  await expect(page.locator('.bandeja')).toHaveCount(0)
  await revisarPantalla(page)
  await page.getByRole('button', { name: 'Ver el final' }).click()
  await expect(page.getByText(textos.final.autor)).toBeVisible()
  await expect(page.getByText(textos.final.creditoMapa)).toBeVisible()
  await revisarPantalla(page)

  await page.getByRole('button', { name: 'Comenzar de nuevo desde cero' }).click()
  await page.getByRole('button', { name: 'No, guardar mi rollo' }).click()
  await expect(page.getByText(textos.final.autor)).toBeVisible()
  await page.getByRole('button', { name: 'Comenzar de nuevo desde cero' }).click()
  await page.getByRole('button', { name: 'Sí, borrar todo' }).click()
  await expect(page.getByText(textos.intro.llegada)).toBeVisible()
  await page.reload()
  await expect(page.getByText(textos.intro.llegada)).toBeVisible()

  // La partida nueva empieza en la plaza, con toda la niebla cerrada otra vez.
  await crearPersonaje(page)
  const nueva = await guardada(page)
  expect(nueva.despejado).toHaveLength(claroInicial)
  expect(distancia(await dondeEsta(page), proyectar(mapa.inicio))).toBeLessThan(40)
  expect(problemas).toEqual([])
})

test('elegir otra foto, acercarse, llegar, revelarla y seguir buscando la siguiente', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await crearPersonaje(page)
  const [primera] = lugares
  const indice = lugares.findIndex(({ nombre }) => nombre === 'Calle Córdoba')
  const elegida = lugares[indice]
  const siguiente = lugares[indice + 1]
  if (!primera || !elegida || !siguiente) throw new Error('faltan lugares')

  // La bandeja no tapa ningún botón ni ocupa más de un cuarto del alto.
  await expect(cercania(page)).toHaveText('Está cerca')
  const cajas = await page.locator('.mapa button').evaluateAll((botones) =>
    botones.map((boton) => {
      const { top, bottom, left, right } = boton.getBoundingClientRect()
      return { top, bottom, left, right }
    }),
  )
  cajas.forEach((a, i) => {
    for (const b of cajas.slice(i + 1)) {
      expect(a.bottom <= b.top || b.bottom <= a.top || a.right <= b.left || b.right <= a.left).toBe(true)
    }
  })
  const bandeja = page.locator('.bandeja')
  expect(640 - ((await bandeja.boundingBox())?.y ?? 0)).toBeLessThanOrEqual(160)

  // Mirar otras fotos no cambia la búsqueda; elegir una, sí.
  await bandeja.click()
  const titulo = page.getByRole('dialog').getByRole('heading', { level: 2 })
  await expect(titulo).toHaveText(`Foto 1 de ${total}`)
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Volver al mapa' })).toBeVisible()
  for (let i = 0; i < indice; i++) await page.getByRole('button', { name: 'Foto siguiente' }).click()
  await expect(page.getByText(elegida.pista)).toBeInViewport({ ratio: 1 })
  expect((await guardada(page)).buscado).toBe(primera.id)
  await revisarPantalla(page)
  await revisarAnonimato(page)
  await page.getByRole('button', { name: 'Buscar esta foto' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(bandeja).toContainText(elegida.pista)
  await expect(cercania(page)).toHaveText('Está cerca')

  await tocarEnElMapa(page, proyectar(elegida.llegada))
  await expect(cercania(page)).toHaveText('Estás muy cerca')
  await expect(cercania(page)).toHaveText('¡Es acá!')
  await expect(bandeja).toHaveClass(/celebra/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(bandeja).not.toHaveClass(/celebra/)
  // Cada cambio se anunció una sola vez.
  await expect(anuncio(page).getByText('Estás muy cerca.')).toHaveCount(1)
  await expect(anuncio(page).getByText('¡Es acá!')).toHaveCount(1)

  await bandeja.click()
  await page.getByRole('button', { name: `Revelar la foto ${indice + 1}` }).click()
  await expect(page.getByText(elegida.relato)).toBeVisible()
  await expect(titulo).toBeFocused()
  await page.getByRole('button', { name: 'Cerrar' }).click()
  await expect(bandeja).toContainText(siguiente.pista)
  await expect(cercania(page)).toHaveText('Todavía está lejos')

  await page.reload()
  await expect(page.locator('.marco canvas')).toBeVisible()
  await expect(bandeja).toContainText(siguiente.pista)
  await expect(cercania(page)).toHaveText('Todavía está lejos')
  await page.getByRole('button', { name: 'Rollo' }).click()
  await expect(page.locator('.cuadro', { hasText: 'La que buscás' })).toContainText(`Foto ${indice + 2}`)
})

test('arrastrar y hacer zoom no hacen caminar, y recargar a mitad de camino no pierde nada', async ({
  page,
}) => {
  await crearPersonaje(page)
  const inicio = await dondeEsta(page)
  await page.mouse.move(180, 400)
  await page.mouse.down()
  await page.mouse.move(120, 300, { steps: 4 })
  await page.mouse.up()
  await page.mouse.wheel(0, -200)

  const cdp = await page.context().newCDPSession(page)
  const dedos = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...xs: number[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: xs.map((x, id) => ({ x, y: 400, id })) })
  await dedos('touchStart', 150)
  await dedos('touchStart', 150, 210)
  await dedos('touchMove', 100, 260)
  await dedos('touchEnd', 100)
  await dedos('touchEnd')

  await page.getByRole('button', { name: 'Ver todo el mapa' }).click()
  await expect(page.getByRole('button', { name: 'Alejar' })).toHaveAttribute('aria-disabled', 'true')
  await page.getByRole('button', { name: 'Volver a caminar' }).click()
  // Con la rueda y los dedos ya se llegó al zoom más cercano.
  await expect(page.getByRole('button', { name: 'Acercar' })).toHaveAttribute('aria-disabled', 'true')
  await page.getByRole('button', { name: 'Alejar' }).click()
  await expect(page.getByRole('button', { name: 'Acercar' })).toHaveAttribute('aria-disabled', 'false')
  await page.waitForTimeout(500)
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  expect(await dondeEsta(page)).toEqual(inicio)

  // Un toque sí camina, y al cerrar la página se guarda hasta donde llegó.
  await page.reload()
  await expect(page.locator('.marco canvas')).toBeVisible()
  const lejos = lugares.reduce((a, b) =>
    distancia(proyectar(a.llegada), inicio) > distancia(proyectar(b.llegada), inicio) ? a : b,
  )
  await tocarEnElMapa(page, proyectar(lejos.llegada))
  await page.waitForTimeout(1500)
  await page.reload()
  const recorrido = distancia(await dondeEsta(page), inicio)
  expect(recorrido).toBeGreaterThan(100)
  expect(recorrido).toBeLessThan(700)
})

test('el medidor aparece solo si se lo pide, y todas las texturas se suben antes de caminar', async ({ page }) => {
  await page.addInitScript(() => {
    const subidas: number[] = []
    Object.assign(window, { subidas })
    for (const metodo of ['texImage2D', 'texStorage2D'] as const) {
      const original = WebGL2RenderingContext.prototype[metodo] as (...datos: unknown[]) => void
      WebGL2RenderingContext.prototype[metodo] = function (this: WebGL2RenderingContext, ...datos: unknown[]) {
        subidas.push(datos.length)
        original.apply(this, datos)
      }
    }
  })
  const subidas = () => page.evaluate(() => (window as unknown as { subidas: number[] }).subidas.length)
  const pedidos: string[] = []
  page.on('request', (pedido) => pedidos.push(pedido.url()))
  await crearPersonaje(page)
  await expect(page.locator('.medidor')).toHaveCount(0)
  expect(pedidos.filter((url) => url.includes('medidor'))).toEqual([])

  await page.goto('/?medir')
  await expect(page.locator('.medidor')).toContainText(/cuadros por segundo[^]*Resolución: 2/)
  await page.waitForTimeout(500)
  const alEmpezar = await subidas()
  const lugar = lugares[0]
  if (!lugar) throw new Error('hace falta un lugar')
  await caminarHasta(page, lugar.llegada, RADIO_DE_LLEGADA)
  // La niebla se actualiza sobre su textura; ninguna otra se crea ni se vuelve a subir.
  const nuevas = (await subidas()) - alEmpezar
  expect(nuevas).toBe(0)
})

test('sin permiso para guardar se juega igual y se avisa una sola vez', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('bloqueado', 'SecurityError')
      },
    })
  })
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('no nos deja guardar')
  await page.getByRole('button', { name: 'Entendido' }).click()
  await crearPersonajeSinRecargar(page)
  await expect(page.locator('.marco canvas')).toBeVisible()
  await page.getByRole('button', { name: 'Rollo' }).click()
  await expect(page.getByText(`0 de ${total}`)).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('si el dispositivo no puede mostrar el mapa, se explica y se puede ver el rollo', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...resto: unknown[]) {
      return tipo.startsWith('webgl') ? null : original.call(this, tipo as '2d', ...(resto as []))
    } as typeof original
    // @ts-expect-error: también sin lienzos fuera de la página.
    delete window.OffscreenCanvas
  })
  await page.goto('/')
  await crearPersonajeSinRecargar(page)
  await expect(page.getByRole('alert')).toContainText('No pudimos mostrar el mapa')
  await revisarPantalla(page)
  await page.getByRole('button', { name: 'Rollo' }).click()
  await expect(page.getByRole('heading', { name: 'El rollo de Ana' })).toBeVisible()
})

test('una partida corta solo con el teclado', async ({ page }) => {
  await page.goto('/')
  const tecla = async (...teclas: string[]) => {
    for (const t of teclas) await page.keyboard.press(t)
  }
  await expect(page.getByRole('button', { name: 'Leer la nota' })).toBeVisible()
  await tecla('Tab', 'Enter')
  await expect(page.getByRole('button', { name: 'Agarrar la cámara' })).toBeFocused()
  await tecla('Enter', 'Tab')
  await page.keyboard.type('Ana')
  await tecla('Tab', 'ArrowRight', 'Tab', 'Space', 'Enter')
  await expect(page.locator('.marco canvas')).toBeVisible()
  await expect(page.locator('.marco')).toBeFocused()
  await expect(page.locator('.marco')).toHaveClass(/con-teclado/)

  // En la plaza hay alguien con quien hablar.
  const cerca = page.getByRole('button', { name: /^Hablar con/ })
  await expect(cerca).toBeVisible()
  const vecino = vecinos.find(({ nombre }) => nombre === 'Elvira')
  if (!vecino) throw new Error('falta el vecino de la plaza')
  await tecla('Enter')
  await expect(page.getByRole('dialog', { name: vecino.nombre })).toBeVisible()
  await tecla(...vecino.dialogo.map(() => 'Enter'))
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.marco')).toBeFocused()
  expect((await guardada(page)).vecinosHablados).toEqual([vecino.id])

  // Hasta la esquina de la plaza, una cuadra hacia abajo y después por la calle de la iglesia.
  await tecla('+', '-')
  for (const flecha of ['ArrowLeft', 'ArrowDown', 'ArrowRight']) {
    const antes = await dondeEsta(page)
    await tecla(flecha)
    // Son cuadras de menos de 4 segundos: la posición se guarda recién al detenerse.
    await expect.poll(async () => distancia(antes, await dondeEsta(page))).toBeGreaterThan(20)
  }
  await expect(anuncio(page)).toContainText('¡Es acá! Llegaste a')
  await expect.poll(async () => Object.values((await guardada(page)).lugares)).toContain('encontrado')

  // La bandeja es el último control del mapa.
  const bandeja = page.locator('.bandeja')
  for (let i = 0; i < 8 && !(await bandeja.evaluate((e) => e === document.activeElement)); i++) await tecla('Tab')
  await expect(bandeja).toBeFocused()
  await expect(bandeja).toHaveCSS('outline-style', 'solid')
  await tecla('Enter')
  const dialogo = page.getByRole('dialog')
  await expect(dialogo.getByRole('button', { name: 'Volver al mapa' })).toBeFocused()
  // El lugar se encuentra antes de llegar al cruce: hay que esperar a que termine esa cuadra.
  await page.waitForTimeout(4000)
  const antesDeMirar = await dondeEsta(page)
  await tecla('ArrowRight')
  await expect(dialogo.getByRole('heading', { level: 2 })).toHaveText(`Foto 2 de ${total}`)
  await tecla('ArrowLeft', 'Tab')
  await expect(page.getByRole('button', { name: 'Revelar la foto 1' })).toBeFocused()
  await tecla('Enter')
  await expect(dialogo.getByRole('heading', { level: 2 })).toBeFocused()
  // Con el foco en el título, las flechas siguen pasando fotos y no hacen caminar.
  await tecla('ArrowRight')
  await expect(dialogo.getByRole('heading', { level: 2 })).toHaveText(`Foto 2 de ${total}`)
  await tecla('Escape')
  await expect(bandeja).toBeFocused()
  expect(await dondeEsta(page)).toEqual(antesDeMirar)

  await tecla('Shift+Tab')
  for (let i = 0; i < 8 && !(await page.getByRole('button', { name: 'Rollo' }).evaluate((e) => e === document.activeElement)); i++)
    await tecla('Shift+Tab')
  await tecla('Enter')
  await expect(page.getByRole('heading', { name: 'El rollo de Ana' })).toBeFocused()
  await expect(page.getByText(`1 de ${total}`)).toBeVisible()
  await tecla('Tab', 'Tab', 'Enter')
  await expect(dialogo.getByRole('heading', { level: 2 })).toHaveText(`Foto 1 de ${total}`)
})
