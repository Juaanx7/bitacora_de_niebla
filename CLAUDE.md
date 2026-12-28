# Bitácora de Niebla

Juego web tranquilo de exploración y fotografía en San Marcos Sierras. Se construye en 7 etapas; está hecha la 1 (base). El mapa, la cámara y el diario todavía son pantallas provisorias. `materiales/` es la referencia de estilo y recorrido: su código es descartable y no se copia.

## Reglas del juego

- No hay derrotas, reloj, energía ni castigos.
- Cada lugar pasa por `pendiente` → `encontrado` → `revelado`. Nunca retrocede, salvo al comenzar de nuevo.
- Los tres caminos comparten mapa, fotos y dificultad. Solo cambia la ayuda.
- El fotógrafo es anónimo hasta el final: su nombre no aparece antes en pantalla, título, metadatos ni textos alternativos. Única excepción: el campo `enlace`, detrás de «Así llegué a esta foto», en una foto ya revelada.
- El crédito del mapa va solo en la pantalla final, en letra pequeña.
- El texto alternativo de una foto dañada no revela el lugar.
- Textos visibles en español rioplatense, con voseo. El código también se nombra en español.
- Sin servidor, cuentas, analítica ni pedidos a otros sitios. Las tipografías van incluidas.

## Carpetas

- `contenido/`: fichas en JSON. `public/fotos/`: fotos reales y dañadas.
- `src/reglas/`: TypeScript puro. No importa nada de afuera de su carpeta; sin navegador, fechas ni azar.
- `src/contenido/`: valida las fichas y las entrega con tipos.
- `src/progreso/`: guarda la partida detrás de la interfaz `Progreso`. Es la única carpeta que toca el almacenamiento del navegador.
- `src/pantallas/`: React. Los cambios de la partida pasan por `usePartida`.
- `src/mundo/`: vacía; será PixiJS.
- `herramientas/contenido.ts`: complemento de Vite que frena la compilación si una ficha tiene un error.
- `pruebas/`: Vitest. `pruebas/e2e/`: Playwright.

ESLint hace cumplir los límites de `reglas` y del almacenamiento.

## Cómo se trabaja

- **Sumar un lugar:** una ficha en `contenido/lugares.json` y sus dos fotos en `public/fotos/`. Ningún archivo de `src/` nombra un lugar ni supone cuántos hay. El `id` no se cambia después de publicar, porque las partidas guardadas lo usan.
- **Acciones:** `aplicar(partida, accion)` devuelve la misma referencia si la acción está repetida, es inválida o llega fuera de orden. Por eso `===` alcanza para saber si hubo un cambio.
- **Cambiar la forma de la partida:** subir `VERSION_ACTUAL` en `src/progreso/formato.ts`, agregar la conversión en `CONVERSIONES` y ajustar `esPartida`.
- **Estilo:** bosque `#26382f`, noche `#1d3345`, papel `#f8efdb`, carpa `#ea6f2b`. El naranja es solo para lo que se puede tocar o descubrir. Todo tiene que andar a 360 px y con teclado; controles de 44 px o más y foco visible.

## Comandos

- `npm run dev`: desarrollo. `npm run dev:red`: lo mismo, visible desde el celular en la misma red.
- `npm run build`, `npm run tipos`, `npm run lint`, `npm test`, `npm run e2e`.

TypeScript queda en 6.0 mientras `typescript-eslint` no admita la 7. La primera vez, Playwright necesita `npx playwright install chromium`.
