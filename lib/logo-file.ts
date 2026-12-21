/**
 * Validación y lectura del logo de la empresa instaladora.
 *
 * El logo vive en `ProjectInfo.logo` como data URL. Este módulo es la única
 * fuente del límite y de los formatos admitidos: lo usan el panel
 * administrativo, el diálogo del membrete y las exportaciones que insertan la
 * imagen (PDF de memoria, ELEC-3 y ELEC-2).
 */

/** Tamaño máximo admitido para el logo: 512 KB. */
export const MAX_LOGO_BYTES = 512 * 1024

/** Tipos MIME admitidos. */
export const ALLOWED_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const

export type LogoFileDescriptor = { type: string; size: number }

export type LogoReadResult =
  | { ok: true; dataUrl: string }
  | { ok: false; error: string }

/**
 * Valida el archivo antes de leerlo. Devuelve el mensaje visible para el
 * usuario, o `null` cuando el archivo es admisible.
 */
export function validateLogoFile(file: LogoFileDescriptor): string | null {
  if (!(ALLOWED_LOGO_TYPES as readonly string[]).includes(file.type)) {
    return 'Formato no admitido: usá PNG, JPEG o WebP.'
  }
  if (file.size > MAX_LOGO_BYTES) {
    return 'El logo no puede superar 512 KB.'
  }
  return null
}

/**
 * El formato que espera `jsPDF.addImage`, derivado del encabezado del data URL.
 * Devuelve `null` cuando el data URL no es una imagen PNG, JPEG o WebP.
 */
export function logoDataUrlFormat(dataUrl: string): 'PNG' | 'JPEG' | 'WEBP' | null {
  const match = /^data:image\/([^;,]+)/i.exec(dataUrl)
  if (!match) return null
  switch (match[1].toLowerCase()) {
    case 'png':
      return 'PNG'
    case 'jpeg':
    case 'jpg':
      return 'JPEG'
    case 'webp':
      return 'WEBP'
    default:
      return null
  }
}

/**
 * Valida y lee un archivo de logo como data URL. No lanza: cualquier fallo de
 * validación o de lectura vuelve como `{ ok: false, error }` para que la UI lo
 * muestre en un `role="alert"`.
 */
export async function readLogoFile(file: Blob): Promise<LogoReadResult> {
  const validationError = validateLogoFile({ type: file.type, size: file.size })
  if (validationError) return { ok: false, error: validationError }

  if (typeof FileReader === 'undefined') {
    return { ok: false, error: 'No se pudo leer el archivo del logo.' }
  }

  return new Promise(resolve => {
    try {
      const reader = new FileReader()
      reader.onload = () => resolve({ ok: true, dataUrl: String(reader.result) })
      reader.onerror = () => resolve({ ok: false, error: 'No se pudo leer el archivo del logo.' })
      reader.readAsDataURL(file)
    } catch {
      resolve({ ok: false, error: 'No se pudo leer el archivo del logo.' })
    }
  })
}
