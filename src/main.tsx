import '@fontsource/grandstander/latin-500.css'
import '@fontsource/grandstander/latin-700.css'
import '@fontsource/kalam/latin-400.css'
import '@fontsource/kalam/latin-700.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { contenido } from './contenido'
import { App } from './pantallas/App'
import './pantallas/estilos.css'
import { CLARO_DE_LUGAR, CLARO_INICIAL } from './mundo/medidas'
import { celdasDelCirculo, centroDelDibujo } from './mundo/niebla'
import { proyectar } from './mundo/proyeccion'
import { crearProgresoLocal } from './progreso'

const raiz = document.getElementById('raiz')
if (!raiz) throw new Error('Falta el elemento #raiz en index.html')

const progreso = crearProgresoLocal({
  despejadoInicial: (posicion, encontrados) => [
    // Sin posición guardada no hace falta nada: el mundo abre el claro de la plaza al empezar.
    ...(posicion ? celdasDelCirculo(proyectar(posicion), CLARO_INICIAL) : []),
    ...contenido.lugares
      .filter(({ id }) => encontrados.includes(id))
      .flatMap((lugar) => celdasDelCirculo(centroDelDibujo(lugar), CLARO_DE_LUGAR)),
  ],
})

createRoot(raiz).render(
  <StrictMode>
    <App contenido={contenido} progreso={progreso} />
  </StrictMode>,
)
