import { defineConfig, devices } from '@playwright/test'

const PUERTO = 4173

export default defineConfig({
  testDir: 'pruebas/e2e',
  forbidOnly: true,
  fullyParallel: true,
  // Cada página dibuja el mapa sin parar: son pocas a la vez para que no se frenen entre ellas.
  workers: 3,
  // Hay máquinas donde las conexiones locales se congelan unos 10 segundos cada tanto.
  timeout: 90_000,
  expect: { timeout: 30_000 },
  use: {
    baseURL: `http://localhost:${PUERTO}`,
    ...devices['Pixel 7'],
    viewport: { width: 360, height: 740 },
    // Usa la placa de video si hay una; sin este permiso, el mapa se dibuja con el procesador.
    launchOptions: { args: ['--enable-gpu'] },
  },
  webServer: {
    command: `npm run build && npm run preview -- --port ${PUERTO} --strictPort`,
    url: `http://localhost:${PUERTO}`,
    reuseExistingServer: false,
  },
})
