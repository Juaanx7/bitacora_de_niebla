import '@fontsource/grandstander/latin-500.css'
import '@fontsource/grandstander/latin-700.css'
import '@fontsource/kalam/latin-400.css'
import '@fontsource/kalam/latin-700.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { contenido } from './contenido'
import { App } from './pantallas/App'
import './pantallas/estilos.css'
import { crearProgresoLocal } from './progreso'

const raiz = document.getElementById('raiz')
if (!raiz) throw new Error('Falta el elemento #raiz en index.html')

createRoot(raiz).render(
  <StrictMode>
    <App contenido={contenido} progreso={crearProgresoLocal()} />
  </StrictMode>,
)
