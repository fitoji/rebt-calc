import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/**
 * La calculadora reparte su interfaz entre la orquestación y una pieza por
 * pestaña. Los tests que leen el marcado como texto no dependen de en qué
 * archivo quedó la pieza.
 */
export const CALCULATOR_UI_FILES = [
  'components/load-calculator.tsx',
  'components/resumen-tab.tsx',
  'components/cargas-tab.tsx',
  'components/lga-tab.tsx',
  'components/di-tab.tsx',
  'components/interiores-tab.tsx',
  'components/esquema-tab.tsx',
  'components/administrativos-tab.tsx',
]

export function readCalculatorUi() {
  return CALCULATOR_UI_FILES
    .map(file => readFileSync(path.join(root, file), 'utf8'))
    .join('\n')
}
