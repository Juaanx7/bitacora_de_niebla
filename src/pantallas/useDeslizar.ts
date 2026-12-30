import { useRef, type MouseEvent, type PointerEvent } from 'react'

/** Lo que se mueve el dedo antes de saber si va para el costado o para abajo. */
const DUDA = 10
/** Desde acá, soltar cambia de página. */
const ALCANZA = 56

interface Gesto {
  readonly dedo: number
  readonly x: number
  readonly y: number
  deCostado: boolean
}

/**
 * Pasa de página al deslizar el dedo de costado. Hacia arriba y hacia abajo desplaza el navegador: el
 * elemento necesita `touch-action: pan-y`. Un gesto que empezó hacia abajo nunca cambia de página.
 */
export function useDeslizar(pasar: (cuantas: number) => void, puede: (cuantas: number) => boolean) {
  const gesto = useRef<Gesto | null>(null)
  /** Después de deslizar sobre un botón, el toque no cuenta. */
  const deslizo = useRef(false)

  const terminar = (hoja: HTMLElement) => {
    gesto.current = null
    hoja.style.translate = ''
    hoja.style.transition = ''
  }

  return {
    onPointerDown(evento: PointerEvent<HTMLElement>) {
      deslizo.current = false
      if (evento.pointerType === 'mouse') return
      if (!evento.isPrimary) {
        // Con un segundo dedo ya no es una página que se pasa.
        terminar(evento.currentTarget)
        return
      }
      gesto.current = { dedo: evento.pointerId, x: evento.clientX, y: evento.clientY, deCostado: false }
    },
    onPointerMove(evento: PointerEvent<HTMLElement>) {
      const { current } = gesto
      if (current?.dedo !== evento.pointerId) return
      const dx = evento.clientX - current.x
      const dy = evento.clientY - current.y
      if (!current.deCostado) {
        if (Math.hypot(dx, dy) < DUDA) return
        if (Math.abs(dx) < Math.abs(dy) * 1.4) {
          gesto.current = null
          return
        }
        current.deCostado = true
        deslizo.current = true
        evento.currentTarget.setPointerCapture(evento.pointerId)
        // Mientras sigue al dedo no se suaviza; al soltarla, sí.
        evento.currentTarget.style.transition = 'none'
      }
      // En la primera y en la última, la hoja se resiste.
      evento.currentTarget.style.translate = `${dx * (puede(-Math.sign(dx)) ? 0.9 : 0.2)}px 0`
    },
    onPointerUp(evento: PointerEvent<HTMLElement>) {
      const { current } = gesto
      if (current?.dedo !== evento.pointerId) return
      terminar(evento.currentTarget)
      const dx = evento.clientX - current.x
      if (current.deCostado && Math.abs(dx) >= ALCANZA) pasar(-Math.sign(dx))
    },
    onPointerCancel(evento: PointerEvent<HTMLElement>) {
      terminar(evento.currentTarget)
    },
    onClickCapture(evento: MouseEvent) {
      if (!deslizo.current) return
      deslizo.current = false
      evento.preventDefault()
      evento.stopPropagation()
    },
  }
}
