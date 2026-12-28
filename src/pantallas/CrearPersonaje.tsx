import { useState, type FormEvent } from 'react'
import type { TextoCamino } from '../contenido'
import {
  APARIENCIAS,
  LARGO_MAXIMO_NOMBRE,
  type Apariencia,
  type Camino,
  type Personaje,
} from '../reglas'
import { Titulo } from './Titulo'

const ASPECTO: Record<Apariencia, { nombre: string; ropa: string; gorro: string; pelo: string }> = {
  monte: { nombre: 'Campera verde', ropa: '#4d7a60', gorro: '#26382f', pelo: '#5b3a28' },
  rio: { nombre: 'Campera azul', ropa: '#4f7f96', gorro: '#1d3345', pelo: '#2c211c' },
  tierra: { nombre: 'Campera marrón', ropa: '#80604a', gorro: '#4a3426', pelo: '#b08a55' },
}

function Figura({ apariencia }: { apariencia: Apariencia }) {
  const { ropa, gorro, pelo } = ASPECTO[apariencia]
  return (
    <svg viewBox="0 0 60 84" width="60" height="84" aria-hidden="true">
      <path d="M22 62v18M38 62v18" stroke="#2d4650" strokeWidth="9" strokeLinecap="round" />
      <rect x="13" y="36" width="34" height="32" rx="11" fill={ropa} />
      <circle cx="30" cy="25" r="17" fill={pelo} />
      <ellipse cx="30" cy="27" rx="14" ry="13" fill="#dba57d" />
      <path d="M11 20a19 16 0 0 1 38 0z" fill={gorro} />
      <circle cx="24" cy="28" r="2" fill="#2c211c" />
      <circle cx="36" cy="28" r="2" fill="#2c211c" />
      <rect x="21" y="46" width="18" height="12" rx="3" fill="#26312f" />
      <circle cx="30" cy="52" r="4" fill="#a9c3c6" />
    </svg>
  )
}

interface Props {
  caminos: readonly TextoCamino[]
  alCrear: (personaje: Personaje) => void
}

export function CrearPersonaje({ caminos, alCrear }: Props) {
  const [nombre, setNombre] = useState('')
  const [apariencia, setApariencia] = useState<Apariencia>(APARIENCIAS[0])
  const [camino, setCamino] = useState<Camino | null>(null)
  const [intento, setIntento] = useState(false)

  const faltaNombre = nombre.trim() === ''

  const enviar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    setIntento(true)
    if (faltaNombre || !camino) {
      const campo = faltaNombre ? 'nombre' : 'camino'
      evento.currentTarget.querySelector<HTMLInputElement>(`[name="${campo}"]`)?.focus()
      return
    }
    alCrear({ nombre, apariencia, camino })
  }

  return (
    <main className="pantalla">
      <Titulo>¿Quién encontró la cámara?</Titulo>
      <form className="papel" onSubmit={enviar} noValidate>
        <div className="campo">
          <label htmlFor="nombre">Tu nombre</label>
          <input
            id="nombre"
            name="nombre"
            type="text"
            autoComplete="off"
            maxLength={LARGO_MAXIMO_NOMBRE}
            value={nombre}
            aria-invalid={intento && faltaNombre}
            aria-describedby={intento && faltaNombre ? 'error-nombre' : undefined}
            onChange={(e) => {
              setNombre(e.target.value)
            }}
          />
          {intento && faltaNombre && (
            <p id="error-nombre" className="error" role="alert">
              Escribí un nombre para seguir.
            </p>
          )}
        </div>

        <fieldset>
          <legend>Tu apariencia</legend>
          <div className="apariencias">
            {APARIENCIAS.map((id) => (
              <label key={id} className="opcion">
                <input
                  type="radio"
                  name="apariencia"
                  value={id}
                  checked={apariencia === id}
                  onChange={() => {
                    setApariencia(id)
                  }}
                />
                <Figura apariencia={id} />
                <span>{ASPECTO[id].nombre}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset aria-describedby={intento && !camino ? 'error-camino' : undefined}>
          <legend>Tu camino</legend>
          <div className="caminos">
            {caminos.map(({ id, nombre: titulo, descripcion, ayuda }) => (
              <label key={id} className="opcion">
                <input
                  type="radio"
                  name="camino"
                  value={id}
                  checked={camino === id}
                  onChange={() => {
                    setCamino(id)
                  }}
                />
                <span>
                  <strong>{titulo}</strong> {descripcion} {ayuda}
                </span>
              </label>
            ))}
          </div>
          {intento && !camino && (
            <p id="error-camino" className="error" role="alert">
              Elegí uno de los tres caminos.
            </p>
          )}
        </fieldset>

        <button type="submit">Salir a caminar</button>
      </form>
    </main>
  )
}
