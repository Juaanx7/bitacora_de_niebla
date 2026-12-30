# Bitácora de Niebla

Juego web tranquilo de exploración y fotografía en San Marcos Sierras. Cómo está hecho y con qué
reglas: [CLAUDE.md](CLAUDE.md).

## Empezar

Hace falta Node 22.13 o más nuevo.

- `npm install`: la primera vez.
- `npm run dev`: abre el juego en desarrollo.

## Probar en el teléfono

Con el teléfono en el mismo wifi que la PC, corré uno de estos comandos y abrí en el teléfono la
dirección que aparece como «Network»:

- `npm run dev:red`: versión de desarrollo. Se actualiza sola al cambiar el código.
- `npm run preview:red`: compila y muestra la versión final. Es la que hay que usar para juzgar la
  fluidez. Si cambia el código, hay que cortar el comando y correrlo de nuevo.

Para medir la fluidez, sumale `?medir` a la dirección, por ejemplo `http://192.168.0.10:4173/?medir`.
Aparece un cartel con:

- los cuadros por segundo: lo normal es 60, o 30 con el modo de bajo consumo;
- el cuadro más lento de los últimos 5 segundos: cerca de 17 ms es fluido, y más de 50 ms se nota;
- la resolución en uso: empieza en 2 y baja a 1,5 o 1,25 si al teléfono le cuesta.

## Revisar

`npm run tipos`, `npm run lint`, `npm test` y `npm run e2e`.
