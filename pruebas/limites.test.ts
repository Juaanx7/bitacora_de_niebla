import { ESLint } from 'eslint'
import { expect, it } from 'vitest'

const eslint = new ESLint()

async function reglasRotas(archivo: string, codigo: string) {
  const [resultado] = await eslint.lintText(codigo, { filePath: archivo })
  return resultado?.messages.map((mensaje) => mensaje.ruleId) ?? []
}

it.each([
  ['src/reglas/x.ts', "import '../contenido'", 'no-restricted-imports'],
  ['src/reglas/x.ts', "import './../progreso'", 'no-restricted-imports'],
  ['src/reglas/x.ts', "import 'react'", 'no-restricted-imports'],
  ['src/reglas/x.ts', 'export const x = Date.now()', 'no-restricted-globals'],
  ['src/reglas/x.ts', 'export const x = Math.random()', 'no-restricted-properties'],
  ['src/pantallas/x.tsx', "localStorage.getItem('x')", 'no-restricted-globals'],
  ['src/pantallas/x.tsx', "window.localStorage.getItem('x')", 'no-restricted-properties'],
  ['src/pantallas/x.tsx', "document.cookie = 'x'", 'no-restricted-properties'],
])('ESLint frena en %s: %s', async (archivo, codigo, regla) => {
  expect(await reglasRotas(archivo, codigo)).toContain(regla)
})

it('ESLint deja a progreso usar el almacenamiento y a reglas importar lo suyo', async () => {
  expect(await reglasRotas('src/progreso/x.ts', "localStorage.getItem('x')")).toEqual([])
  expect(await reglasRotas('src/reglas/x.ts', "export * from './partida.ts'")).toEqual([])
})
