import type { Documentation } from './project-documentation.ts'

/** Criterio cualitativo de ITC-BT-04 §3.1: ni potencia ni carga del edificio. */
export type ToggleKey = Exclude<keyof Documentation, 'outdoorLightingW' | 'poolsW'>

/** Las dos potencias que la previsión no puede deducir de las cargas del edificio. */
export type PowerKey = Extract<keyof Documentation, 'outdoorLightingW' | 'poolsW'>

/** Las dos potencias de documentación: rótulo, nota y el mismo campo en su sección. */
export const POWER_FIELDS: ReadonlyArray<{ key: PowerKey; label: string; hint: string }> = [
  {
    key: 'outdoorLightingW',
    label: 'Potencia de alumbrado exterior',
    hint: 'Alumbrado de viales y jardines · §3.1 k: proyecto por encima de 5 kW. Es una instalación propia (ITC-BT-09 §1): la ITC-BT-10 no le asigna bloque en la previsión del edificio, así que su potencia se declara solo para el veredicto del documento.',
  },
  {
    key: 'poolsW',
    label: 'Potencia de piscinas y fuentes',
    hint: 'Vasos de piscina y fuentes ornamentales · §3.1 n: proyecto por encima de 5 kW. La iluminación de fuentes y piscinas queda fuera de la ITC-BT-09 y la ITC-BT-10 no le asigna bloque: su potencia se declara solo para el veredicto del documento.',
  },
]

/** Los nueve criterios cualitativos de ITC-BT-04 §3.1 que la previsión no revela. */
export const TOGGLES: ReadonlyArray<{ key: ToggleKey; label: string; hint: string }> = [
  {
    key: 'publicConcurrence',
    label: 'Local de pública concurrencia',
    hint: '§3.1 i: un local de pública concurrencia exige proyecto, sin umbral de potencia.',
  },
  {
    key: 'fireRisk',
    label: 'Local con riesgo de incendio o explosión',
    hint: '§3.1 l: exige proyecto sin umbral, excepto los aparcamientos, que se juzgan por su ventilación (§3.1 g y h) y por la inspección inicial (§4.1 c de la ITC-BT-05).',
  },
  {
    key: 'fireRiskParking',
    label: 'Aparcamiento con riesgo de incendio o explosión',
    hint: '§4.1 c de la ITC-BT-05: la inspección inicial alcanza a los aparcamientos de clase I desde 25 plazas y los exime por debajo; la ITC-BT-04 §3.1 l nunca pide proyecto por un aparcamiento.',
  },
  {
    key: 'operatingRooms',
    label: 'Quirófanos y salas de intervención',
    hint: '§3.1 m: exigen proyecto sin umbral de potencia.',
  },
  {
    key: 'dampLocales',
    label: 'Locales húmedos, polvorientos o con riesgo de corrosión',
    hint: '§3.1 b: exigen proyecto cuando la previsión supera 10 kW.',
  },
  {
    key: 'wetLocales',
    label: 'Locales mojados',
    hint: '§3.1 c: exigen proyecto cuando la previsión supera 10 kW.',
  },
  {
    key: 'temporary',
    label: 'Instalación de carácter temporal',
    hint: '§3.1 d: exige proyecto cuando la previsión supera 50 kW.',
  },
  {
    key: 'liftingMachines',
    label: 'Líneas con apoyos comunes con AT, tensiones especiales, rótulos luminosos o cercas eléctricas',
    hint: '§3.1 j: solo lo que la previsión no revela. Los ascensores y las máquinas de elevación y transporte se deducen de los ascensores y motores de P2.',
  },
  {
    key: 'irveOutdoor',
    label: 'Recarga de vehículo eléctrico en el exterior',
    hint: '§3.1 z: en el exterior exige proyecto por encima de 10 kW.',
  },
  {
    key: 'irveMode4',
    label: 'Estaciones de recarga en modo de carga 4',
    hint: '§3.1 z: el modo 4 exige proyecto sin límite de potencia.',
  },
]

/** Los once rótulos, para vistas de sólo lectura como el resumen del proyecto. */
export const DOCUMENTATION_CRITERIA: ReadonlyArray<{ key: keyof Documentation; label: string }> = [
  ...POWER_FIELDS.map(({ key, label }) => ({ key, label })),
  ...TOGGLES.map(({ key, label }) => ({ key, label })),
]
