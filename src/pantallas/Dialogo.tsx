import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'

interface Props {
  /** Id del elemento que le da nombre al diálogo. */
  titulo: string
  clase?: string
  alCerrar: () => void
  alTeclear?: (evento: KeyboardEvent) => void
  children: ReactNode
}

/** Diálogo modal del navegador: encierra el foco, se cierra con Escape y devuelve el foco al salir. */
export function Dialogo({ titulo, clase = '', alCerrar, alTeclear, children }: Props) {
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
      className={`papel ${clase}`}
      aria-labelledby={titulo}
      onKeyDown={alTeclear}
      onCancel={(evento) => {
        evento.preventDefault()
        alCerrar()
      }}
    >
      {children}
    </dialog>
  )
}
