import { expect, test, type Page } from '@playwright/test'
import { leerFuentes } from '../../herramientas/contenido'
import { validarContenido } from '../../src/contenido/validar'

const { lugares, vecinos, textos } = validarContenido(leerFuentes(process.cwd()))
const total = lugares.length

/** Nada se sale de los 360 px y todo lo que se toca mide 44 px o más. */
async function revisarPantalla(page: Page) {
  const problemas = await page.evaluate(() => {
    const lista: string[] = []
    if (document.documentElement.scrollWidth > window.innerWidth) lista.push('hay desborde horizontal')
    for (const control of document.querySelectorAll('button, a, input:not([type=radio]), .opcion')) {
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

async function crearPersonaje(page: Page) {
  await page.getByRole('button', { name: 'Leer la nota' }).click()
  await page.getByRole('button', { name: 'Agarrar la cámara' }).click()
  await page.getByLabel('Tu nombre').fill('Ana')
  await page.getByRole('radio', { name: /Observador/ }).check()
  await page.getByRole('button', { name: 'Salir a caminar' }).click()
  await expect(page.getByRole('heading', { name: 'El rollo de Ana' })).toBeVisible()
}

async function revelar(page: Page, numero: number) {
  await page.getByRole('button', { name: `Encontrar la foto ${numero}`, exact: true }).click()
  await page.getByRole('button', { name: `Revelar la foto ${numero}`, exact: true }).click()
}

test('una partida entera, del comienzo al final y otra vez al comienzo', async ({ page, baseURL }) => {
  const ajenos: string[] = []
  const errores: string[] = []
  page.on('request', (pedido) => {
    if (!pedido.url().startsWith(baseURL ?? '') && !pedido.url().startsWith('data:')) ajenos.push(pedido.url())
  })
  page.on('pageerror', (error) => errores.push(error.message))
  page.on('console', (mensaje) => {
    if (mensaje.type() === 'error') errores.push(mensaje.text())
  })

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

  await expect(page.getByText(`0 de ${total}`)).toBeVisible()
  await revisarPantalla(page)
  await revisarAnonimato(page)
  for (const { nombre } of lugares) {
    await expect(page.getByRole('heading', { name: nombre })).toHaveCount(0)
    await expect(page.getByAltText(nombre)).toHaveCount(0)
  }

  // Hablar con un vecino deja su dato en la ficha y devuelve el foco al botón.
  const [vecino] = vecinos
  if (!vecino) throw new Error('hace falta un vecino')
  const saludo = page.getByRole('button', { name: `Hablar con ${vecino.nombre}` })
  await saludo.click()
  for (let i = 1; i < vecino.dialogo.length; i++) await page.getByRole('button', { name: 'Seguir' }).click()
  await page.getByRole('button', { name: '¡Gracias!' }).click()
  await expect(saludo).toBeFocused()
  const pistas = Object.values(vecino.pistas)
  await expect(page.getByText(`${vecino.nombre} dice:`)).toHaveCount(pistas.length)

  await revelar(page, 1)
  const primero = lugares[0]
  if (!primero) throw new Error('hace falta un lugar')
  await expect(page.getByText(primero.relato)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Así llegué a esta foto' })).toHaveAttribute('href', primero.enlace)
  await revisarAnonimato(page)

  await page.reload()
  await expect(page.getByRole('heading', { name: 'El rollo de Ana' })).toBeVisible()
  await expect(page.getByText(`1 de ${total}`)).toBeVisible()
  await expect(page.getByText(primero.relato)).toBeVisible()

  for (let numero = 2; numero <= total; numero++) await revelar(page, numero)
  await expect(page.getByText(`${total} de ${total}`)).toBeVisible()
  await revisarAnonimato(page)
  const cargadas = page.locator('.rollo img')
  await expect(cargadas).toHaveCount(total)
  await expect
    .poll(() => cargadas.evaluateAll((fotos) => fotos.every((f) => (f as HTMLImageElement).naturalWidth > 0)))
    .toBe(true)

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

  expect(ajenos).toEqual([])
  expect(errores).toEqual([])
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
  await crearPersonaje(page)
  await revelar(page, 1)
  await expect(page.getByText(`1 de ${total}`)).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('se puede llegar al rollo solo con el teclado', async ({ page }) => {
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
  await expect(page.getByRole('heading', { name: 'El rollo de Ana' })).toBeFocused()
  await tecla('Tab')
  await expect(page.locator(':focus')).toHaveCSS('outline-style', 'solid')
})
