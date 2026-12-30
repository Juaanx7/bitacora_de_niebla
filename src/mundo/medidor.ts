const CADA = 500
const UN_SEGUNDO = 1000
const CINCO_SEGUNDOS = 5000

/** Cartel con la fluidez del mapa, para probar en un teléfono. Se carga solo con `?medir` en la dirección. */
export class Medidor {
  private readonly cartel = document.createElement('p')
  private cuadros: { readonly cuando: number; readonly duracion: number }[] = []
  private reloj = 0
  private proximo = 0

  constructor(contenedor: HTMLElement) {
    this.cartel.className = 'medidor'
    this.cartel.ariaHidden = 'true'
    this.cartel.style.cssText = `
      position: absolute; left: 12px; top: calc(72px + env(safe-area-inset-top)); padding: 4px 10px;
      border-radius: 8px; background: rgb(29 51 69 / 0.85); color: #f8efdb; font-size: 0.8125rem;
      font-variant-numeric: tabular-nums; white-space: pre; pointer-events: none;`
    contenedor.append(this.cartel)
  }

  anotar(duracion: number, resolucion: number) {
    this.reloj += duracion
    this.cuadros.push({ cuando: this.reloj, duracion })
    if (this.reloj < this.proximo) return
    this.proximo = this.reloj + CADA
    this.cuadros = this.cuadros.filter(({ cuando }) => cuando > this.reloj - CINCO_SEGUNDOS)
    const ultimos = this.cuadros.filter(({ cuando }) => cuando > this.reloj - UN_SEGUNDO)
    const tiempo = ultimos.reduce((suma, cuadro) => suma + cuadro.duracion, 0)
    const porSegundo = Math.round((ultimos.length * 1000) / tiempo)
    const peor = Math.round(Math.max(...this.cuadros.map((cuadro) => cuadro.duracion)))
    this.cartel.textContent = [
      `${porSegundo} cuadros por segundo`,
      `El más lento: ${peor} ms`,
      `Resolución: ${resolucion.toLocaleString('es-AR')}`,
    ].join('\n')
  }

  /** Después de una pausa empieza de cero. */
  interrumpir() {
    this.cuadros = []
  }

  destruir() {
    this.cartel.remove()
  }
}
