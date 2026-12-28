# Bitácora de Niebla. Etapa 2 de 7: Mapa

La etapa 1 está aprobada. Ahora vas a construir el mapa: el pueblo ilustrado, la caminata por las calles, la niebla que se despeja y los dibujos de los lugares y vecinos.

Leé primero `CLAUDE.md`; sus reglas siguen valiendo. Después mirá los materiales nuevos en `materiales/etapa-2/` y jugá un rato con `materiales/boceto/index.html` (abrilo con un servidor local). El aspecto del mapa del boceto ya está aprobado: esta etapa tiene que verse igual o mejor. Para el arte del suelo, podés tomar del boceto las formas, colores y proporciones de sus funciones de dibujo y pasarlas a TypeScript ordenado. El resto de su código sigue siendo descartable.

## Qué va a poder hacer quien juega

Después de crear el personaje aparece en la plaza, rodeado de niebla. Toca una calle y camina hasta ahí. La niebla se abre a su paso y queda abierta. Cuando llega a un lugar, el dibujo se destaca con su nombre. Cuando se acerca a un vecino, puede hablarle. Si cierra el juego y vuelve, está donde lo dejó y con la niebla como estaba.

## Materiales

- `contenido/mapa.json`: calles, río, casas, plaza, rótulos y punto de inicio reales, en longitud y latitud. Las calles comparten vértices exactos en los cruces y forman una sola red conectada.
- `contenido/lugares.json` y `vecinos.json`: las mismas fichas de antes con un campo `dibujo`. Reemplazan a las actuales.
- `dibujos/lugar-*.png` y `vecino-*.png`: dibujos con borde crema, a 2 píxeles por unidad de mapa. `ancla` es el píxel que se apoya en el suelo. `desplazamiento` corre el dibujo respecto de `posicion`, en unidades de mapa. `rotuloY` es la altura del cartel con el nombre, medida desde el ancla.
- `dibujos/personaje-*.png`: una hoja por apariencia, a 3 píxeles por unidad. Cada celda mide 216 × 324 y los pies están en (96, 288). Las filas son frente, espalda y derecha; la izquierda es la derecha espejada. La columna 0 es quieto y las columnas 1 a 8 son la caminata. En el mapa, el personaje se muestra al 80 %.

Copiá los dibujos a `public/dibujos/`. Sumá `mapa.json` y el campo `dibujo` a la validación: archivos existentes, coordenadas dentro del mapa y toda la red de calles conectada. Un lugar o vecino al que no se puede llegar caminando es un error de contenido.

## Proyección

El centro del pueblo está agrandado a propósito, para que entren los dibujos. El mundo mide 2700 × 2420 unidades. Usá exactamente esta conversión:

```
u = (lon + 64.6545) * 1e5 - 1850
v = (lat + 30.797) * 1e5 - 1500
x = 1480 + 0.6 * (u + 620 * tanh(u / 350))
y = 1010 - 0.6985 * (v + 520 * tanh(v / 300))
```

La partida guarda siempre longitud y latitud, nunca unidades de pantalla ni de mapa.

## Qué construir

### 1. Recorridos

Lógica pura en `src/mundo/`, separada de lo que dibuja y con pruebas propias:

- la red de calles a partir de `mapa.json`;
- el punto más cercano **sobre un tramo**, no solo sobre un vértice, porque hay cuadras largas;
- el camino más corto entre dos puntos, medido en unidades de mapa.

El personaje camina siempre por calles o senderos. Si se toca otro destino a mitad de camino, sigue desde donde está, sin saltos ni volver atrás. Tocar un lugar ya visible o un vecino lleva hasta su punto de llegada; tocar fuera de una calle lleva al punto más cercano.

### 2. Mundo con PixiJS

Instalá PixiJS en su versión estable actual y leé su documentación antes de escribir: cambió bastante entre versiones. Usalo directamente, sin una capa de React intermedia. `src/mundo/` ofrece a `pantallas` una interfaz chica: crear, actualizar con la partida, dar órdenes, avisar eventos y destruir. Nada de afuera de `src/mundo/` importa PixiJS, y `src/mundo/` no importa React; sumá las dos reglas a ESLint. El mapa se carga recién cuando hace falta, separado del resto.

De abajo hacia arriba se dibujan:

1. **Suelo:** pasto con manchas y pinceladas, sierras al este y al sur, río con sus orillas, calles según su clase, plaza, casas y árboles. Se genera desde los datos, con una semilla fija para que siempre salga igual, y se pinta una sola vez en baldosas de hasta 1024 px. Ninguna casa ni árbol tapa una calle, el río, un dibujo o un punto de llegada.
2. **Rótulos** de calles, río y salidas del pueblo.
3. **Lugares, vecinos y personaje,** ordenados por su altura en el mapa para que uno pueda pasar por delante o por detrás de otro.
4. **Niebla,** como una mancha de acuarela crema, con movimiento muy lento.

El movimiento dentro del mundo no pasa por el estado de React: React se entera solo de lo que importa, como llegar a un lugar o tener un vecino cerca.

### 3. Cámara y controles

- Sigue al personaje con suavidad y no muestra nada fuera del mundo.
- Arrastrar mueve la vista. Al caminar de nuevo, vuelve a seguir al personaje.
- Zoom con dos dedos, rueda y botones, con límites razonables.
- Un botón **Ver todo el mapa** aleja la vista para orientarse. La niebla se mantiene y no se ve ningún lugar sin descubrir.
- Un arrastre o un gesto de zoom nunca se toma como un toque para caminar.
- Con teclado: las flechas caminan por la calle que mejor sigue esa dirección hasta el próximo cruce, `+` y `-` cambian el zoom y Enter habla con el vecino cercano.

### 4. Niebla y progreso

- Al empezar hay un claro amplio en la plaza. Caminar abre un círculo alrededor del personaje, y encontrar un lugar abre uno más grande.
- Lo despejado se guarda como celdas de una cuadrícula geográfica fija, sin repetir. Agregá una acción pura para despejar y subí la partida a la versión 2, con su conversión. Una partida de la etapa 1 conserva todo y recibe despejado lo que rodea a su posición y a sus lugares ya encontrados.
- El borde de la niebla se ve suave; no se nota la cuadrícula.
- La posición y la niebla se guardan al detenerse, cada pocos segundos durante la caminata y al ocultar o cerrar la página. No se guarda en cada cuadro.

### 5. Lugares y vecinos

- Un lugar pasa a `encontrado` cuando el personaje queda a 40 unidades de mapa o menos de su punto de llegada, también si solo estaba pasando. Se destaca una vez, sin interrumpir la caminata, y desde entonces muestra su nombre sobre fondo naranja.
- Antes de eso, el dibujo puede verse si la niebla ya se abrió, pero sin nombre ni señal de que es una de las fotos.
- Un vecino con el que no se habló tiene un globito naranja. A 85 unidades o menos aparece el botón «Hablar con …», que abre la conversación que ya existe. Tocarlo de lejos lleva hasta él.

### 6. Pantallas

- El mapa pasa a ser la pantalla principal. Un botón **Rollo** abre la pantalla de fichas actual, y desde ahí se vuelve al mapa.
- En el rollo se van el botón provisorio «Encontrar» y la lista de vecinos. «Revelar» queda, solo en lugares encontrados, hasta que la etapa 4 traiga la cámara.
- «Ver el final» aparece también en el mapa cuando se completan las fotos.
- «Comenzar de nuevo desde cero» devuelve el personaje a la plaza y cierra toda la niebla.
- Lo que pasa en el mapa se anuncia también a los lectores de pantalla: llegar a un lugar, tener un vecino cerca y no poder ir a un punto.
- Con la preferencia de menos movimiento, la cámara y la niebla no se animan y el destaque del lugar es quieto. El personaje sigue caminando.
- Si el dispositivo no puede mostrar el mapa, se explica con un mensaje simple y se puede seguir viendo el rollo.

## Rendimiento

El juego es principalmente para celulares. Buscá 60 cuadros por segundo al caminar en uno de gama media y que nunca baje de 30. El mapa aparece en menos de 3 segundos con el procesador limitado a 4x en Chrome. No dibujes a más de 2 píxeles por punto. Pausá el mundo cuando la pestaña está oculta o el mapa no se ve, y liberá todo al destruirlo.

## Cómo se comprueba

- **Recorridos:** desde el inicio se llega a cada lugar y a cada vecino del contenido; cambiar de destino a mitad de cuadra no produce saltos.
- **Partida:** despejar dos veces lo mismo devuelve la misma partida; una partida guardada de la versión 1 se convierte sin perder nada.
- **Contenido:** una calle suelta, un dibujo que falta y un lugar inalcanzable fallan con un mensaje claro.
- **Playwright en tamaño de celular:** crear el personaje, caminar hasta un vecino y hablarle, encontrar un lugar, recargar y seguir en el mismo sitio con la niebla abierta; después encontrar todos, revelarlos, ver el final y comenzar de nuevo. Hacé también una partida corta solo con teclado. No dejes atajos ni trucos de prueba en la versión que se publica.
- Mirá capturas a 360 × 740 y 1280 × 800, al empezar, junto al río, en el camino de las sierras y con todo el mapa a la vista. Comparalas con el boceto y corregí lo que se vea peor.
- `npm run build`, los tipos, ESLint y todas las pruebas terminan sin errores, incluidas las de la etapa 1 que sigan teniendo sentido.

## Fuera de esta etapa

Foto dañada en grande y aviso de cercanía (etapa 3), cámara y diario con páginas (4), momento del día y diferencias entre caminos (5), herramienta para sumar lugares (6), música, sonidos e instalación en el celular (7). No los adelantes ni dejes botones que no hacen nada.

## Al terminar

Actualizá `CLAUDE.md` con lo que las próximas etapas necesitan saber. Después contame en pocas líneas qué quedó hecho, cómo lo pruebo desde el celular, cuánto tarda en aparecer el mapa y a cuántos cuadros corre, y qué decisiones conviene revisar. Si algo de este pedido se contradice con el código o los materiales, avisame en lugar de elegir en silencio.
