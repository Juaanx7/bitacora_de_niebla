import { BufferImageSource, CanvasSource, Mesh, MeshGeometry, Shader, UniformGroup } from 'pixi.js'
import { ALTO_DE_MASCARA, ANCHO_DE_MASCARA, COLUMNAS, FILAS, type Mascara } from './niebla.ts'
import { crearAzar } from './paisaje.ts'
import { ALTO, ANCHO } from './proyeccion.ts'

const VERTICES = `
in vec2 aPosition;
in vec2 aUV;
out vec2 vMundo;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vMundo = aPosition;
}`

// Dos capas de la misma acuarela, a distinta escala, para que no se note que se repite.
const PINTURA = `
precision highp float;
in vec2 vMundo;
out vec4 finalColor;
uniform sampler2D uMascara;
uniform sampler2D uAcuarela;
uniform vec2 uCorrimiento;
uniform float uBorde;
void main() {
  vec3 grande = texture(uAcuarela, vMundo / 1500.0 + uCorrimiento).rgb;
  vec3 chica = texture(uAcuarela, vMundo.yx / 640.0 - uCorrimiento * 1.7).rgb;
  vec3 color = mix(grande, chica, 0.4);
  // Al ver todo el mapa hace falta una capa más grande: si no, la repetición salta a la vista.
  color = mix(color, texture(uAcuarela, vMundo / 5600.0 + uCorrimiento).rgb, uBorde * 0.75);
  float grano = (color.g - 0.89) * 5.0;

  vec2 mundo = vec2(${ANCHO}.0, ${ALTO}.0);
  vec2 orilla = min(vMundo, mundo - vMundo);
  // Detrás de la bandeja puede verse el borde de abajo: ahí la niebla cierra de a poco, y del lado de afuera.
  float adentro = step(0.0, min(orilla.x, vMundo.y));
  adentro *= smoothstep(-70.0, 0.0, mundo.y - vMundo.y + min(0.0, grano * 20.0));
  adentro *= mix(1.0, smoothstep(0.0, 130.0, min(orilla.x, orilla.y) + grano * 40.0), uBorde);

  float visto = texture(uMascara, vMundo / vec2(${ANCHO_DE_MASCARA}.0, ${ALTO_DE_MASCARA}.0)).r;
  float claro = smoothstep(0.12, 0.82, visto + grano * 0.16 * (1.0 - visto) * step(0.02, visto)) * adentro;
  float alfa = mix(0.965, 1.0, 1.0 - adentro) * (1.0 - claro);
  finalColor = vec4(color * alfa, alfa);
}`

/** Hasta dónde sigue la niebla más allá del mundo, para cubrir los costados al ver todo el mapa. */
const SOBRANTE = 9000
const LADO_DE_ACUARELA = 512

export class Bruma {
  readonly malla: Mesh<MeshGeometry, Shader>
  private readonly mascara: BufferImageSource
  private readonly acuarela: CanvasSource
  private readonly valores = new UniformGroup({
    uCorrimiento: { value: new Float32Array([0, 0]), type: 'vec2<f32>' },
    uBorde: { value: 0, type: 'f32' },
  })

  constructor(mascara: Mascara) {
    this.mascara = new BufferImageSource({
      resource: mascara.valores,
      width: COLUMNAS,
      height: FILAS,
      format: 'r8unorm',
      alphaMode: 'no-premultiply-alpha',
      scaleMode: 'linear',
      addressMode: 'clamp-to-edge',
    })
    this.acuarela = new CanvasSource({
      resource: pintarAcuarela(),
      scaleMode: 'linear',
      addressMode: 'repeat',
    })
    const [x0, y0, x1, y1] = [-SOBRANTE, -SOBRANTE, ANCHO + SOBRANTE, ALTO + SOBRANTE]
    this.malla = new Mesh({
      geometry: new MeshGeometry({
        positions: new Float32Array([x0, y0, x1, y0, x1, y1, x0, y1]),
        uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
        indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
      }),
      shader: Shader.from({
        gl: { vertex: VERTICES, fragment: PINTURA },
        resources: {
          uMascara: this.mascara,
          uAcuarela: this.acuarela,
          valores: this.valores,
        },
      }),
    })
  }

  /** Vuelve a subir la máscara a la placa de video. */
  actualizar() {
    this.mascara.update()
  }

  /** `borde` va de 0, al caminar, a 1, al ver todo el mapa: ahí la niebla cierra contra los límites. */
  mover(milisegundos: number, borde: number) {
    const t = milisegundos / 1000
    const corrimiento = this.valores.uniforms.uCorrimiento
    corrimiento[0] = t * 0.0021 + Math.sin(t / 17) * 0.012
    corrimiento[1] = Math.sin(t / 23) * 0.016
    this.valores.uniforms.uBorde = borde
    this.valores.update()
  }

  destruir() {
    this.malla.geometry.destroy(true)
    this.malla.shader?.destroy(true)
    this.malla.destroy()
    this.mascara.destroy()
    this.acuarela.destroy()
  }
}

/** Manchas crema que encajan consigo mismas en los bordes, para poder repetirlas. */
function pintarAcuarela(): HTMLCanvasElement {
  const azar = crearAzar(29)
  const lienzo = document.createElement('canvas')
  lienzo.width = lienzo.height = LADO_DE_ACUARELA
  const c = lienzo.getContext('2d')
  if (!c) return lienzo
  c.fillStyle = '#f1ead6'
  c.fillRect(0, 0, LADO_DE_ACUARELA, LADO_DE_ACUARELA)
  for (let i = 0; i < 90; i++) {
    const x = azar.entre(0, LADO_DE_ACUARELA)
    const y = azar.entre(0, LADO_DE_ACUARELA)
    const radio = azar.entre(35, 120)
    const color = azar.uno(['255,251,238', '213,215,203', '232,221,195'])
    for (const dx of [-LADO_DE_ACUARELA, 0, LADO_DE_ACUARELA]) {
      for (const dy of [-LADO_DE_ACUARELA, 0, LADO_DE_ACUARELA]) {
        const [cx, cy] = [x + dx, y + dy]
        if (Math.max(cx, cy) + radio < 0 || Math.min(cx, cy) - radio > LADO_DE_ACUARELA) continue
        const mancha = c.createRadialGradient(cx, cy, 0, cx, cy, radio)
        mancha.addColorStop(0, `rgba(${color},.6)`)
        mancha.addColorStop(1, `rgba(${color},0)`)
        c.fillStyle = mancha
        c.fillRect(cx - radio, cy - radio, radio * 2, radio * 2)
      }
    }
  }
  return lienzo
}
