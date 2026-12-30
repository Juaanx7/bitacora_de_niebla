import { distancia, entrePuntos, type Punto } from './proyeccion.ts'

export interface AlTocar {
  /** Un toque corto en un punto, sin arrastre ni segundo dedo. */
  tocar(punto: Punto): void
  arrastrar(dx: number, dy: number): void
  /**
   * `factor` es cuánto se agranda; `centro`, el punto entre los dedos o el del cursor; `antes`,
   * dónde estaba ese punto en el movimiento anterior.
   */
  acercar(factor: number, centro: Punto, antes: Punto): void
}

/** Lo que un dedo puede temblar sin que el toque se vuelva un arrastre. */
const TEMBLOR = 9

/** Traduce los punteros y la rueda en toques, arrastres y zoom. Devuelve cómo dejar de escuchar. */
export function escucharGestos(lienzo: HTMLElement, al: AlTocar): () => void {
  const dedos = new Map<number, Punto>()
  let recorrido = 0
  let esToque = false
  const control = new AbortController()
  const opciones = { signal: control.signal }
  const punto = (e: MouseEvent): Punto => {
    const { left, top } = lienzo.getBoundingClientRect()
    return { x: e.clientX - left, y: e.clientY - top }
  }

  lienzo.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      lienzo.setPointerCapture(e.pointerId)
      dedos.set(e.pointerId, punto(e))
      // El gesto recién vuelve a ser un toque cuando se levantaron todos los dedos.
      esToque = dedos.size === 1
      recorrido = 0
    },
    opciones,
  )

  lienzo.addEventListener(
    'pointermove',
    (e) => {
      const antes = dedos.get(e.pointerId)
      if (!antes) return
      const ahora = punto(e)
      dedos.set(e.pointerId, ahora)
      if (dedos.size === 1) {
        recorrido += distancia(antes, ahora)
        if (recorrido > TEMBLOR) esToque = false
        if (!esToque) al.arrastrar(ahora.x - antes.x, ahora.y - antes.y)
        return
      }
      const otro = [...dedos].find(([id]) => id !== e.pointerId)?.[1]
      if (dedos.size !== 2 || !otro) return
      al.acercar(
        Math.max(20, distancia(ahora, otro)) / Math.max(20, distancia(antes, otro)),
        entrePuntos(ahora, otro, 0.5),
        entrePuntos(antes, otro, 0.5),
      )
    },
    opciones,
  )

  const soltar = (e: PointerEvent) => {
    const estaba = dedos.delete(e.pointerId)
    if (estaba && esToque && e.type === 'pointerup') al.tocar(punto(e))
    if (dedos.size === 0) esToque = false
  }
  lienzo.addEventListener('pointerup', soltar, opciones)
  lienzo.addEventListener('pointercancel', soltar, opciones)

  lienzo.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      const pixeles = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * 30 : e.deltaY
      al.acercar(Math.exp(-Math.max(-300, Math.min(300, pixeles)) * 0.0012), punto(e), punto(e))
    },
    { ...opciones, passive: false },
  )

  return () => {
    control.abort()
  }
}
