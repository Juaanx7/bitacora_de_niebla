# Bitácora de Niebla

Juego web tranquilo de exploración y fotografía en San Marcos Sierras. Se construye en 7 etapas; están hechas la 1 (base), la 2 (mapa) y la 3 (rollo y pistas). La cámara y el diario todavía son provisorios: «Revelar» es un botón de la foto en grande (`FotoEnGrande.tsx`), solo para lugares encontrados, hasta la etapa 4. `materiales/` es la referencia de estilo y recorrido: su código es descartable y no se copia.

## Reglas del juego

- No hay derrotas, reloj, energía ni castigos.
- Cada lugar pasa por `pendiente` → `encontrado` → `revelado`. Nunca retrocede, salvo al comenzar de nuevo.
- Los tres caminos comparten mapa, fotos y dificultad. Solo cambia la ayuda.
- El fotógrafo es anónimo hasta el final: su nombre no aparece antes en pantalla, título, metadatos ni textos alternativos. Única excepción: el campo `enlace`, detrás de «Así llegué a esta foto», en una foto ya revelada.
- Siempre se busca una foto, salvo con todo revelado. Encontrar otro lugar o mirar otra foto no cambia la búsqueda; revelar la buscada pasa a la siguiente sin revelar.
- El aviso de cercanía orienta, no resuelve: sin flechas, brújula, metros ni línea hacia el lugar.
- La niebla que se abrió no se vuelve a cerrar, salvo al comenzar de nuevo.
- El crédito del mapa va solo en la pantalla final, en letra pequeña.
- El texto alternativo de una foto dañada no revela el lugar.
- Textos visibles en español rioplatense, con voseo. El código también se nombra en español.
- Sin servidor, cuentas, analítica ni pedidos a otros sitios. Las tipografías van incluidas.

## Carpetas

- `contenido/`: fichas en JSON, y `mapa.json` con las calles, el río y las casas reales. `public/fotos/`: fotos reales y dañadas. `public/dibujos/`: figuras del mapa, a 2 píxeles por unidad.
- `src/reglas/`: TypeScript puro. No importa nada de afuera de su carpeta; sin navegador, fechas ni azar.
- `src/contenido/`: valida las fichas y las entrega con tipos. `mapa.ts` se carga recién con el mundo, para no demorar el inicio.
- `src/progreso/`: guarda la partida detrás de la interfaz `Progreso`. Es la única carpeta que toca el almacenamiento del navegador.
- `src/pantallas/`: React. Los cambios de la partida pasan por `usePartida`.
- `src/mundo/`: el mapa en PixiJS, sin React. Ver «El mundo».
- `herramientas/contenido.ts`: complemento de Vite que frena la compilación si una ficha tiene un error.
- `pruebas/`: Vitest. `pruebas/e2e/`: Playwright.

ESLint hace cumplir los límites de `reglas`, de `mundo` y del almacenamiento.

## Rollo y pistas

- **Orden del rollo:** es el de las claves de `partida.lugares`, que `ajustarAlContenido` rehace según el campo `orden` cada vez que se carga. También es lo que repara `buscado` si la foto ya no existe.
- **Cercanía:** `cercania.ts` elige el aviso y `medirDesde` (`red.ts`) prepara una vez las distancias por las calles; consultarlas cuesta dos sumas. Acercarse cambia el aviso justo en el límite; alejarse, 30 unidades después. Estar a 40 en línea recta de un lugar encontrado también es «¡Es acá!», porque así se encuentra. Los textos están en `src/pantallas/avisos.ts`.
- **`FotoEnGrande`** se usa desde la bandeja y desde el rollo, para fotos dañadas y reveladas. La foto se achica hasta 200 px para que la pista entre siempre.
- **Avisos en el mapa:** `anunciar` es solo para lectores de pantalla; `avisar` suma además un cartel (`Mensajes.tsx`). Los carteles esperan mientras hay un diálogo abierto.
- **Pie del mapa:** lo que se ponga dentro de `.base` se mide solo y la cámara lo tiene en cuenta (orden `dejarLibre`). Detrás de la bandeja se puede ver un poco más allá del borde de abajo del mundo.

## El mundo

- `Mapa.tsx` lo carga con `import('../mundo')` y habla con él así: `actualizar(partida)` y `ordenar(orden)` hacia adentro, `alOcurrir(suceso)` hacia afuera. El mundo no cambia la partida: avisa, y la pantalla aplica las acciones.
- Al ir al rollo, el mapa queda oculto y en pausa, no se destruye.
- **Coordenadas:** la partida y las fichas guardan solo longitud y latitud. `proyeccion.ts` las pasa a unidades de mapa (2700 × 2420), que no se guardan nunca. Radios, velocidad y anchos de calle están en `medidas.ts`.
- **Lógica sin dibujo**, con pruebas en `pruebas/mundo.test.ts`: `proyeccion`, `red` (calles y rutas), `caminata`, `niebla`, `paisaje` (qué va dónde, con semilla fija), `camara`, `cercania` y `resolucion`. El resto pinta.
- **Capas**, de abajo hacia arriba: suelo (se pinta una vez, en baldosas), rótulos, figuras ordenadas por altura, niebla y carteles.
- **Niebla:** `despejado` es una lista de celdas de una grilla geográfica fija (`src/reglas/niebla.ts`). Cambiar esa grilla rompe las partidas guardadas.
- **Fluidez:** nada se sube a la placa ni se recalcula entero mientras se camina. `llenarLaPlaca` sube todas las texturas al preparar, y `Mascara` rehace solo la zona que cambia. `resolucion.ts` baja de 2 a 1,5 o 1,25 píxeles por punto si los cuadros tardan, y vuelve atrás si no sirvió. Con `?medir` en la dirección aparece un medidor (`medidor.ts`), que sin eso no se carga.
- Se camina solo por la parte de las calles que queda dentro del mundo. `mapa.json` trae algunas que siguen hasta 85 unidades más allá.
- En «Ver todo el mapa» no se dibujan los lugares pendientes, aunque su niebla esté abierta.

## Cómo se trabaja

- **Sumar un lugar:** una ficha en `contenido/lugares.json`, sus dos fotos en `public/fotos/` y su dibujo en `public/dibujos/`. `llegada` tiene que quedar sobre una calle caminable. Ningún archivo de `src/` nombra un lugar ni supone cuántos hay. El `id` no se cambia después de publicar, porque las partidas guardadas lo usan.
- **Acciones:** `aplicar(partida, accion)` devuelve la misma referencia si la acción está repetida, es inválida o llega fuera de orden. Por eso `===` alcanza para saber si hubo un cambio.
- **Cambiar la forma de la partida:** subir `VERSION_ACTUAL` en `src/progreso/formato.ts`, agregar la conversión en `CONVERSIONES` y ajustar `esPartida`. Hoy es la 3.
- **Estilo:** bosque `#26382f`, noche `#1d3345`, papel `#f8efdb`, carpa `#ea6f2b`. El naranja es solo para lo que se puede tocar o descubrir. Todo tiene que andar a 360 px y con teclado; controles de 44 px o más y foco visible. Las pantallas y los diálogos van centrados; solo el texto de los tres caminos va a la izquierda.

## Comandos

- `npm run dev`: desarrollo. `npm run dev:red`: lo mismo, visible desde el celular en la misma red. `npm run preview:red`: la versión compilada, para juzgar la fluidez en el celular.
- `npm run build`, `npm run tipos`, `npm run lint`, `npm test`, `npm run e2e`.
- `npm run e2e` compila y usa el puerto 4173, así que antes hay que cortar `npm run preview:red`. En la PC de Juan las conexiones a localhost a veces se congelan 10 segundos, con cualquier servidor: por eso las esperas son largas. Una demora así no es del mapa.

TypeScript queda en 6.0 mientras `typescript-eslint` no admita la 7. La primera vez, Playwright necesita `npx playwright install chromium`.
