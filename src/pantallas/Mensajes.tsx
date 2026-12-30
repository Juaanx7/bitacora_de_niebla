import { useEffect } from 'react'

export interface Mensaje {
  readonly numero: number
  readonly texto: string
}

interface Props {
  mensajes: readonly Mensaje[]
  /** Con algo por encima del mapa no se leen, así que esperan. */
  enPausa: boolean
  alTerminar: (numero: number) => void
}

/** Carteles que se van solos. A los lectores de pantalla les llegan por los anuncios del mapa. */
export function Mensajes({ mensajes, enPausa, alTerminar }: Props) {
  return (
    <div className="mensajes" aria-hidden="true">
      {mensajes.map((mensaje) => (
        <Cartel key={mensaje.numero} mensaje={mensaje} enPausa={enPausa} alTerminar={alTerminar} />
      ))}
    </div>
  )
}

const duracion = (texto: string) => 3500 + texto.length * 60

function Cartel({ mensaje, enPausa, alTerminar }: Omit<Props, 'mensajes'> & { mensaje: Mensaje }) {
  const { numero, texto } = mensaje
  useEffect(() => {
    if (enPausa) return
    const espera = setTimeout(() => {
      alTerminar(numero)
    }, duracion(texto))
    return () => {
      clearTimeout(espera)
    }
  }, [numero, texto, enPausa, alTerminar])
  return <p className="mensaje">{texto}</p>
}
