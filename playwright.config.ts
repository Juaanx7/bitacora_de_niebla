import { defineConfig, devices } from '@playwright/test'

const PUERTO = 4173

export default defineConfig({
  testDir: 'pruebas/e2e',
  forbidOnly: true,
  use: {
    baseURL: `http://localhost:${PUERTO}`,
    ...devices['Pixel 7'],
    viewport: { width: 360, height: 740 },
  },
  webServer: {
    command: `npm run build && npm run preview -- --port ${PUERTO} --strictPort`,
    url: `http://localhost:${PUERTO}`,
    reuseExistingServer: false,
  },
})
