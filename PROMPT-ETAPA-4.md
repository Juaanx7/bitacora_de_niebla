# Bitácora de Niebla. Etapa 4 de 7: Cámara y diario

Las etapas 1, 2 y 3 están aprobadas y probadas en un iPhone 14 Pro. Ahora vas a construir el momento central del juego: abrir la cámara en primera persona, encontrar el encuadre, sacar la foto y ver cómo la imagen dañada se transforma en la real, dentro de un diario que se recorre por páginas.

Antes de empezar, traé lo último de `main`: tiene que estar el commit `8265357`. Leé `CLAUDE.md`; sus reglas siguen valiendo. Mirá las capturas de `materiales/etapa-4/referencias/` y jugá `materiales/boceto/index.html` con un servidor local. El aspecto de la cámara y del diario del boceto ya está aprobado: esta etapa tiene que verse igual o mejor. Su código sigue siendo descartable.

## Qué va a poder hacer quien juega

Llega al lugar y toca «Abrir la cámara». Ve el paisaje en primera persona, lo arrastra y ajusta el zoom hasta que el marco se pone naranja. Saca la foto y se abre el diario: la foto dañada se revela de a poco hasta mostrar la real, con el relato y los datos de la toma. Puede hojear el diario cuando quiera, también por las fotos que todavía no encontró.

## Materiales

En `materiales/etapa-4/`:

- `contenido/lugares.json`: las mismas fichas con dos campos nuevos, `paisaje` y `adornos`. Reemplaza al actual; fijate que no cambie nada más.
- `paisajes/*.webp`: los seis paisajes. Copialos a `public/paisajes/`. Los verticales miden 3952 × 2375 y los apaisados 3000 × 2952.
- `adornos/*.svg`: dibujos a tinta para las páginas. Copialos a `public/adornos/`.
- `referencias/`: capturas del boceto en celular y en PC.

En `paisaje`, todo se mide en píxeles de la imagen:

- `encuadre`: el rectángulo exacto de la foto real;
- `inicio`: cuánto está corrido el centro del visor respecto del centro del encuadre al abrir la cámara;
- `ayuda`: qué buscar, en palabras.

Sumá los dos campos a la validación: archivos existentes, encuadre dentro de la imagen y con la misma proporción que la foto real, con un 1 % de margen. Una ficha con error frena la compilación, como hasta ahora.

## Qué construir

### 1. Llegar y abrir la cámara

- Cuando el personaje está en un lugar encontrado sin revelar, con el mismo criterio de «¡Es acá!», aparece el botón «Abrir la cámara» al pie del mapa. Vale para cualquier lugar, aunque no sea el que se busca. Si además hay un vecino cerca, los dos botones entran a 360 px sin taparse.
- En la foto en grande de un lugar encontrado, el botón provisorio «Revelar» desaparece. En su lugar va «Abrir la cámara» si el personaje está ahí, o «Ir al lugar», que cierra la vista y lo lleva caminando.
- No queda ninguna otra forma de revelar una foto.

### 2. Encuadrar

La lógica va pura y con pruebas, separada de lo que dibuja: mover, acercar, límites y si el encuadre coincide.

- El visor ocupa casi toda la pantalla, con la proporción de la foto. Afuera, el paisaje se sigue viendo, oscurecido. Tiene las cuatro esquinas marcadas y las líneas de tercios, finas.
- El paisaje se arrastra con el dedo o el mouse. El zoom va con dos dedos, con la rueda y con un control deslizante, de 0,85 a 1,7, donde 1 es el tamaño de la foto real. Empieza en 1,3. Nunca se ve más allá de la imagen.
- El encuadre coincide cuando el centro está a menos de 75 píxeles de la imagen en cada eje y el zoom a menos de 0,13 de 1. Es amplio a propósito: el encuadre es un gusto, no un examen.
- Al coincidir, las esquinas y el disparador pasan a naranja y el texto dice «¡Ese es el encuadre! Sacá la foto». No solo cambia el color.
- El texto de arriba empieza con `ayuda`. Si el centro coincide y falta el zoom, dice «Alejá un poco el zoom» o «Acercá un poco el zoom». Después de unos 15 segundos sin encontrarlo, suma hacia dónde moverse, por ejemplo «Probá un poco más a la derecha». El texto nunca tapa el visor; en el boceto lo tapa cuando ocupa dos renglones.
- Tocar el disparador antes de tiempo solo muestra la ayuda. No hay intentos contados ni mensajes de error.
- Con teclado: las flechas mueven, `+` y `-` cambian el zoom, la barra espaciadora saca la foto y Escape vuelve al mapa. El disparador también funciona con Enter. Los lectores de pantalla reciben la ayuda y, al moverse, hacia dónde falta.
- «Volver al mapa» deja todo como estaba.

El paisaje se descarga recién al llegar a un lugar encontrado o al abrir la cámara, nunca todos juntos. Mientras carga, se avisa. Si falla, se explica y se puede reintentar o volver. Al cerrar la cámara se libera la memoria de la imagen. El mapa queda en pausa mientras tanto.

Elegí la técnica para dibujar el paisaje según lo que dé un arrastre fluido en un iPhone, y contame por qué. Si es PixiJS, vale la regla de siempre: nada de afuera de esa carpeta lo importa.

### 3. Sacar la foto y revelar

- Con el encuadre bien, el disparo hace un destello breve, guarda la foto como revelada en ese mismo instante y abre el diario en su página. Si se cierra el juego justo después, la foto ya está guardada.
- En la página, la foto dañada se funde con la real en unos 3 segundos. Pasa una sola vez, en ese momento; al volver, se ve directamente la real. Tocar la foto adelanta el final.
- Con la preferencia de menos movimiento no hay destello ni fundido.
- La búsqueda pasa a la siguiente foto, como ya lo hace.

### 4. Diario

El diario reemplaza a la pantalla **Rollo**. El botón del mapa pasa a llamarse «Diario». Es un cuaderno abierto sobre una mesa de madera, con papel crema punteado: en la PC se ven dos carillas enfrentadas y en el celular una debajo de la otra.

Las páginas, en orden:

1. **Portada:** el título, la zona, el nombre del personaje y su camino, cuántas fotos van reveladas y la nota del fotógrafo anónimo.
2. **El rollo:** la grilla de seis fotos que ya existe. Funciona como índice: tocar una lleva a su página.
3. **Una por foto,** según el campo `orden`:
   - **Sin revelar:** la foto dañada pegada con cinta, «¿Dónde es esto?», la pista, lo que dijeron los vecinos y el botón «Buscar esta foto», o «Volver al mapa» si ya es la buscada. Si el lugar ya se encontró, el título es su nombre.
   - **Revelada:** la foto real con su frase, el dibujo del lugar, el nombre, el relato, los datos de la toma, un sello con la zona y la hora, y «Así llegué a esta foto».

Los dibujos de `adornos` acompañan sin distraer. En una foto sin encontrar no uses los de su ficha, porque delatan el lugar: usá `camara`, `pino`, `pajaros` o `sierra`.

- Se pasa de página deslizando, con botones de anterior y siguiente y con las flechas del teclado. Se ve en qué página se está. Los botones miden 44 px o más; por eso no copies las pestañas chicas del boceto.
- Una página larga se desplaza hacia abajo sin pasar de hoja por error.
- Se abre en la foto recién revelada, en la buscada si se viene de su vista en grande, o en la última página vista. La primera vez abre en la portada.
- El contenido va centrado, como en el resto del juego. El relato y las pistas también.
- El foco del teclado pasa al título de cada página nueva. Lo que no está a la vista no recibe foco ni lo leen los lectores de pantalla.
- La foto en grande sigue abriéndose desde la bandeja del mapa. Desde una página, tocar la foto la abre sola, a pantalla completa y sin recortar.
- Con todas las fotos reveladas, «Ver el final» aparece también en el diario.

## Cómo se comprueba

- **Encuadre:** en los seis lugares, la posición exacta coincide y la de inicio no; los límites nunca dejan ver afuera de la imagen, en vertical, apaisado, celular y PC; el zoom con dos dedos mantiene quieto el punto que está debajo.
- **Contenido:** un paisaje o adorno que falta y un encuadre fuera de la imagen fallan con un mensaje claro.
- **Partida:** una partida guardada de la versión 3 sigue igual, con sus fotos reveladas. Si no hace falta cambiar su forma, no subas la versión.
- **Playwright en tamaño de celular:** encontrar un lugar, abrir la cámara, encuadrar arrastrando, sacar la foto, ver la página revelada, recargar y encontrarla en el diario; después completar todas, ver el final y comenzar de nuevo. Sumá una partida con solo teclado que incluya la cámara. No dejes atajos ni trucos de prueba en la versión que se publica.
- Compará cada paisaje encuadrado con su foto real: tienen que coincidir los elementos principales.
- Mirá capturas a 360 × 640, 393 × 760 y 1280 × 800 de la cámara, en vertical y apaisada, y de cada tipo de página. Comparalas con las referencias y corregí lo que se vea peor.
- **Fluidez:** medí el arrastre de la cámara con el procesador frenado 4 veces y verificá que la caminata no haya empeorado.
- `npm run build`, los tipos, ESLint y todas las pruebas terminan sin errores.

## Fuera de esta etapa

Intro ilustrada, elegir el momento del día, diferencias entre los tres caminos y final ilustrado (etapa 5); herramienta para sumar lugares (6); música, sonidos e instalación (7). Por ahora, cada paisaje se ve siempre con la luz de su foto, sin importar la hora. No adelantes nada de eso ni dejes botones que no hacen nada.

## Al terminar

Actualizá `CLAUDE.md` con lo que las próximas etapas necesitan saber, incluido qué hace falta para sumar un paisaje. Hacé commit en `main`, sin ramas nuevas, y preguntale a Juan antes de subirlo a GitHub. Después contame en pocas líneas qué quedó hecho, qué probar en el iPhone y qué decisiones conviene revisar. Si algo de este pedido se contradice con el código o los materiales, avisame en lugar de elegir en silencio.
