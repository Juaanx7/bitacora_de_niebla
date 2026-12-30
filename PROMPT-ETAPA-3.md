# Bitácora de Niebla. Etapa 3 de 7: Rollo y pistas

Las etapas 1 y 2 están aprobadas, y Juan ya probó el mapa en un iPhone 14 Pro. Ahora vas a construir la búsqueda: elegir una foto dañada, mirarla en grande con su pista y saber si te estás acercando.

Antes de empezar, traé lo último de `main`: tiene que estar el commit `0b34f5b`, con las pantallas centradas y la caminata más fluida.

Leé primero `CLAUDE.md`; sus reglas siguen valiendo. Mirá también cómo lo resuelve el boceto en `materiales/boceto/index.html`: la bandeja de abajo del mapa y la foto en grande. Sirve como referencia de recorrido y estilo, no de código.

## Qué va a poder hacer quien juega

Siempre está buscando una foto. La ve en chico al pie del mapa, con un aviso de si está lejos o cerca. Si la toca, se abre en grande, con la pista debajo y lo que le contaron los vecinos. Puede cambiar de foto cuando quiera. Al llegar al lugar, el juego le confirma que era ese.

## Materiales

`materiales/etapa-3/fotos/*_rollo.jpg`: las seis fotos dañadas, en 1100 px de lado mayor. Las actuales miden 420 px y se ven mal en grande. Reemplazan a las de `public/fotos/`, con los mismos nombres y proporciones.

## Qué construir

### 1. La foto buscada

Lógica pura en `src/reglas/`, con pruebas:

- La partida guarda qué foto se está buscando. Una acción nueva permite elegir otra que no esté revelada.
- Al empezar se busca la primera según el campo `orden`. Al revelar la buscada, pasa a la siguiente sin revelar, en ese mismo orden y volviendo al principio si hace falta. Con todo revelado, no se busca ninguna.
- Encontrar un lugar que no se buscaba no cambia la búsqueda.
- Subí la partida a la versión 3, con su conversión. Una partida anterior conserva todo y busca la primera foto sin revelar. Si la foto buscada ya no existe en el contenido, se elige con la misma regla.

### 2. Cercanía

- Se mide **caminando por las calles**, no en línea recta: desde el inicio, la iglesia queda a 72 unidades en línea recta y a 309 por la calle.
- Calculá una sola vez las distancias desde la llegada del lugar buscado a toda la red, y recalculá solo si cambia la búsqueda. Consultarla al caminar tiene que costar casi nada, para no perder la fluidez que se acaba de ganar.
- Hay tres avisos para un lugar pendiente, en unidades de mapa:

| Distancia | Aviso |
| --- | --- |
| Más de 500 | Todavía está lejos |
| De 180 a 500 | Está cerca |
| Menos de 180 | Estás muy cerca |

- Dejá un margen de unas 30 unidades entre un aviso y otro, para que no parpadee al caminar por el límite.
- Para un lugar encontrado sin revelar, el aviso es «Ya sabés dónde es», o «¡Es acá!» si el personaje está a 80 unidades o menos de su llegada.
- No hay flechas, brújula, metros ni línea hacia el lugar. El aviso orienta, no resuelve.
- El mundo avisa el cambio con un suceso nuevo, como ya hace con los vecinos. Los umbrales van en `medidas.ts`. Desde el inicio, las distancias por calle son: iglesia 309, Córdoba 340, puente 389, pasarela 605, domo 990 y camino 2764. Si alguno no funciona bien con las distancias reales del mapa, ajustalo y contame por qué.

### 3. Bandeja del mapa

- Al pie del mapa, centrada: la foto buscada en chico, el aviso de cercanía y el comienzo de la pista. Toda la bandeja es un solo botón que abre la foto en grande.
- Convive con «Hablar con …» y con «Ver el final» sin taparse, a 360 px de ancho y con las zonas seguras del iPhone. No ocupa más de un cuarto del alto de la pantalla.
- La cámara tiene en cuenta el espacio que ocupa: el personaje no queda escondido detrás.
- Con todas las fotos reveladas, la bandeja desaparece y queda «Ver el final».

### 4. Foto en grande

- Usá el diálogo que ya existe. La foto ocupa todo el espacio posible sin recortarse, y la pista queda siempre a la vista debajo, sin tener que buscarla. Probalo con las verticales a 360 × 640.
- Debajo de la pista van las frases de los vecinos con los que ya se habló.
- Desde ahí se pasa a la foto anterior o a la siguiente, con botones y con las flechas del teclado. Mirar otra foto no cambia la búsqueda.
- El botón principal es «Buscar esta foto», o «Volver al mapa» si ya es la buscada.
- El texto alternativo sigue sin revelar el lugar.

### 5. Rollo

- La pantalla **Rollo** pasa a ser una grilla con las seis fotos, como una tira de película: dos columnas en el celular y tres en la PC. La buscada se distingue con borde naranja y texto, no solo con color.
- Tocar una foto sin revelar la abre en grande. En una encontrada, la vista en grande suma el botón provisorio «Revelar», que la etapa 4 reemplaza por la cámara.
- Tocar una revelada abre la foto real con lo que ya muestra hoy: relato, datos de la toma y «Así llegué a esta foto».
- Todo sigue centrado, como pidió Juan. Los textos cortos no dejan una palabra sola en el último renglón.

### 6. Momentos que se avisan

- Al llegar al lugar buscado, la bandeja lo celebra con un destaque breve y muestra «¡Es acá!». No se abre nada solo ni se corta la caminata.
- Al encontrar un lugar que no se buscaba, un mensaje corto lo dice: «Encontraste otra foto del rollo: …».
- Al terminar una charla, un mensaje dice cuántas pistas quedaron anotadas, sin contar las de fotos ya reveladas.
- Los mensajes no tapan controles, duran lo suficiente para leerlos y llegan también a los lectores de pantalla. El cambio de cercanía se anuncia una vez por cambio.
- Con la preferencia de menos movimiento, los destaques son quietos.

## Cómo se comprueba

- **Reglas:** elegir una foto revelada o que no existe devuelve la misma partida; al revelar pasa a la siguiente; las partidas de las versiones 1 y 2 se convierten sin perder nada.
- **Cercanía:** desde el inicio, la distancia a cada lugar coincide con el largo del camino más corto; al ir y volver por un límite, el aviso no parpadea.
- **Playwright en tamaño de celular:** empezar, abrir la foto buscada, elegir otra, caminar hasta que cambie el aviso, llegar, revelar y ver que la búsqueda pasa a la siguiente; recargar y seguir buscando la misma. Sumá una partida corta solo con teclado.
- Mirá capturas a 360 × 640, 393 × 852 y 1280 × 800 de la bandeja, la foto en grande vertical y apaisada, el rollo y una foto revelada.
- **Fluidez:** compará con `?medir` la caminata antes y después. No tiene que empeorar.
- `npm run build`, los tipos, ESLint y todas las pruebas terminan sin errores.

## Fuera de esta etapa

Cámara, encuadre y diario con páginas (etapa 4); intro ilustrada, momento del día y diferencias entre los tres caminos (5); herramienta para sumar lugares (6); música e instalación (7). No los adelantes ni dejes botones que no hacen nada.

## Al terminar

Actualizá `CLAUDE.md` con lo que las próximas etapas necesitan saber. Hacé commit en `main`, sin ramas nuevas, y preguntale a Juan antes de subirlo a GitHub. Después contame en pocas líneas qué quedó hecho, qué probar en el iPhone y qué decisiones conviene revisar. Si algo de este pedido se contradice con el código o los materiales, avisame en lugar de elegir en silencio.
