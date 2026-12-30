import type { Tamano } from '../src/contenido/tipos.ts'

/** Lee el ancho y el alto de un JPEG o un WebP sin decodificarlo. `null` si no es ninguno de los dos. */
export function medidasDeImagen(datos: Buffer): Tamano | null {
  try {
    if (datos.readUInt16BE(0) === 0xffd8) return medidasDeJpeg(datos)
    const esWebp = datos.toString('latin1', 0, 4) === 'RIFF' && datos.toString('latin1', 8, 12) === 'WEBP'
    return esWebp ? medidasDeWebp(datos) : null
  } catch {
    // El archivo se corta antes de decir cuánto mide.
    return null
  }
}

function medidasDeJpeg(datos: Buffer): Tamano | null {
  let posicion = 2
  while (posicion < datos.length) {
    if (datos.readUInt8(posicion) !== 0xff) return null
    const marca = datos.readUInt8(posicion + 1)
    // Los marcos van de C0 a CF, salvo tres códigos que son tablas.
    if (marca >= 0xc0 && marca <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marca)) {
      return { ancho: datos.readUInt16BE(posicion + 7), alto: datos.readUInt16BE(posicion + 5) }
    }
    posicion += 2 + datos.readUInt16BE(posicion + 2)
  }
  return null
}

function medidasDeWebp(datos: Buffer): Tamano | null {
  switch (datos.toString('latin1', 12, 16)) {
    case 'VP8X':
      return { ancho: datos.readUIntLE(24, 3) + 1, alto: datos.readUIntLE(27, 3) + 1 }
    case 'VP8 ':
      return { ancho: datos.readUInt16LE(26) & 0x3fff, alto: datos.readUInt16LE(28) & 0x3fff }
    case 'VP8L': {
      const bits = datos.readUInt32LE(21)
      return { ancho: (bits & 0x3fff) + 1, alto: ((bits >>> 14) & 0x3fff) + 1 }
    }
    default:
      return null
  }
}
