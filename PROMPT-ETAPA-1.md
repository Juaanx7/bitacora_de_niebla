# Bitácora de Niebla. Etapa 1 de 7: Base

Vas a construir la base de un juego web. Trabajá solo en esta etapa. El mapa, la cámara y el diario definitivos vienen después, así que no los adelantes.

Antes de escribir código, leé `materiales/contenido/` y abrí `materiales/boceto/index.html`. El boceto es la referencia de estilo y de recorrido. Su código es descartable: no lo copies a la estructura nueva.

## El juego

Bitácora de Niebla es un juego tranquilo de exploración y fotografía ambientado en San Marcos Sierras, Córdoba, Argentina. El personaje encuentra en la plaza una cámara vieja con un rollo dañado y una nota anónima. Sigue pistas por el pueblo cubierto de niebla, vuelve a tomar cada foto y ve aparecer la fotografía real en un diario de viaje. La primera versión tiene un mapa y seis lugares. La mayoría va a jugar desde el celular.

Reglas que valen para todas las etapas:

- No hay derrotas, reloj, energía ni castigos.
- Cada lugar pasa por tres estados: `pendiente`, `encontrado` y `revelado`. Nunca retrocede, salvo al comenzar de nuevo.
- Los tres caminos (Sociable, Aventurero, Observador) comparten mapa, fotos y dificultad. Solo cambia la ayuda.
- El fotógrafo es anónimo hasta el final. Su nombre no puede aparecer antes, tampoco en el título de la página ni en los metadatos. La única excepción es el campo `enlace` de cada ficha: abre desde la nota discreta «Así llegué a esta foto», al pie de una foto ya revelada.
- El crédito del mapa va solo en la pantalla final, en letra pequeña.
- Los textos visibles van en español rioplatense, con voseo.

## Tecnología

TypeScript en modo estricto, React y Vite, con npm. Vitest para las reglas y Playwright para una prueba de punta a punta. Usá las versiones estables actuales y comprobá que sean compatibles entre sí. PixiJS y el complemento PWA se suman en etapas posteriores: no los instales todavía.

No hay servidor, cuentas, analítica ni pedidos a otros sitios. Las tipografías (Grandstander para títulos y botones, Kalam para lo manuscrito) se incluyen en el proyecto.

## Estructura

```
src/
  reglas/      TypeScript puro. Sin React, sin navegador, sin fechas ni azar propios.
  contenido/   Carga y valida las fichas. Entrega datos con tipos.
  progreso/    Guarda y recupera la partida detrás de una interfaz.
  pantallas/   React.
  mundo/       Vacía por ahora, con un README de una línea. Será PixiJS.
contenido/     lugares.json, vecinos.json, textos.json
public/fotos/  fotos reales y dañadas
```

`reglas` no importa nada de las demás carpetas. `pantallas` nunca usa el almacenamiento del navegador en forma directa. Hacé cumplir estos dos límites con una regla de ESLint.

## Qué construir

### 1. Contenido

Copiá los tres archivos de `materiales/contenido/` y las fotos. Validá las fichas al compilar y en las pruebas. Un error tiene que decir qué archivo, qué ficha y qué campo falla. Controlá por lo menos:

- identificadores únicos y campos obligatorios;
- que cada foto nombrada exista;
- que cada pista de un vecino apunte a un lugar real.

Sumar un lugar tiene que consistir en agregar una ficha y sus dos fotos. Por eso, ningún archivo de `src/` puede nombrar un lugar concreto ni suponer que son seis.

### 2. Reglas

Modelá la partida y sus cambios como funciones puras: reciben la partida y una acción, y devuelven una partida nueva. La partida guarda:

- si ya se vio la introducción;
- el personaje: nombre, apariencia y camino;
- el estado de cada lugar;
- los vecinos con los que ya se habló;
- la última posición en el mapa, que puede faltar;
- si ya se vio el final.

Acciones: terminar la introducción, crear el personaje, encontrar un lugar, revelar una foto, hablar con un vecino, mover al personaje, ver el final y comenzar de nuevo. Una acción repetida o fuera de orden no rompe nada y devuelve la misma partida. No se puede revelar un lugar que no fue encontrado. El final se habilita cuando todos los lugares del contenido están revelados.

### 3. Progreso

Definí una interfaz asíncrona con cargar, guardar y borrar. La primera implementación usa el almacenamiento del dispositivo; más adelante habrá otra que sincronice con una cuenta.

- Cada partida guardada lleva un número de versión, con un lugar claro para convertir versiones viejas.
- Si lo guardado está dañado, el juego arranca de cero sin mostrar un error técnico y conserva una copia de lo dañado.
- Si lo guardado viene de una versión más nueva, no lo sobrescribas.
- Si se suma un lugar nuevo al contenido, una partida vieja lo recibe como `pendiente`.
- Si el dispositivo no permite guardar, se puede jugar igual y se avisa una sola vez.

### 4. Pantallas provisorias

Hacé lo mínimo para recorrer toda la partida, ya con la paleta y las tipografías:

1. **Introducción:** los textos de `textos.json`, en dos pasos.
2. **Personaje:** nombre, una de tres apariencias simples y uno de los tres caminos.
3. **Rollo:** la lista de lugares con su foto dañada y su pista. Botones provisorios «Encontrar» y «Revelar» reemplazan por ahora al mapa y la cámara. Al revelar, se ve la foto real con su relato. También se puede hablar con cada vecino.
4. **Final:** el cierre con la bio, los enlaces y el crédito del mapa. Incluye el botón «Comenzar de nuevo desde cero», que pide confirmación.

Paleta: verde bosque `#26382f`, azul noche `#1d3345`, papel crema `#f8efdb` y naranja carpa `#ea6f2b`. El naranja queda reservado para lo que se puede tocar o descubrir.

Todo tiene que andar con el dedo en una pantalla de 360 px de ancho y con teclado en la computadora. Los controles miden 44 px o más, el foco se ve y las fotos tienen texto alternativo. El texto alternativo de una foto dañada no revela el lugar.

### 5. CLAUDE.md

Creá un `CLAUDE.md` breve con las reglas del juego, los límites entre carpetas y los comandos. Lo van a leer las etapas siguientes.

## Cómo se comprueba

- Pruebas de reglas: orden de las acciones, repeticiones, final y comienzo desde cero.
- Pruebas de progreso: guardar y recuperar, partida dañada, versión más nueva y lugar agregado.
- Prueba de contenido: una ficha con un error falla con un mensaje claro.
- Una prueba de Playwright en tamaño de celular: introducción, personaje, revelar un lugar, recargar la página y encontrar el progreso intacto; después completar todo, ver el final y comenzar de nuevo.
- `npm run build`, los tipos, ESLint y las pruebas terminan sin errores.

## Fuera de esta etapa

Mapa, caminata, niebla, cámara, diario con páginas, momento del día, sonido, instalación en el celular y herramienta para sumar lugares.

## Al terminar

Contame en pocas líneas qué quedó hecho, cómo lo abro en la computadora y desde el celular en la misma red, y qué decisiones tomaste que convenga revisar. Si algo de este pedido se contradice con los materiales, avisame en lugar de elegir en silencio.
