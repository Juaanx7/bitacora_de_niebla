# Bitácora de Niebla

Juego web tranquilo de exploración y fotografía en San Marcos Sierras. Se construye en 7 etapas; están hechas la 1 (base), la 2 (mapa), la 3 (rollo y pistas) y la 4 (cámara y diario). `materiales/` es la referencia de estilo y recorrido: su código es descartable y no se copia.

## Reglas del juego

- No hay derrotas, reloj, energía ni castigos.
- Cada lugar pasa por `pendiente` → `encontrado` → `revelado`. Nunca retrocede, salvo al comenzar de nuevo.
- Los tres caminos comparten mapa, fotos y dificultad. Solo cambia la ayuda.
- El fotógrafo es anónimo hasta el final: su nombre no aparece antes en pantalla, título, metadatos ni textos alternativos. Única excepción: el campo `enlace`, detrás de «Así llegué a esta foto», en una foto ya revelada.
- Siempre se busca una foto, salvo con todo revelado. Encontrar otro lugar o mirar otra foto no cambia la búsqueda; revelar la buscada pasa a la siguiente sin revelar.
- El aviso de cercanía orienta, no resuelve: sin flechas, brújula, metros ni línea hacia el lugar.
- Una foto se revela solo sacándola con la cámara, con el encuadre bien. El encuadre perdona: es un gusto, no un examen.
- La niebla que se abrió no se vuelve a cerrar, salvo al comenzar de nuevo.
- El crédito del mapa va solo en la pantalla final, en letra pequeña.
- El texto alternativo de una foto dañada no revela el lugar.
- Textos visibles en español rioplatense, con voseo. El código también se nombra en español.
- Sin servidor, cuentas, analítica ni pedidos a otros sitios. Las tipografías van incluidas.

## Carpetas

- `contenido/`: fichas en JSON, y `mapa.json` con las calles, el río y las casas reales. `public/fotos/`: fotos reales y dañadas. `public/dibujos/`: figuras del mapa, a 2 píxeles por unidad. `public/paisajes/`: los paisajes que se encuadran con la cámara. `public/adornos/`: dibujitos en tinta del diario.
- `src/reglas/`: TypeScript puro. No importa nada de afuera de su carpeta; sin navegador, fechas ni azar.
- `src/contenido/`: valida las fichas y las entrega con tipos. `mapa.ts` se carga recién con el mundo, para no demorar el inicio.
- `src/progreso/`: guarda la partida detrás de la interfaz `Progreso`. Es la única carpeta que toca el almacenamiento del navegador.
- `src/camara/`: la cuenta del encuadre (`encuadre.ts`) y sus textos (`ayuda.ts`), puros y con pruebas en `pruebas/camara.test.ts`; `paisaje.ts` descarga y pinta.
- `src/pantallas/`: React. Los cambios de la partida pasan por `usePartida`.
- `src/mundo/`: el mapa en PixiJS, sin React. Ver «El mundo».
- `herramientas/contenido.ts`: complemento de Vite que frena la compilación si una ficha tiene un error. `medidas.ts` lee el tamaño de los WebP y JPEG.
- `pruebas/`: Vitest. `pruebas/e2e/`: Playwright.

ESLint hace cumplir los límites de `reglas`, de `mundo` y del almacenamiento.

## Rollo y pistas

- **Orden del rollo:** es el de las claves de `partida.lugares`, que `ajustarAlContenido` rehace según el campo `orden` cada vez que se carga. También es lo que repara `buscado` si la foto ya no existe. Las páginas del diario siguen el mismo orden.
- **Cercanía:** `cercania.ts` elige el aviso y `medirDesde` (`red.ts`) prepara una vez las distancias por las calles; consultarlas cuesta dos sumas. Acercarse cambia el aviso justo en el límite; alejarse, 30 unidades después. Estar a 40 en línea recta de un lugar encontrado también es «¡Es acá!», porque así se encuentra. Los textos están en `src/pantallas/avisos.ts`.
- **`FotoEnGrande`** se abre desde la bandeja, para fotos dañadas y reveladas. Lleva a la cámara si se está en el lugar, o camina hasta él si ya se encontró. La foto se achica hasta 200 px para que la pista entre siempre.
- **Avisos en el mapa:** `anunciar` es solo para lectores de pantalla; `avisar` suma además un cartel (`Mensajes.tsx`). Los carteles esperan mientras hay un diálogo abierto.
- **Pie del mapa:** lo que se ponga dentro de `.base` se mide solo y la cámara lo tiene en cuenta (orden `dejarLibre`). Detrás de la bandeja se puede ver un poco más allá del borde de abajo del mundo.

## Cámara y diario

- **Cuándo se puede:** el suceso `aca` del mundo trae los lugares encontrados y sin revelar en los que se está, con el mismo criterio de «¡Es acá!». Si hay dos, gana la foto buscada. Sin mapa no hay cámara.
- **Encuadre:** la mirada es el píxel de la imagen que está en el centro del visor, más el zoom; 1 es el de la foto real. Los márgenes y los límites del zoom están arriba de `encuadre.ts`.
- **Dibujo:** el paisaje se pinta una sola vez en un `<canvas>` 2D y después se mueve solo con `transform`, una vez por cuadro. No usa PixiJS: así no hay un segundo contexto de video al lado del mapa. Lo que cambia en cada cuadro vive en referencias, no en el estado de React.
- **Memoria:** el paisaje se descarga recién cuando hace falta, se guarda solo el último sin descomprimir, y al salir el lienzo se achica a 0 para soltar la memoria en el acto.
- **Campo:** en pantallas mucho más largas que la imagen, el paisaje se recorta arriba y abajo (`campo`). Así ningún zoom muestra el borde de la imagen y el encuadre exacto siempre se alcanza.
- **Revelar:** al sacar la foto se guarda en el acto; el destello y el fundido son solo para mirar, una vez, y no aparecen con movimiento reducido.
- **`Diario`** muestra una página por vez: portada, rollo y una por foto. La última página vista se recuerda mientras el juego está abierto; no está en la partida. Una foto sin encontrar solo lleva `ADORNOS_GENERALES`, y nunca los de su ficha, para no delatar el lugar.
- **`LoRevelado`** es lo que se cuenta de una foto revelada, con «Así llegué a esta foto». Lo comparten el diario y la foto en grande.

## El mundo

- `Mapa.tsx` lo carga con `import('../mundo')` y habla con él así: `actualizar(partida)` y `ordenar(orden)` hacia adentro, `alOcurrir(suceso)` hacia afuera. El mundo no cambia la partida: avisa, y la pantalla aplica las acciones.
- Al ir a la cámara, al diario o al final, el mapa queda oculto y en pausa, no se destruye.
- **Coordenadas:** la partida y las fichas guardan solo longitud y latitud. `proyeccion.ts` las pasa a unidades de mapa (2700 × 2420), que no se guardan nunca. Radios, velocidad y anchos de calle están en `medidas.ts`.
- **Lógica sin dibujo**, con pruebas en `pruebas/mundo.test.ts`: `proyeccion`, `red` (calles y rutas), `caminata`, `niebla`, `paisaje` (qué va dónde, con semilla fija), `camara`, `cercania` y `resolucion`. El resto pinta.
- **Capas**, de abajo hacia arriba: suelo (se pinta una vez, en baldosas), rótulos, figuras ordenadas por altura, niebla y carteles.
- **Niebla:** `despejado` es una lista de celdas de una grilla geográfica fija (`src/reglas/niebla.ts`). Cambiar esa grilla rompe las partidas guardadas.
- **Fluidez:** nada se sube a la placa ni se recalcula entero mientras se camina. `llenarLaPlaca` sube todas las texturas al preparar, y `Mascara` rehace solo la zona que cambia. `resolucion.ts` baja de 2 a 1,5 o 1,25 píxeles por punto si los cuadros tardan, y vuelve atrás si no sirvió. Con `?medir` en la dirección aparece un medidor (`medidor.ts`), que sin eso no se carga.
- Se camina solo por la parte de las calles que queda dentro del mundo. `mapa.json` trae algunas que siguen hasta 85 unidades más allá.
- En «Ver todo el mapa» no se dibujan los lugares pendientes, aunque su niebla esté abierta.

## Cómo se trabaja

- **Sumar un lugar:** una ficha en `contenido/lugares.json`, sus dos fotos en `public/fotos/`, su dibujo en `public/dibujos/` y su paisaje (ver «Sumar un paisaje»). `llegada` tiene que quedar sobre una calle caminable. Ningún archivo de `src/` nombra un lugar ni supone cuántos hay. El `id` no se cambia después de publicar, porque las partidas guardadas lo usan.
- **Sumar un paisaje:** una imagen WebP o JPEG en `public/paisajes/`, y en la ficha `paisaje` y `adornos`. `encuadre` es el rectángulo de la foto real, en píxeles de la imagen: tiene que caber entero y tener la proporción de la foto, con 1 % de margen. `inicio` es cuánto se corre la cámara al abrir, desde el centro del encuadre, y tiene que quedar fuera del margen. `ayuda` va en minúscula y sin punto, porque se lee «Pista: … . Probá…». Conviene dejar imagen de sobra alrededor del encuadre. `adornos` son dos archivos de `public/adornos/`. La compilación controla los archivos, las medidas y la proporción; que el dibujo se parezca a la foto se mira a ojo.
- **Acciones:** `aplicar(partida, accion)` devuelve la misma referencia si la acción está repetida, es inválida o llega fuera de orden. Por eso `===` alcanza para saber si hubo un cambio.
- **Cambiar la forma de la partida:** subir `VERSION_ACTUAL` en `src/progreso/formato.ts`, agregar la conversión en `CONVERSIONES` y ajustar `esPartida`. Hoy es la 3.
- **Estilo:** bosque `#26382f`, noche `#1d3345`, papel `#f8efdb`, carpa `#ea6f2b`. El naranja es solo para lo que se puede tocar o descubrir. Todo tiene que andar a 360 px y con teclado; controles de 44 px o más y foco visible. Las pantallas y los diálogos van centrados; solo el texto de los tres caminos va a la izquierda.

## Comandos

- `npm run dev`: desarrollo. `npm run dev:red`: lo mismo, visible desde el celular en la misma red. `npm run preview:red`: la versión compilada, para juzgar la fluidez en el celular.
- `npm run build`, `npm run tipos`, `npm run lint`, `npm test`, `npm run e2e`.
- `npm run e2e` compila y usa el puerto 4173, así que antes hay que cortar `npm run preview:red`. En la PC de Juan las conexiones a localhost a veces se congelan 10 segundos, con cualquier servidor: por eso las esperas son largas. Una demora así no es del mapa.

TypeScript queda en 6.0 mientras `typescript-eslint` no admita la 7. La primera vez, Playwright necesita `npx playwright install chromium`.
