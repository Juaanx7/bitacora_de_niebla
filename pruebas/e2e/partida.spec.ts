import { expect, test, type Page } from '@playwright/test'
import { leerFuentes } from '../../herramientas/contenido'
import type { Lugar, Vecino } from '../../src/contenido/tipos'
import { ZOOM } from '../../src/camara/encuadre'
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
  const altura = (clase: string) => page.locator(clase).evaluate((e) => e.getBoundingClientRect().top)
  // Lo que tapa la bandeja, con el aire que le suma Mapa.tsx.
  const abajo = alto - (await altura('.base')) + 12
  const botones = alto - (await altura('.pie-del-mapa'))
  const pantalla = { ancho, alto, abajo }
  const { x, y } = await dondeEsta(page)
  let vista = centrarEn({ x, y: y - 30 }, escalaNatural(pantalla), pantalla)
  const { escala } = vista
  // Más abajo están la bandeja y los botones para hablar y abrir la cámara.
  const limite = { x: ancho / 2 - 30, arriba: alto / 2 - 110, abajo: alto / 2 - Math.max(botones, abajo) - 20 }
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

const camara = (page: Page) => page.locator('.mapa').getByRole('button', { name: 'Abrir la cámara' })
const disparador = (page: Page) => page.getByRole('button', { name: 'Sacar la foto' })
const zoom = async (page: Page) => Number(await page.getByRole('slider', { name: 'Zoom' }).inputValue())
const siguientePagina = (page: Page) => page.getByRole('button', { name: 'Página siguiente' }).click()

/** Arrastra el paisaje y aleja el zoom con la rueda, como lo haría una persona con un mouse. */
async function encuadrar(page: Page, { paisaje: { encuadre, inicio } }: Lugar) {
  const visor = await page.locator('.visor').boundingBox()
  if (!visor) throw new Error('no se ve el visor')
  const puntos = (visor.width / encuadre.ancho) * ZOOM.inicial
  const [x, y] = [visor.x + visor.width / 2, visor.y + visor.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + inicio.x * puntos, y + inicio.y * puntos, { steps: 6 })
  await page.mouse.up()
  await expect(page.locator('.ayuda p:not(.reserva)')).toHaveText('Alejá un poco el zoom')
  await page.mouse.move(x, y)
  // Cuánto gira cada paso de la rueda depende de la densidad de la pantalla: se mira el control.
  for (let i = 0; i < 30 && (await zoom(page)) > 1.04; i++) {
    const antes = await zoom(page)
    await page.mouse.wheel(0, 40)
    await expect.poll(() => zoom(page)).toBeLessThan(antes)
  }
  await expect(page.locator('.ayuda p:not(.reserva)')).toHaveText('¡Ese es el encuadre! Sacá la foto')
}

/** Desde el mapa, con el personaje en el lugar: saca la foto y queda en su página del diario. */
async function fotografiar(page: Page, lugar: Lugar) {
  await camara(page).click()
  await expect(disparador(page)).toBeEnabled()
  await encuadrar(page, lugar)
  await disparador(page).click()
  await expect(page.getByRole('heading', { name: lugar.nombre })).toBeFocused()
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

  // El diario abre en la portada. En sus páginas están el dato del vecino y el nombre de lo encontrado.
  const abrirDiario = page.getByRole('button', { name: 'Diario' })
  await abrirDiario.click()
  await expect(page.getByRole('heading', { name: textos.titulo })).toBeFocused()
  await expect(page.getByText(textos.intro.firma)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Página anterior' })).toHaveAttribute('aria-disabled', 'true')
  await revisarPantalla(page)
  await siguientePagina(page)
  await expect(page.getByRole('heading', { name: 'El rollo' })).toBeFocused()
  await revisarPantalla(page)
  let conDato = 0
  for (const { id, nombre, pista, adornos } of lugares) {
    await siguientePagina(page)
    const titulo = id === lugar.id ? nombre : '¿Dónde es esto?'
    await expect(page.getByRole('heading', { name: titulo })).toBeFocused()
    await expect(page.locator('.hoja').getByText(pista)).toBeVisible()
    conDato += await page.getByText(`${vecino.nombre} dice:`).count()
    await revisarPantalla(page)
    await revisarAnonimato(page)
    if (id === lugar.id) continue
    // Los dibujos de la ficha delatarían el lugar.
    const dibujos = await page.locator('.adorno').evaluateAll((e) => e.map((i) => (i as HTMLImageElement).src))
    for (const adorno of adornos) expect(dibujos.join()).not.toContain(adorno)
  }
  expect(conDato).toBe(Object.keys(vecino.pistas).length)
  await expect(page.getByRole('button', { name: 'Página siguiente' })).toHaveAttribute('aria-disabled', 'true')
  // Cierra y vuelve a abrir en la última página vista.
  await page.getByRole('button', { name: 'Cerrar el diario' }).click()
  await expect(page.locator('.marco')).toBeFocused()
  await abrirDiario.click()
  await expect(page.getByText(`${total + 2} de ${total + 2}`)).toBeVisible()
  await page.keyboard.press('Escape')

  // Desde lejos, la foto en grande de un lugar encontrado lleva caminando hasta él.
  await expect(camara(page)).toBeVisible()
  await caminarHasta(page, vecino.posicion, RADIO_DE_SALUDO)
  await expect(camara(page)).toHaveCount(0)
  await page.locator('.bandeja').click()
  await expect(page.getByRole('button', { name: 'Ir al lugar' })).toHaveCount(0)
  const indice = lugares.indexOf(lugar)
  for (let i = 0; i < indice; i++) await page.getByRole('button', { name: 'Foto siguiente' }).click()
  await revisarPantalla(page)
  await page.getByRole('button', { name: 'Ir al lugar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(camara(page)).toBeVisible()
  await expect(anuncio(page)).toContainText('Podés abrir la cámara.')
  await page.locator('.bandeja').click()
  for (let i = 0; i < indice; i++) await page.getByRole('button', { name: 'Foto siguiente' }).click()
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Abrir la cámara' })).toBeVisible()
  // Y desde ahí se llega a su página.
  await page.getByRole('button', { name: 'Ver en el diario' }).click()
  await expect(page.getByRole('heading', { name: lugar.nombre })).toBeFocused()
  expect(problemas).toEqual([])
})

test('sacar la foto: se guarda en el acto, se revela una sola vez y queda en el diario', async ({ page, baseURL }) => {
  const problemas = vigilar(page, baseURL)
  const paisajes: string[] = []
  page.on('request', (pedido) => {
    if (pedido.url().includes('/paisajes/')) paisajes.push(pedido.url())
  })
  await crearPersonaje(page)
  const [lugar, segundo] = lugares
  if (!lugar || !segundo) throw new Error('faltan lugares')
  await expect(camara(page)).toHaveCount(0)
  expect(paisajes).toEqual([])
  await caminarHasta(page, lugar.llegada, RADIO_DE_LLEGADA)
  await camara(page).click()
  await expect(disparador(page)).toBeEnabled()
  expect(new Set(paisajes).size).toBe(1)
  await revisarPantalla(page)
  await revisarAnonimato(page)

  // Tocar antes de tiempo solo repite la ayuda, y el texto nunca pisa el visor.
  const ayuda = page.locator('.ayuda p:not(.reserva)')
  await expect(ayuda).toHaveText(`Pista: ${lugar.paisaje.ayuda}`)
  await disparador(page).click()
  await expect(ayuda).toHaveClass('insiste')
  await expect(ayuda).toHaveText(/Probá un poco más/, { timeout: 25_000 })
  const visor = await page.locator('.visor').boundingBox()
  const cartel = await ayuda.boundingBox()
  expect((cartel?.y ?? 0) + (cartel?.height ?? Infinity)).toBeLessThanOrEqual(visor?.y ?? 0)

  // Volver deja todo como estaba.
  const antes = await guardada(page)
  await page.getByRole('button', { name: 'Volver al mapa' }).click()
  await expect(page.locator('.marco')).toBeFocused()
  expect(await guardada(page)).toEqual(antes)

  await fotografiar(page, lugar)
  // La foto se está revelando y ya está guardada.
  await expect(page.locator('.humedad')).toHaveCount(1)
  expect((await guardada(page)).lugares[lugar.id]).toBe('revelado')
  expect((await guardada(page)).buscado).toBe(segundo.id)
  await expect(page.locator('.humedad')).toHaveCount(0, { timeout: 10_000 })
  await expect(page.getByText(lugar.relato)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Así llegué a esta foto' })).toHaveAttribute('href', lugar.enlace)
  await expect(page.locator('.sello')).toContainText(lugar.toma.hora)
  await revisarPantalla(page)
  await revisarAnonimato(page)

  // Ya revelada, tocarla la abre sola y entera.
  const foto = page.getByRole('button', { name: /^Ver en grande/ })
  await foto.click()
  const grande = page.getByRole('dialog').getByRole('img')
  await expect(grande).toBeInViewport({ ratio: 1 })
  const proporcion = await grande.evaluate((e) => {
    const { width, height } = e.getBoundingClientRect()
    const { naturalWidth, naturalHeight } = e as HTMLImageElement
    return width / height / (naturalWidth / naturalHeight)
  })
  expect(proporcion).toBeCloseTo(1, 1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(foto).toBeFocused()

  await page.reload()
  await expect(page.locator('.marco canvas')).toBeVisible()
  await page.getByRole('button', { name: 'Diario' }).click()
  await siguientePagina(page)
  await page.locator('.cuadro').first().click()
  await expect(page.getByRole('heading', { name: lugar.nombre })).toBeFocused()
  await expect(page.getByText(lugar.relato)).toBeVisible()
  await expect(page.locator('.humedad')).toHaveCount(0)
  expect(new Set(paisajes).size).toBe(1)
  expect(problemas).toEqual([])
})

test('si el paisaje no carga, se explica y se puede reintentar; con menos movimiento no hay fundido', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/paisajes/*', (ruta) => ruta.abort())
  await crearPersonaje(page)
  const [lugar] = lugares
  if (!lugar) throw new Error('falta un lugar')
  await caminarHasta(page, lugar.llegada, RADIO_DE_LLEGADA)
  await camara(page).click()
  await expect(page.getByRole('alert')).toContainText('No pudimos cargar el paisaje')
  await revisarPantalla(page)
  await page.getByRole('button', { name: 'Volver al mapa' }).click()
  await camara(page).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.unroute('**/paisajes/*')
  await page.getByRole('button', { name: 'Reintentar' }).click()
  await expect(disparador(page)).toBeEnabled()
  await encuadrar(page, lugar)
  await disparador(page).click()
  await expect(page.getByText(lugar.relato)).toBeVisible()
  await expect(page.locator('.humedad, .destello')).toHaveCount(0)
})

test('con los dedos: el zoom de la cámara y las páginas del diario', async ({ page }) => {
  await crearPersonaje(page)
  const [lugar] = lugares
  if (!lugar) throw new Error('falta un lugar')
  await caminarHasta(page, lugar.llegada, RADIO_DE_LLEGADA)
  const cdp = await page.context().newCDPSession(page)
  const dedos = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...puntos: [x: number, y: number][]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: puntos.map(([x, y], id) => ({ x, y, id })) })

  await camara(page).click()
  await expect(disparador(page)).toBeEnabled()
  expect(await zoom(page)).toBeCloseTo(ZOOM.inicial)
  await dedos('touchStart', [120, 300])
  await dedos('touchStart', [120, 300], [240, 300])
  await dedos('touchMove', [140, 300], [220, 300])
  await dedos('touchEnd')
  await expect.poll(() => zoom(page)).toBeLessThan(1)
  await page.keyboard.press('Escape')

  // De costado pasa la página; hacia abajo la desplaza, aunque el dedo se tuerza un poco.
  await page.getByRole('button', { name: 'Diario' }).click()
  const deslizar = async (desde: [number, number], hasta: [number, number]) => {
    await dedos('touchStart', desde)
    for (let i = 1; i <= 8; i++) {
      const en = (eje: 0 | 1) => desde[eje] + ((hasta[eje] - desde[eje]) * i) / 8
      await dedos('touchMove', [en(0), en(1)])
    }
    await dedos('touchEnd')
  }
  const hoja = page.locator('.hoja')
  await expect(page.getByRole('heading', { name: textos.titulo })).toBeFocused()
  await deslizar([200, 500], [120, 250])
  await expect.poll(() => hoja.evaluate((e) => e.scrollTop)).toBeGreaterThan(100)
  await expect(page.getByRole('heading', { name: textos.titulo })).toHaveCount(1)
  await deslizar([280, 300], [120, 320])
  await expect(page.getByRole('heading', { name: 'El rollo' })).toBeFocused()
  // Deslizar sobre una foto no la abre, y vuelve a la página anterior.
  await deslizar([100, 420], [260, 420])
  await expect(page.getByRole('heading', { name: textos.titulo })).toBeFocused()
  await deslizar([100, 420], [260, 420])
  await expect(page.getByRole('heading', { name: textos.titulo })).toHaveCount(1)
})

test('encontrar todos los lugares, revelarlos, ver el final y comenzar de nuevo', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(180_000)
  const problemas = vigilar(page, baseURL)
  await crearPersonaje(page)
  const claroInicial = (await guardada(page)).despejado.length
  for (const lugar of lugares) {
    await expect(page.getByRole('button', { name: 'Ver el final' })).toHaveCount(0)
    await caminarHasta(page, lugar.llegada, RADIO_DE_LLEGADA)
    await fotografiar(page, lugar)
    // Tocar la foto adelanta el final del revelado.
    await page.getByRole('button', { name: /^Terminar de revelar/ }).click()
    await expect(page.locator('.humedad')).toHaveCount(0)
    expect((await guardada(page)).lugares[lugar.id]).toBe('revelado')
    if (lugar !== lugares.at(-1)) await page.getByRole('button', { name: 'Cerrar el diario' }).click()
  }
  await expect(page.getByRole('button', { name: 'Ver el final' })).toBeVisible()
  await revisarPantalla(page)
  for (let i = 0; i < total; i++) await page.keyboard.press('ArrowLeft')
  await expect(page.getByRole('heading', { name: 'El rollo' })).toBeFocused()
  await expect(page.getByText(`${total} de ${total}`)).toBeVisible()
  await revisarAnonimato(page)
  const cargadas = page.locator('.tira img')
  await expect(cargadas).toHaveCount(total)
  await expect
    .poll(() => cargadas.evaluateAll((fotos) => fotos.every((f) => (f as HTMLImageElement).naturalWidth > 0)))
    .toBe(true)

  await page.getByRole('button', { name: 'Cerrar el diario' }).click()
  await expect(page.locator('.bandeja')).toHaveCount(0)
  await expect(camara(page)).toHaveCount(0)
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
  await page.getByRole('dialog').getByRole('button', { name: 'Abrir la cámara' }).click()
  await expect(disparador(page)).toBeEnabled()
  await encuadrar(page, elegida)
  await disparador(page).click()
  await expect(page.getByText(elegida.relato)).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar el diario' }).click()
  await expect(bandeja).toContainText(siguiente.pista)
  await expect(cercania(page)).toHaveText('Todavía está lejos')

  await page.reload()
  await expect(page.locator('.marco canvas')).toBeVisible()
  await expect(bandeja).toContainText(siguiente.pista)
  await expect(cercania(page)).toHaveText('Todavía está lejos')
  await page.getByRole('button', { name: 'Diario' }).click()
  await siguientePagina(page)
  await expect(page.locator('.cuadro', { hasText: 'La que buscás' })).toContainText(`Foto ${indice + 2}`)
  await page.locator('.cuadro', { hasText: 'La que buscás' }).click()
  await page.getByRole('button', { name: 'Volver al mapa' }).click()
  await expect(bandeja).toBeVisible()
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
  await page.getByRole('button', { name: 'Diario' }).click()
  await expect(page.getByText(`0 de ${total}`)).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('si el dispositivo no puede mostrar el mapa, se explica y se puede ver el diario', async ({ page }) => {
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
  await page.getByRole('button', { name: 'Diario' }).click()
  await expect(page.getByText('El diario de Ana')).toBeVisible()
})

test('una partida corta solo con el teclado, con la cámara y el diario', async ({ page }) => {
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
  await expect(dialogo.getByRole('button', { name: 'Abrir la cámara' })).toBeFocused()
  // El lugar se encuentra antes de llegar al cruce: hay que esperar a que termine esa cuadra.
  await page.waitForTimeout(4000)
  const antesDeMirar = await dondeEsta(page)
  await tecla('ArrowRight')
  await expect(dialogo.getByRole('heading', { level: 2 })).toHaveText(`Foto 2 de ${total}`)
  await tecla('Escape')
  await expect(bandeja).toBeFocused()
  expect(await dondeEsta(page)).toEqual(antesDeMirar)

  // El botón de la cámara está justo antes que la bandeja.
  const [lugar] = lugares
  if (!lugar) throw new Error('falta un lugar')
  await tecla('Shift+Tab')
  await expect(camara(page)).toBeFocused()
  await tecla('Enter')
  await expect(page.locator('.escena')).toBeFocused()
  await expect(disparador(page)).toBeEnabled()
  const dicho = page.locator('.camara .solo-lectores[role=status]')
  await expect(dicho).toContainText(lugar.paisaje.ayuda)
  // La barra antes de tiempo no saca nada.
  await tecla('Space')
  await expect(page.locator('.escena')).toBeFocused()
  const { inicio } = lugar.paisaje
  const pasos = (distancia: number, hacia: string, hastaAlla: string) =>
    Array.from({ length: Math.round(Math.abs(distancia) / 40) }, () => (distancia > 0 ? hacia : hastaAlla))
  await tecla(...pasos(inicio.x, 'ArrowLeft', 'ArrowRight'))
  await expect(dicho).toContainText('Falta mirar más')
  await tecla(...pasos(inicio.y, 'ArrowUp', 'ArrowDown'))
  await expect(dicho).toContainText('El centro está bien. Alejá un poco el zoom.')
  await tecla('-', '-', '-', '-', '-', '-')
  await expect(dicho).toContainText('¡Ese es el encuadre!')
  await tecla('Tab', 'Tab')
  await expect(disparador(page)).toBeFocused()
  await tecla('Enter')

  // Se abre el diario en su página, con el foco en el título.
  await expect(page.getByRole('heading', { name: lugar.nombre })).toBeFocused()
  expect((await guardada(page)).lugares[lugar.id]).toBe('revelado')
  await tecla('ArrowRight')
  await expect(page.getByRole('heading', { name: '¿Dónde es esto?' })).toBeFocused()
  await tecla('ArrowLeft', 'ArrowLeft')
  await expect(page.getByRole('heading', { name: 'El rollo' })).toBeFocused()
  await expect(page.getByText(`1 de ${total}`)).toBeVisible()
  await tecla('Tab', 'Enter')
  await expect(page.getByRole('heading', { name: lugar.nombre })).toBeFocused()
  await tecla('Shift+Tab', 'Enter')
  await expect(page.getByRole('dialog', { name: 'Foto en grande' })).toBeVisible()
  // Con la foto abierta, las teclas son de ella: ni pasan de página ni cierran el diario.
  await tecla('ArrowRight', 'Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: lugar.nombre })).toBeVisible()
  await tecla('Escape')
  await expect(page.locator('.marco')).toBeFocused()
  expect(await dondeEsta(page)).toEqual(antesDeMirar)
})
