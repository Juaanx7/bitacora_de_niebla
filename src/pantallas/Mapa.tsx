import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { pedirPaisaje } from '../camara/paisaje'
import { direccionDeDibujo, direccionDePaisaje, type Contenido, type Vecino } from '../contenido'
import type { Cercania, EstadoDeLaVista, Mundo, Suceso } from '../mundo'
import { estadoDe, finalHabilitado, type Accion, type Partida } from '../reglas'
import { AVISOS_DE_CERCANIA } from './avisos'
import { Bandeja } from './Bandeja'
import { BarraFinal } from './BarraFinal'
import { Conversacion } from './Conversacion'
import { FotoEnGrande } from './FotoEnGrande'
import { Mensajes, type Mensaje } from './Mensajes'

interface Props {
  contenido: Contenido
  partida: Partida
  visible: boolean
  hacer: (accion: Accion) => void
  /** Con un lugar, abre su página; sin él, la última que se vio. */
  alVerDiario: (lugar?: string) => void
  alAbrirCamara: (lugar: string) => void
  alVerFinal: () => void
}

const FLECHAS: Readonly<Record<string, { x: number; y: number }>> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
}

/** Cuánto dura el destaque de la bandeja al llegar, en milisegundos. */
const CELEBRACION = 3000
/** Aire entre la bandeja y lo que la cámara considera libre. */
const AIRE = 12

const sumar = (previos: readonly Mensaje[], texto: string): Mensaje[] => [
  ...previos.slice(-2),
  { numero: (previos.at(-1)?.numero ?? 0) + 1, texto },
]

export function Mapa(props: Props) {
  const { contenido, partida, visible, hacer, alVerDiario, alAbrirCamara, alVerFinal } = props
  const { lugares, vecinos } = contenido
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'error'>('cargando')
  const [vista, setVista] = useState<EstadoDeLaVista>({
    todo: false,
    puedeAcercar: true,
    puedeAlejar: true,
  })
  const [idCerca, setIdCerca] = useState<string | null>(null)
  const [idHablando, setIdHablando] = useState<string | null>(null)
  const [cercania, setCercania] = useState<{ lugar: string; aviso: Cercania } | null>(null)
  /** Los lugares donde se puede abrir la cámara ahora mismo, del más cercano al más lejano. */
  const [aca, setAca] = useState<readonly string[]>([])
  const [celebra, setCelebra] = useState(false)
  /** Id del lugar de la foto con la que se abrió la vista en grande. */
  const [idAbierta, setIdAbierta] = useState<string | null>(null)
  // El foco se marca recién al usar el teclado: el mapa lo recibe solo al aparecer.
  const [conTeclado, setConTeclado] = useState(false)
  // Quedan los últimos: si dos cosas pasan casi juntas, la segunda no tapa a la primera.
  // El número distingue dos anuncios iguales seguidos, para que el lector los vuelva a leer.
  const [anuncios, setAnuncios] = useState<readonly Mensaje[]>([])
  const [mensajes, setMensajes] = useState<readonly Mensaje[]>([])

  const marco = useRef<HTMLDivElement>(null)
  const base = useRef<HTMLDivElement>(null)
  const mundo = useRef<Mundo | null>(null)
  const cerca = vecinos.find(({ id }) => id === idCerca)
  const hablando = vecinos.find(({ id }) => id === idHablando)

  const indiceBuscado = lugares.findIndex(({ id }) => id === partida.buscado)
  const buscado = lugares[indiceBuscado]
  const tapado = Boolean(hablando) || idAbierta !== null
  // Si hay dos a mano, gana la foto que se está buscando.
  const idCamara = aca.find((id) => id === partida.buscado) ?? aca[0]
  const paisaje = lugares.find(({ id }) => id === idCamara)?.paisaje.archivo

  const anunciar = (texto: string) => {
    setAnuncios((previos) => sumar(previos, texto))
  }
  const avisar = (texto: string) => {
    anunciar(texto)
    setMensajes((previos) => sumar(previos, texto))
  }
  const quitarMensaje = useCallback((numero: number) => {
    setMensajes((previos) => previos.filter((mensaje) => mensaje.numero !== numero))
  }, [])

  const alOcurrir = (suceso: Suceso) => {
    const nombreDe = (id: string) => lugares.find((lugar) => lugar.id === id)?.nombre ?? ''
    switch (suceso.tipo) {
      case 'avance':
        hacer({ tipo: 'despejar', celdas: suceso.celdas })
        hacer({ tipo: 'moverPersonaje', posicion: suceso.posicion })
        return
      case 'lugarEncontrado':
        hacer({ tipo: 'encontrarLugar', lugar: suceso.lugar })
        // Si era el que se buscaba, lo dice el cambio de cercanía.
        if (suceso.lugar !== partida.buscado) {
          avisar(`Encontraste otra foto del rollo: ${nombreDe(suceso.lugar)}.`)
        }
        return
      case 'lugarVisitado':
        if (suceso.lugar !== partida.buscado) anunciar(`Llegaste a ${nombreDe(suceso.lugar)}.`)
        return
      case 'cercania': {
        const { lugar, cercania: aviso } = suceso
        const texto = AVISOS_DE_CERCANIA[aviso]
        setCercania({ lugar, aviso })
        if (cercania?.lugar === lugar) {
          setCelebra(aviso === 'aca')
          anunciar(aviso === 'aca' ? `${texto} Llegaste a ${nombreDe(lugar)}.` : `${texto}.`)
        } else if (cercania) {
          setCelebra(false)
          anunciar(`Ahora buscás la foto ${lugares.findIndex(({ id }) => id === lugar) + 1}. ${texto}.`)
        }
        return
      }
      case 'aca':
        setAca(suceso.lugares)
        if (suceso.lugares.length > 0) anunciar('Podés abrir la cámara.')
        return
      case 'vecinoCerca': {
        setIdCerca(suceso.vecino)
        const vecino = vecinos.find(({ id }) => id === suceso.vecino)
        if (vecino) anunciar(`Estás cerca de ${vecino.nombre}. Podés hablarle.`)
        return
      }
      case 'hablar':
        setIdHablando(suceso.vecino)
        return
      case 'sinCamino':
        anunciar('Por ahí no se puede ir.')
        return
      case 'vista':
        setVista(suceso.vista)
    }
  }

  // El mundo se crea una sola vez, así que mira lo último a través de esta referencia.
  const ultimo = useRef({ partida, visible, alOcurrir })
  useEffect(() => {
    ultimo.current = { partida, visible, alOcurrir }
  })

  useEffect(() => {
    const contenedor = marco.current
    if (!contenedor) return
    let vigente = true
    const loQueTapa = () => {
      const arriba = base.current?.getBoundingClientRect().top
      return arriba === undefined ? 0 : contenedor.getBoundingClientRect().bottom - arriba + AIRE
    }
    const observador = new ResizeObserver(() => {
      // Detrás de otra pantalla el mapa está escondido y todo mide cero.
      if (contenedor.clientHeight > 0) mundo.current?.ordenar({ tipo: 'dejarLibre', abajo: loQueTapa() })
    })
    if (base.current) observador.observe(base.current)
    const { partida: inicial } = ultimo.current
    import('../mundo')
      .then(({ crearMundo }) => {
        // Si la pantalla se fue mientras se descargaba, no hace falta armar nada.
        if (!vigente) return null
        return crearMundo({
          contenedor,
          lugares,
          vecinos,
          partida: inicial,
          abajo: loQueTapa(),
          direccionDeDibujo,
          alOcurrir: (suceso) => {
            if (vigente) ultimo.current.alOcurrir(suceso)
          },
        })
      })
      .then((creado) => {
        if (!creado) return
        if (!vigente) {
          creado.destruir()
          return
        }
        mundo.current = creado
        creado.ordenar({ tipo: 'dejarLibre', abajo: loQueTapa() })
        creado.actualizar(ultimo.current.partida)
        creado.ordenar({ tipo: 'pausar', pausa: !ultimo.current.visible })
        setEstado('listo')
      })
      .catch((error: unknown) => {
        console.warn('No se pudo mostrar el mapa.', error)
        if (vigente) setEstado('error')
      })
    return () => {
      mundo.current?.ordenar({ tipo: 'guardar' })
      vigente = false
      observador.disconnect()
      mundo.current?.destruir()
      mundo.current = null
    }
  }, [lugares, vecinos])

  useEffect(() => {
    mundo.current?.actualizar(partida)
  }, [partida])

  useEffect(() => {
    mundo.current?.ordenar({ tipo: 'pausar', pausa: !visible })
    if (!visible) {
      mundo.current?.ordenar({ tipo: 'guardar' })
      return
    }
    window.scrollTo(0, 0)
    marco.current?.focus({ preventScroll: true })
  }, [visible])

  // El botón que abrió un diálogo puede haber desaparecido: sin esto, el foco se perdería.
  useEffect(() => {
    if (visible && !tapado && document.activeElement === document.body) {
      marco.current?.focus({ preventScroll: true })
    }
  }, [visible, tapado])

  // Se adelanta la descarga recién al llegar. Si falla, la cámara lo vuelve a intentar y lo explica.
  useEffect(() => {
    if (paisaje) void pedirPaisaje(direccionDePaisaje(paisaje))
  }, [paisaje])

  useEffect(() => {
    if (!celebra) return
    const espera = setTimeout(() => {
      setCelebra(false)
    }, CELEBRACION)
    return () => {
      clearTimeout(espera)
    }
  }, [celebra])

  useEffect(() => {
    const guardar = () => mundo.current?.ordenar({ tipo: 'guardar' })
    const alOcultar = () => {
      if (document.hidden) guardar()
    }
    document.addEventListener('visibilitychange', alOcultar)
    window.addEventListener('pagehide', guardar)
    return () => {
      document.removeEventListener('visibilitychange', alOcultar)
      window.removeEventListener('pagehide', guardar)
    }
  }, [])

  const alTeclear = (evento: KeyboardEvent) => {
    if (tapado || evento.ctrlKey || evento.metaKey || evento.altKey) return
    const flecha = FLECHAS[evento.key]
    if (flecha) {
      evento.preventDefault()
      mundo.current?.ordenar({ tipo: 'caminarHacia', ...flecha })
    } else if (evento.key === '+' || evento.key === '=') {
      mundo.current?.ordenar({ tipo: 'acercar' })
    } else if (evento.key === '-') {
      mundo.current?.ordenar({ tipo: 'alejar' })
    } else if (evento.key === 'Enter' && evento.target === marco.current && cerca) {
      evento.preventDefault()
      setIdHablando(cerca.id)
    }
  }

  const contarPistas = ({ id, nombre, pistas }: Vecino) => {
    hacer({ tipo: 'hablarConVecino', vecino: id })
    const utiles = Object.keys(pistas).filter((lugar) => {
      const estado = estadoDe(partida, lugar)
      return estado !== undefined && estado !== 'revelado'
    }).length
    if (utiles === 0) avisar(`Las fotos que conoce ${nombre} ya están reveladas.`)
    else if (utiles === 1) avisar(`Quedó anotada 1 pista de ${nombre}.`)
    else avisar(`Quedaron anotadas ${utiles} pistas de ${nombre}.`)
  }

  return (
    <main
      className="mapa"
      hidden={!visible}
      onKeyDown={alTeclear}
      onKeyUp={() => {
        setConTeclado(true)
      }}
      onPointerDown={() => {
        setConTeclado(false)
      }}
    >
      <h1 className="solo-lectores">Mapa del pueblo</h1>
      <div
        ref={marco}
        className={conTeclado ? 'marco con-teclado' : 'marco'}
        role="application"
        tabIndex={0}
        aria-label="Mapa ilustrado del pueblo entre la niebla"
        aria-describedby="ayuda-del-mapa"
        aria-busy={estado === 'cargando'}
      />
      <p id="ayuda-del-mapa" className="solo-lectores">
        Con las flechas caminás hasta el próximo cruce. Con más y menos cambiás el zoom. Con Enter
        hablás con el vecino que tengas cerca.
      </p>
      <div className="solo-lectores" role="status" aria-atomic="false">
        {anuncios.map(({ numero, texto }) => (
          <p key={numero}>{texto}</p>
        ))}
      </div>

      {estado === 'cargando' && <p className="cargando-mapa">Abriendo el mapa…</p>}
      {estado === 'error' && (
        <div className="papel sin-mapa" role="alert">
          <h2>No pudimos mostrar el mapa</h2>
          <p>
            Puede que este dispositivo no lo soporte o que se haya cortado la conexión. Probá
            recargar la página. Mientras tanto, podés seguir viendo tu diario.
          </p>
        </div>
      )}

      <div className="barra-del-mapa">
        <button
          type="button"
          className="de-papel"
          onClick={() => {
            alVerDiario()
          }}
        >
          Diario
        </button>
        {estado === 'listo' && (
          <>
            <button
              type="button"
              className="de-papel"
              onClick={() => {
                mundo.current?.ordenar({ tipo: 'verTodo', todo: !vista.todo })
              }}
            >
              {vista.todo ? 'Volver a caminar' : 'Ver todo el mapa'}
            </button>
            <button
              type="button"
              className="de-papel cuadrado"
              aria-label="Alejar"
              aria-disabled={!vista.puedeAlejar}
              onClick={() => {
                mundo.current?.ordenar({ tipo: 'alejar' })
              }}
            >
              −
            </button>
            <button
              type="button"
              className="de-papel cuadrado"
              aria-label="Acercar"
              aria-disabled={!vista.puedeAcercar}
              onClick={() => {
                mundo.current?.ordenar({ tipo: 'acercar' })
              }}
            >
              +
            </button>
          </>
        )}
      </div>

      <Mensajes mensajes={mensajes} enPausa={tapado || !visible} alTerminar={quitarMensaje} />

      <div className="pie-del-mapa">
        <div className="a-mano">
          {cerca && !hablando && (
            <button
              type="button"
              onClick={() => {
                setIdHablando(cerca.id)
              }}
            >
              Hablar con {cerca.nombre}
            </button>
          )}
          {idCamara && (
            <button
              type="button"
              onClick={() => {
                alAbrirCamara(idCamara)
              }}
            >
              Abrir la cámara
            </button>
          )}
        </div>
        <div ref={base} className="base">
          {buscado && (
            <Bandeja
              lugar={buscado}
              numero={indiceBuscado + 1}
              cercania={cercania?.lugar === buscado.id ? cercania.aviso : null}
              celebra={celebra}
              alAbrir={() => {
                setIdAbierta(buscado.id)
              }}
            />
          )}
          {finalHabilitado(partida) && <BarraFinal alVerFinal={alVerFinal} />}
        </div>
      </div>

      {hablando && (
        <Conversacion
          vecino={hablando}
          alEscucharTodo={() => {
            contarPistas(hablando)
          }}
          alCerrar={() => {
            setIdHablando(null)
          }}
        />
      )}

      {idAbierta && (
        <FotoEnGrande
          contenido={contenido}
          partida={partida}
          inicial={idAbierta}
          aca={aca}
          hacer={hacer}
          alCerrar={() => {
            setIdAbierta(null)
          }}
          alAbrirCamara={(id) => {
            setIdAbierta(null)
            alAbrirCamara(id)
          }}
          alIrAlLugar={
            estado === 'listo'
              ? (id) => {
                  setIdAbierta(null)
                  mundo.current?.ordenar({ tipo: 'irAlLugar', lugar: id })
                }
              : null
          }
          alVerEnElDiario={(id) => {
            setIdAbierta(null)
            alVerDiario(id)
          }}
        />
      )}
    </main>
  )
}
