import { useLayoutEffect, useRef, type ReactNode } from 'react'

interface Props {
  /** Id del elemento que le da nombre al diálogo. */
  titulo: string
  alCerrar: () => void
  children: ReactNode
}

/** Diálogo modal del navegador: encierra el foco, se cierra con Escape y devuelve el foco al salir. */
export function Dialogo({ titulo, alCerrar, children }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null)
  // De tipo layout para cerrarlo antes de que salga de la página: así el navegador devuelve el foco.
  useLayoutEffect(() => {
    const elemento = dialogo.current
    elemento?.showModal()
    return () => {
      elemento?.close()
    }
  }, [])
  return (
    <dialog
      ref={dialogo}
      className="papel"
      aria-labelledby={titulo}
      onCancel={(evento) => {
        evento.preventDefault()
        alCerrar()
      }}
    >
      {children}
    </dialog>
  )
}
