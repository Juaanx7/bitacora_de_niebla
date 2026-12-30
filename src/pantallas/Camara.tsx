import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { loQueFalta, textoDeAyuda, textoMasLargo } from '../camara/ayuda'
import {
  acercar,
  arrastrar,
  centroDe,
  crearMarco,
  limitar,
  miradaInicial,
  revisar,
  ZOOM,
  type Marco,
  type Mirada,
  type Revision,
} from '../camara/encuadre'
import { pedirPaisaje, pintarPaisaje, type PaisajePintado } from '../camara/paisaje'
import { direccionDeFoto, direccionDePaisaje, type Lugar } from '../contenido'
import { escucharGestos } from '../mundo/gestos'

interface Props {
  lugar: Lugar
  /** Se sacó la foto con el encuadre bien. */
  alSacar: () => void
  alVolver: () => void
}

const FLECHAS: Readonly<Record<string, readonly [x: number, y: number]>> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
}
/** Lo que mueve cada flecha, en píxeles de la imagen. */
const PASO = 40
const PASO_DE_ZOOM = 0.05
/** Cuánto se busca sin éxito antes de que la ayuda diga hacia dónde, en milisegundos. */
const HASTA_LA_AYUDA = 15_000
/** Cuánto se espera sin movimientos para contarle a los lectores de pantalla qué falta. */
const QUIETUD = 600

const iguales = (a: Revision, b: Revision) =>
  a.horizontal === b.horizontal && a.vertical === b.vertical && a.zoom === b.zoom

export function Camara({ lugar, alSacar, alVolver }: Props) {
  const { paisaje } = lugar
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'error'>('cargando')
  const [intento, setIntento] = useState(1)
  const [marco, setMarco] = useState<Marco | null>(null)
  const [revision, setRevision] = useState<Revision>({ coincide: false, horizontal: 1, vertical: 1, zoom: -1 })
  const [tarde, setTarde] = useState(false)
  /** Cuántas veces se tocó el disparador antes de tiempo: cada una vuelve a mostrar la ayuda. */
  const [insistencia, setInsistencia] = useState(0)
  const [dicho, setDicho] = useState({ numero: 0, texto: '' })

  const raiz = useRef<HTMLElement>(null)
  const campo = useRef<HTMLDivElement>(null)
  const escena = useRef<HTMLDivElement>(null)
  const hueco = useRef<HTMLDivElement>(null)
  const control = useRef<HTMLInputElement>(null)
  // Lo que cambia en cada cuadro vive acá, así arrastrar no vuelve a dibujar la pantalla.
  const pintado = useRef<PaisajePintado | null>(null)
  const actual = useRef<{ marco: Marco; mirada: Mirada } | null>(null)
  const cuadro = useRef(0)
  const espera = useRef(0)

  const acomodar = useCallback(() => {
    cuadro.current = 0
    if (!pintado.current || !actual.current) return
    const { lienzo, imagen } = pintado.current
    const { marco, mirada } = actual.current
    const puntos = marco.escala * mirada.zoom
    const medio = centroDe(marco.visor)
    const x = medio.x - marco.campo.x - mirada.x * puntos
    const y = medio.y - marco.campo.y - mirada.y * puntos
    lienzo.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${(puntos * imagen.ancho) / lienzo.width})`
    if (control.current) control.current.value = String(mirada.zoom)
    const nueva = revisar(mirada, paisaje.encuadre)
    setRevision((previa) => (iguales(previa, nueva) ? previa : nueva))
  }, [paisaje])

  const decir = useCallback((texto: string) => {
    setDicho(({ numero }) => ({ numero: numero + 1, texto }))
  }, [])

  const mover = useCallback(
    (cambio: (mirada: Mirada, marco: Marco, imagen: PaisajePintado['imagen']) => Mirada) => {
      if (!pintado.current || !actual.current) return
      const { marco, mirada } = actual.current
      actual.current = { marco, mirada: cambio(mirada, marco, pintado.current.imagen) }
      // Un solo cambio por cuadro, aunque el dedo avise más seguido.
      cuadro.current ||= requestAnimationFrame(acomodar)
      clearTimeout(espera.current)
      espera.current = window.setTimeout(() => {
        if (actual.current) decir(loQueFalta(revisar(actual.current.mirada, paisaje.encuadre)))
      }, QUIETUD)
    },
    [acomodar, decir, paisaje],
  )

  const medir = useCallback(() => {
    if (!raiz.current || !hueco.current || !pintado.current) return
    const { imagen } = pintado.current
    const todo = raiz.current.getBoundingClientRect()
    const { left, top, width, height } = hueco.current.getBoundingClientRect()
    if (width === 0 || height === 0) return
    const marco = crearMarco(
      { x: left - todo.left, y: top - todo.top, ancho: width, alto: height },
      { ancho: todo.width, alto: todo.height },
      paisaje.encuadre,
      imagen,
    )
    const mirada = actual.current
      ? limitar(actual.current.mirada, marco, imagen)
      : miradaInicial(paisaje, marco, imagen)
    actual.current = { marco, mirada }
    setMarco(marco)
    acomodar()
  }, [acomodar, paisaje])

  useEffect(() => {
    let vigente = true
    const { width, height } = window.screen
    const { ancho, alto } = paisaje.encuadre
    // El visor más grande posible, con la pantalla parada o acostada.
    const escala = Math.max(Math.min(width / ancho, height / alto), Math.min(height / ancho, width / alto))
    pedirPaisaje(direccionDePaisaje(paisaje.archivo))
      .then((archivo) => (vigente ? pintarPaisaje(archivo, escala) : null))
      .then((nuevo) => {
        if (!nuevo) return
        if (!vigente) {
          nuevo.soltar()
          return
        }
        pintado.current = nuevo
        campo.current?.append(nuevo.lienzo)
        medir()
        setEstado('listo')
        decir(textoDeAyuda({ coincide: false, horizontal: 1, vertical: 1, zoom: -1 }, paisaje.ayuda, false))
      })
      .catch((error: unknown) => {
        console.warn('No se pudo mostrar el paisaje.', error)
        if (vigente) setEstado('error')
      })
    return () => {
      vigente = false
      cancelAnimationFrame(cuadro.current)
      clearTimeout(espera.current)
      cuadro.current = 0
      pintado.current?.soltar()
      pintado.current = null
      actual.current = null
    }
  }, [paisaje, intento, medir, decir])

  useEffect(() => {
    window.scrollTo(0, 0)
    escena.current?.focus({ preventScroll: true })
    // Se va adelantando la foto real, para que esté lista al revelarla.
    new Image().src = direccionDeFoto(lugar.foto)
  }, [lugar])

  useEffect(() => {
    const observador = new ResizeObserver(medir)
    if (raiz.current) observador.observe(raiz.current)
    if (hueco.current) observador.observe(hueco.current)
    return () => {
      observador.disconnect()
    }
  }, [medir])

  useEffect(() => {
    if (!escena.current) return
    return escucharGestos(escena.current, {
      tocar: () => undefined,
      arrastrar: (dx, dy) => {
        mover((mirada, marco, imagen) => arrastrar(mirada, dx, dy, marco, imagen))
      },
      acercar: (factor, hasta, desde) => {
        mover((mirada, marco, imagen) => acercar(mirada, mirada.zoom * factor, marco, imagen, hasta, desde))
      },
    })
  }, [mover])

  useEffect(() => {
    if (estado !== 'listo') return
    const reloj = setTimeout(() => {
      setTarde(true)
    }, HASTA_LA_AYUDA)
    return () => {
      clearTimeout(reloj)
    }
  }, [estado])

  const ayuda = textoDeAyuda(revision, paisaje.ayuda, tarde)
  const listo = estado === 'listo'

  const disparar = () => {
    if (!actual.current) return
    if (revisar(actual.current.mirada, paisaje.encuadre).coincide) {
      alSacar()
      return
    }
    setInsistencia((veces) => veces + 1)
    clearTimeout(espera.current)
    decir(ayuda)
  }

  const alTeclear = (evento: KeyboardEvent) => {
    if (evento.ctrlKey || evento.metaKey || evento.altKey) return
    const { key, target } = evento
    if (key === 'Escape') {
      evento.preventDefault()
      alVolver()
      return
    }
    const flecha = FLECHAS[key]
    if (flecha) {
      // Sobre el control del zoom, las flechas lo mueven a él.
      if (target === control.current) return
      evento.preventDefault()
      const [x, y] = flecha
      mover((mirada, marco, imagen) =>
        limitar({ ...mirada, x: mirada.x + x * PASO, y: mirada.y + y * PASO }, marco, imagen),
      )
    } else if (key === '+' || key === '=' || key === '-') {
      evento.preventDefault()
      const paso = key === '-' ? -PASO_DE_ZOOM : PASO_DE_ZOOM
      mover((mirada, marco, imagen) => acercar(mirada, mirada.zoom + paso, marco, imagen))
    } else if (key === ' ' && !(target instanceof HTMLButtonElement)) {
      evento.preventDefault()
      if (!evento.repeat) disparar()
    }
  }

  return (
    <main ref={raiz} className={listo && revision.coincide ? 'camara encuadrada' : 'camara'} onKeyDown={alTeclear}>
      <h1 className="solo-lectores">Cámara</h1>
      <div ref={campo} className="campo" style={marco ? enPantalla(marco.campo) : undefined} />
      {listo && marco && <Visor marco={marco} />}
      <div
        ref={escena}
        className="escena"
        role="application"
        tabIndex={0}
        aria-label="Paisaje para encuadrar"
        aria-describedby="ayuda-de-la-camara"
        aria-busy={estado === 'cargando'}
      />
      <p id="ayuda-de-la-camara" className="solo-lectores">
        Con las flechas movés la cámara. Con más y menos cambiás el zoom. Con la barra espaciadora sacás
        la foto y con Escape volvés al mapa.
      </p>
      <div className="solo-lectores" role="status">
        <p key={dicho.numero}>{dicho.texto}</p>
      </div>

      <div className="sobre-el-paisaje">
        <div className="ayuda">
          {/* Reserva el lugar del texto más largo, para que el visor no cambie de tamaño. */}
          <p className="reserva" aria-hidden="true">
            {textoMasLargo(paisaje.ayuda)}
          </p>
          {listo && (
            <p key={insistencia} className={insistencia > 0 ? 'insiste' : undefined}>
              {ayuda}
            </p>
          )}
        </div>
        <div ref={hueco} className="hueco">
          {estado === 'cargando' && (
            <p className="preparando" role="status">
              Preparando la cámara…
            </p>
          )}
          {estado === 'error' && (
            <div className="papel" role="alert">
              <h2>No pudimos cargar el paisaje</h2>
              <p>Puede que se haya cortado la conexión. Probá de nuevo o volvé al mapa: no se pierde nada.</p>
              <button
                type="button"
                onClick={() => {
                  setEstado('cargando')
                  setIntento(intento + 1)
                  escena.current?.focus({ preventScroll: true })
                }}
              >
                Reintentar
              </button>
            </div>
          )}
        </div>
        <div className="controles">
          <button type="button" className="de-papel" onClick={alVolver}>
            Volver al mapa
          </button>
          <button
            type="button"
            className="disparador"
            aria-label="Sacar la foto"
            disabled={!listo}
            onClick={disparar}
          />
          <label className="zoom">
            <span>Zoom</span>
            <input
              ref={control}
              type="range"
              min={ZOOM.minimo}
              max={ZOOM.maximo}
              step={0.01}
              defaultValue={ZOOM.inicial}
              disabled={!listo}
              aria-label="Zoom"
              onChange={(evento) => {
                const zoom = Number(evento.target.value)
                mover((mirada, marco, imagen) => acercar(mirada, zoom, marco, imagen))
              }}
            />
          </label>
        </div>
      </div>
    </main>
  )
}

const enPantalla = ({ x, y, ancho, alto }: Marco['campo']): CSSProperties => ({
  left: x,
  top: y,
  width: ancho,
  height: alto,
})

/** Los bordes de la sombra llegan justo hasta el visor, que queda como su hueco. */
function Visor({ marco: { visor, campo } }: { marco: Marco }) {
  const arriba = visor.y - campo.y
  const izquierda = visor.x - campo.x
  return (
    <div className="sobre-el-campo" style={enPantalla(campo)}>
      <div
        className="sombra"
        style={{
          borderTopWidth: arriba,
          borderLeftWidth: izquierda,
          borderBottomWidth: campo.alto - arriba - visor.alto,
          borderRightWidth: campo.ancho - izquierda - visor.ancho,
        }}
      />
      {campo.y > 0 && <div className="orilla" />}
      <div className="visor" style={{ left: izquierda, top: arriba, width: visor.ancho, height: visor.alto }}>
        <i />
        <i />
        <i />
        <i />
      </div>
    </div>
  )
}
