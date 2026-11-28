/**
 * Genera `components/elec2-symbols.tsx` a partir de los tres SVG del catálogo.
 *
 * Los símbolos del esquema unifilar son trazos medidos sobre la Guía BT-25
 * (figuras A a D). Se copian tal cual, sin redibujar, y sólo se normaliza el
 * color a `currentColor` y se engrosa el trazo: el PDF dibuja a 0,28 y el
 * impreso del ELEC-2 a 2,2, así que a la escala del símbolo el trazo original
 * desaparece al lado de las líneas de la plantilla.
 *
 * Uso: `node scripts/build-elec2-symbols.mjs`
 */
import fs from 'node:fs'

const files = {
  Pia: ['public/interruptor_termomagnetico.svg', '287 134 80 44'],
  Idif: ['public/interruptor_diferencial.svg', '205 195 74 70'],
  Surge: ['public/proteccion_contra_sobretensiones.svg', '151 271 63 103'],
}

const STROKE = { '0.280': '0.9', '1.000': '2.4' }

let out = ''
for (const [name, [file, viewBox]] of Object.entries(files)) {
  const svg = fs.readFileSync(file, 'utf8')
  const group = svg.match(/<g id="simbolo"[^>]*>([\s\S]*?)<\/g>/)
  const body = group[1]
    .trim()
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
    .join('\n')
    .replace(/stroke="#[0-9a-f]{6}"/g, 'stroke="currentColor"')
    .replace(/fill="#[0-9a-f]{6}"/g, 'fill="currentColor"')
    .replace(/stroke-linejoin="round"/g, 'strokeLinejoin="round"')
    .replace(/stroke-width="([0-9.]+)"/g, (_, width) => `strokeWidth="${STROKE[width] ?? width}"`)
  out += `\n/** Trazos del símbolo tal como vienen del PDF, en su sistema de coordenadas (${viewBox}). */\nexport function ${name}Paths() {\n  return (\n  <>\n${body}\n  </>\n  )\n}\n\nexport const ${name}ViewBox = [${viewBox.split(' ').join(', ')}] as const\n`
}

const header = `'use client'

/**
 * Símbolos del esquema unifilar, trazados sobre la Guía BT-25 (figuras A a D),
 * en \`design/referencias/guia-bt-25.pdf\`.
 *
 * Generado con \`scripts/build-elec2-symbols.mjs\`: no se redibuja a mano. Cada
 * grupo conserva su propio sistema de coordenadas; quien lo usa lo coloca con
 * un transform y le fija el color con currentColor.
 */
`

fs.writeFileSync('components/elec2-symbols.tsx', header + out)
console.log('components/elec2-symbols.tsx')
