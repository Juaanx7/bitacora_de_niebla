import { useEffect, useRef, type ReactNode } from 'react'

/** Título de pantalla. Al aparecer sube la vista y recibe el foco, así el lector de pantalla anuncia el cambio. */
export function Titulo({ children }: { children: ReactNode }) {
  const titulo = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    titulo.current?.focus({ preventScroll: true })
  }, [])
  return (
    <h1 ref={titulo} tabIndex={-1}>
      {children}
    </h1>
  )
}
