import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { pluginDeContenido } from './herramientas/contenido.ts'

export default defineConfig({
  plugins: [react(), pluginDeContenido()],
  test: { include: ['pruebas/**/*.test.ts'] },
})
