/**
 * Colores de identificación de conductores de la ITC-BT-19 §2.2. Son colores
 * físicos del cable, no tokens de tema: por eso van en línea y siempre con el
 * nombre escrito debajo. El RZ1-K unipolar de 0,6/1 kV se fabrica sin
 * coloración, así que la identificación se coloca en los extremos (Guía-BT-19).
 *
 * `swatch` es el color real del cable; `panel` es el mismo tono aclarado lo
 * justo para que un filete de 3 px se lea sobre el panel de resultados, que es
 * casi negro: un marrón a su luminosidad física desaparecería ahí. El filete no
 * es una muestra de color —el nombre va debajo—, así que la fidelidad del tono
 * pesa menos que la lectura.
 */
export const CONDUCTOR_COLORS = {
  brown: { name: 'Marrón', swatch: '#7b4a2d', panel: '#c07a4a' },
  black: { name: 'Negro', swatch: '#202226', panel: '#7d8590' },
  grey: { name: 'Gris', swatch: '#9ba3ac', panel: '#c3cad2' },
  blue: { name: 'Azul', swatch: '#3b7dd8', panel: '#6aa4ec' },
  greenYellow: {
    name: 'Verde-amarillo',
    swatch: 'repeating-linear-gradient(135deg, #1f9d55 0 4px, #f4c430 4px 8px)',
    panel: 'repeating-linear-gradient(90deg, #2fbd72 0 5px, #f2cf4a 5px 10px)',
  },
  red: { name: 'Rojo', swatch: '#b3261e', panel: '#f0706a' },
} as const

export type ConductorColor = (typeof CONDUCTOR_COLORS)[keyof typeof CONDUCTOR_COLORS]

/** Un conductor o canalización de la línea, con el color físico que lo identifica. */
export type ResultElement = { element: string; detail: string; colors?: readonly ConductorColor[] }
