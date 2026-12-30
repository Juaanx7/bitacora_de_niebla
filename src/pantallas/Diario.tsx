import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import {
  ADORNOS_GENERALES,
  direccionDeAdorno,
  direccionDeDibujo,
  direccionDeFoto,
  type Contenido,
  type Lugar,
} from '../contenido'
import {
  contarRevelados,
  estadoDe,
  finalHabilitado,
  type Accion,
  type EstadoLugar,
  type Partida,
  type Personaje,
} from '../reglas'
import { BarraFinal } from './BarraFinal'
import { Dichos, quienesHablaronDe } from './Dichos'
import { textoDeFoto } from './FotoEnGrande'
import { FotoSola } from './FotoSola'
import { LoRevelado } from './LoRevelado'
import { Mesa } from './Mesa'
import { Titulo } from './Titulo'
import { useDeslizar } from './useDeslizar'

const PORTADA = 0
const ROLLO = 1
/** Antes de las fotos van la portada y el rollo. */
const PRIMERA_FOTO = 2

export const paginaDe = (indiceDelLugar: number) => PRIMERA_FOTO + indiceDelLugar

const ESTADOS: Record<EstadoLugar, string> = {
  pendiente: 'Sin encontrar',
  encontrado: 'Encontrada',
  revelado: 'Revelada',
}

interface Props {
  contenido: Contenido
  partida: Partida
  personaje: Personaje
  pagina: number
  /** La foto de esta página se acaba de sacar: se revela a la vista, una sola vez. */
  revelando: boolean
  hacer: (accion: Accion) => void
  alPasar: (pagina: number) => void
  alTerminarDeRevelar: () => void
  alVolver: () => void
  alVerFinal: () => void
}

/** Un cuaderno de a una página por vez: las demás no están, así que nadie las enfoca ni las lee. */
export function Diario(props: Props) {
  const { contenido, partida, pagina, revelando, alPasar, alTerminarDeRevelar, alVolver, alVerFinal } = props
  const total = contenido.lugares.length + PRIMERA_FOTO
  const [sentido, setSentido] = useState(0)
  const [ampliada, setAmpliada] = useState(false)
  const lugar = contenido.lugares[pagina - PRIMERA_FOTO]
  const revelada = lugar !== undefined && estadoDe(partida, lugar.id) === 'revelado'

  const puede = (cuantas: number) => pagina + cuantas >= 0 && pagina + cuantas < total
  const irA = (otra: number) => {
    if (otra === pagina || otra < 0 || otra >= total) return
    setSentido(Math.sign(otra - pagina))
    alPasar(otra)
  }
  const pasar = (cuantas: number) => {
    irA(pagina + cuantas)
  }
  const deslizar = useDeslizar(pasar, puede)

  // Se escucha en toda la ventana: tocar el papel saca el foco del diario.
  useEffect(() => {
    if (ampliada) return
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.ctrlKey || evento.metaKey || evento.altKey) return
      if (evento.key === 'ArrowLeft') pasar(-1)
      else if (evento.key === 'ArrowRight') pasar(1)
      else if (evento.key === 'Escape') alVolver()
      else return
      evento.preventDefault()
    }
    window.addEventListener('keydown', alTeclear)
    return () => {
      window.removeEventListener('keydown', alTeclear)
    }
  })

  const contenidoDeLaPagina = () => {
    if (pagina === PORTADA) return <Portada {...props} />
    if (pagina === ROLLO || !lugar) return <Rollo {...props} alElegir={irA} />
    return (
      <PaginaDeFoto
        {...props}
        lugar={lugar}
        numero={pagina - PRIMERA_FOTO + 1}
        alTocarLaFoto={() => {
          if (revelando) alTerminarDeRevelar()
          else setAmpliada(true)
        }}
      />
    )
  }

  return (
    <main className="diario">
      <Mesa />
      <div className="cuaderno">
        <div
          key={pagina}
          className={`hoja ${sentido > 0 ? 'desde-la-derecha' : sentido < 0 ? 'desde-la-izquierda' : ''}`}
          {...deslizar}
        >
          <div className="pliego">{contenidoDeLaPagina()}</div>
        </div>
      </div>
      <div className="pie-del-diario">
        {finalHabilitado(partida) && <BarraFinal alVerFinal={alVerFinal} />}
        <nav aria-label="Páginas del diario">
          <button
            type="button"
            className="de-papel cuadrado"
            aria-label="Página anterior"
            aria-disabled={!puede(-1)}
            onClick={() => {
              pasar(-1)
            }}
          >
            ‹
          </button>
          <p>
            <span>Página </span>
            {pagina + 1} de {total}
          </p>
          <button
            type="button"
            className="de-papel cuadrado"
            aria-label="Página siguiente"
            aria-disabled={!puede(1)}
            onClick={() => {
              pasar(1)
            }}
          >
            ›
          </button>
          <button type="button" className="cerrar" onClick={alVolver}>
            Cerrar el diario
          </button>
        </nav>
      </div>
      {revelando && <div className="destello" />}

      {ampliada && lugar && (
        <FotoSola
          direccion={direccionDeFoto(revelada ? lugar.foto : lugar.fotoDanada)}
          texto={textoDeFoto(lugar, pagina - PRIMERA_FOTO + 1, revelada)}
          alCerrar={() => {
            setAmpliada(false)
          }}
        />
      )}
    </main>
  )
}

const Adorno = ({ archivo, clase = '' }: { archivo: string; clase?: string }) => (
  <img className={`adorno ${clase}`} src={direccionDeAdorno(archivo)} alt="" />
)

const Adornos = ({ children }: { children: ReactNode }) => <div className="adornos">{children}</div>

/** El recorrido punteado, como en un mapa hecho a mano. */
const Recorrido = () => (
  <svg className="recorrido" viewBox="0 0 440 60" aria-hidden="true">
    <path d="M8 44Q90-6 190 28t160 0 82 8" />
  </svg>
)

const Reveladas = ({ contenido, partida }: Pick<Props, 'contenido' | 'partida'>) => (
  <p className="manuscrito">
    Fotos reveladas:{' '}
    <strong>
      {contarRevelados(partida)} de {contenido.lugares.length}
    </strong>
  </p>
)

function Portada({ contenido, partida, personaje }: Props) {
  const { titulo, zona, intro, caminos } = contenido.textos
  const camino = caminos.find(({ id }) => id === personaje.camino)
  return (
    <>
      <section className="carilla">
        <Adornos>
          <Adorno archivo="sierra.svg" clase="ancho" />
          <Adorno archivo="pajaros.svg" />
        </Adornos>
        <Titulo>{titulo}</Titulo>
        <p className="manuscrito">{zona}</p>
        <Recorrido />
        <p className="manuscrito">
          El diario de <strong>{personaje.nombre}</strong>
          <br />
          Camino {camino?.nombre}
        </p>
        <Reveladas contenido={contenido} partida={partida} />
        <Adornos>
          <Adorno archivo="pino.svg" />
          <Adorno archivo="camara.svg" />
          <Adorno archivo="pino.svg" />
        </Adornos>
      </section>
      <section className="carilla">
        <div className="nota">
          {intro.nota.map((parrafo) => (
            <p key={parrafo} className="manuscrito">
              {parrafo}
            </p>
          ))}
          <p className="manuscrito">
            <strong>{intro.firma}</strong>
          </p>
        </div>
      </section>
    </>
  )
}

function Rollo({ contenido, partida, alElegir }: Props & { alElegir: (pagina: number) => void }) {
  return (
    <>
      <section className="carilla">
        <Adornos>
          <Adorno archivo="camara.svg" clase="ancho" />
        </Adornos>
        <Titulo>El rollo</Titulo>
        <Reveladas contenido={contenido} partida={partida} />
        <p className="manuscrito">Tocá una foto para ir a su página.</p>
      </section>
      <section className="carilla">
        <ol className="tira">
          {contenido.lugares.map((lugar, indice) => {
            const estado = estadoDe(partida, lugar.id) ?? 'pendiente'
            const revelada = estado === 'revelado'
            const buscada = partida.buscado === lugar.id
            return (
              <li key={lugar.id}>
                <button
                  type="button"
                  className={buscada ? 'cuadro buscada' : 'cuadro'}
                  onClick={() => {
                    alElegir(paginaDe(indice))
                  }}
                >
                  <img
                    src={direccionDeFoto(revelada ? lugar.foto : lugar.fotoDanada)}
                    alt={textoDeFoto(lugar, indice + 1, revelada)}
                  />
                  {buscada && <span className="etiqueta">La que buscás</span>}
                  <span className="rotulo">
                    <strong>{estado === 'pendiente' ? `Foto ${indice + 1}` : lugar.nombre}</strong>
                    <span>{ESTADOS[estado]}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </section>
    </>
  )
}

interface PropsDeFoto extends Props {
  lugar: Lugar
  numero: number
  alTocarLaFoto: () => void
}

function PaginaDeFoto(props: PropsDeFoto) {
  const { contenido, partida, lugar, numero, revelando, alTerminarDeRevelar, alTocarLaFoto } = props
  const estado = estadoDe(partida, lugar.id)
  const revelada = estado === 'revelado'
  const [cargada, setCargada] = useState(false)
  const { ancho, alto } = lugar.paisaje.encuadre
  const texto = textoDeFoto(lugar, numero, revelada)

  return (
    <>
      <section className="carilla">
        <figure
          className={numero % 2 ? 'pegada' : 'pegada al-reves'}
          style={{ '--proporcion': ancho / alto } as CSSProperties}
        >
          <button
            type="button"
            aria-label={revelando ? `Terminar de revelar. ${texto}` : `Ver en grande. ${texto}`}
            onClick={alTocarLaFoto}
          >
            <img
              src={direccionDeFoto(revelada ? lugar.foto : lugar.fotoDanada)}
              alt=""
              draggable={false}
              onLoad={() => {
                setCargada(true)
              }}
              onError={revelando ? alTerminarDeRevelar : undefined}
            />
            {revelando && (
              <img
                className={cargada ? 'humedad se-va' : 'humedad'}
                src={direccionDeFoto(lugar.fotoDanada)}
                alt=""
                draggable={false}
                onAnimationEnd={alTerminarDeRevelar}
              />
            )}
          </button>
          <figcaption className="manuscrito">
            {revelada ? lugar.pieDeFoto : `foto ${numero}, ${estado === 'pendiente' ? '¿dónde será?' : 'sin revelar'}`}
          </figcaption>
        </figure>
      </section>
      <section className="carilla">
        {revelada ? (
          <>
            <Adornos>
              {lugar.adornos[0] && <Adorno archivo={lugar.adornos[0]} />}
              <img className="dibujo" src={direccionDeDibujo(lugar.dibujo.archivo)} alt="" />
              {lugar.adornos[1] && <Adorno archivo={lugar.adornos[1]} />}
            </Adornos>
            <Titulo>{lugar.nombre}</Titulo>
            <LoRevelado lugar={lugar} />
            <p className="sello">
              {contenido.textos.zona}
              <br />
              {lugar.toma.hora} h
            </p>
          </>
        ) : (
          <SinRevelar {...props} />
        )}
      </section>
    </>
  )
}

function SinRevelar({ contenido, partida, lugar, numero, hacer, alVolver }: PropsDeFoto) {
  const encontrado = estadoDe(partida, lugar.id) === 'encontrado'
  const dichos = quienesHablaronDe(lugar.id, contenido.vecinos, partida)
  // Mientras no se encuentre, ni siquiera los generales que también están en su ficha: la delatarían.
  const discretos = ADORNOS_GENERALES.filter((adorno) => !lugar.adornos.includes(adorno))
  const adornos = encontrado
    ? lugar.adornos
    : [0, 1].map((i) => discretos[(numero + i) % discretos.length] ?? ADORNOS_GENERALES[0])
  const buscada = partida.buscado === lugar.id
  return (
    <>
      <Adornos>
        {adornos.slice(0, 2).map((archivo) => (
          <Adorno key={archivo} archivo={archivo} />
        ))}
      </Adornos>
      <Titulo>{encontrado ? lugar.nombre : '¿Dónde es esto?'}</Titulo>
      <p className="manuscrito">{lugar.pista}</p>
      {dichos.length > 0 ? (
        <Dichos lugar={lugar.id} de={dichos} />
      ) : (
        <>
          <Recorrido />
          {/* Renglones para lo que todavía nadie contó. */}
          <div className="renglones" />
        </>
      )}
      <button
        type="button"
        onClick={() => {
          hacer({ tipo: 'buscarFoto', lugar: lugar.id })
          alVolver()
        }}
      >
        {buscada ? 'Volver al mapa' : 'Buscar esta foto'}
      </button>
    </>
  )
}
