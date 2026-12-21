/**
 * Cuatro proyectos de ejemplo listos para sembrar al primer arranque
 * (plan 012, E0). Módulo puro: sin React, sin DOM, sin red. Cada payload es
 * un `CalculatorInputs` completo que pasa `readProjectExport`.
 */
import type { CalculatorInputs, ProjectInfo } from './calculator-storage.ts'
import colon24Inputs from './project-examples-data.json' with { type: 'json' }

export interface ExampleProject {
  slug: string
  name: string
  description?: string
  payload: CalculatorInputs
  projectInfo: ProjectInfo
}

/** Datos de la empresa instaladora, comunes a los cuatro ejemplos. */
const COMPANY = {
  companyName: 'Instalaciones Eléctricas Meridiano S.L.',
  companyNif: 'B12345678',
  companyAddress: 'Calle de los Electricistas 14, 28045 Madrid',
  phone: '910 555 014',
  email: 'proyectos@meridiano-electricidad.es',
  installerNumber: 'MADRID-28-04127',
  logo: '',
}

type ProjectInfoFields = Pick<
  ProjectInfo,
  | 'titularName'
  | 'uso'
  | 'workAddress'
  | 'addressCity'
  | 'addressPostalCode'
  | 'floors'
  | 'installType'
  | 'distributorName'
>

function projectInfo(fields: ProjectInfoFields): ProjectInfo {
  return { ...COMPANY, ...fields }
}

const UNIFAMILIAR_PAYLOAD: CalculatorInputs = {
  housing: [
    { id: 'unifamiliar-housing-1', level: 'Elevada', power: 9200, homes: 1, area: 130 },
  ],
  locals: [],
  garages: [],
  elevators: [],
  motors: [],
  otherLoads: [],
  parking: 2,
  irveOption: 3,
  installationType: 'single-user',
}

const COLON_24_PAYLOAD = colon24Inputs as unknown as CalculatorInputs

const PASO_DE_LA_ARENA_PAYLOAD: CalculatorInputs = {
  housing: Array.from({ length: 6 }, (_, index) => ({
    id: `paso-arena-housing-${index + 1}`,
    level: 'Básica' as const,
    power: 5750,
    homes: 1,
    area: 90,
  })),
  locals: [
    { id: 'paso-arena-local-1', name: 'Local 1', type: 'Comercial/oficina', area: 60, real: 0 },
    { id: 'paso-arena-local-2', name: 'Local 2', type: 'Comercial/oficina', area: 40, real: 0 },
  ],
  garages: [
    { id: 'paso-arena-garage-1', name: 'Garaje 1', ventilation: 'Forzada', area: 400, plazas: 24 },
  ],
  elevators: [],
  motors: [],
  otherLoads: [],
  parking: 40,
  irveOption: 2,
  installationType: 'centralized',
}

const NAVE_INDUSTRIAL_PAYLOAD: CalculatorInputs = {
  housing: [],
  locals: [
    ...Array.from({ length: 6 }, (_, index) => ({
      id: `nave-ruta8-local-${index + 1}`,
      name: `Nave ${index + 1}`,
      type: 'Industria' as const,
      area: 250,
      real: 0,
    })),
    { id: 'nave-ruta8-local-7', name: 'Local 1', type: 'Comercial/oficina', area: 80, real: 0 },
  ],
  garages: [],
  elevators: [],
  motors: [],
  otherLoads: [],
  parking: 8,
  irveOption: 3,
  installationType: 'single-user',
}

const EXAMPLES: ExampleProject[] = [
  {
    slug: 'vivienda-unifamiliar',
    name: 'Vivienda unifamiliar aislada',
    description: 'Una vivienda Elevada de 9200 W en dos plantas, con dos plazas de aparcamiento e IRVE mínimo legal.',
    payload: UNIFAMILIAR_PAYLOAD,
    projectInfo: projectInfo({
      titularName: 'Lucía Fernández Ortega',
      uso: 'Vivienda unifamiliar',
      workAddress: 'Calle del Tejar 8, 28430 Alpedrete (Madrid)',
      addressCity: 'Alpedrete',
      addressPostalCode: '28430',
      floors: '2',
      installType: 'nueva',
      distributorName: 'Iberdrola',
    }),
  },
  {
    slug: 'edificio-colon-24',
    name: 'Edificio Colón 24 · 11 viviendas',
    description: 'Once viviendas, dos locales, garaje forzado y natural, ascensor, alumbrado y LGA/DI con 16 derivaciones.',
    payload: COLON_24_PAYLOAD,
    projectInfo: projectInfo({
      titularName: 'Comunidad de Propietarios Colón 24',
      uso: 'Edificio de viviendas con locales y garaje',
      workAddress: 'Calle de Colón 24, 46004 Valencia',
      addressCity: 'Valencia',
      addressPostalCode: '46004',
      floors: '4',
      installType: 'reforma',
      distributorName: 'i-DE Redes Eléctricas Inteligentes',
    }),
  },
  {
    slug: 'comunidad-paso-de-la-arena',
    name: 'Comunidad Paso de la Arena · garaje + IRVE',
    description: 'Seis viviendas, dos locales y un garaje forzado de 24 plazas con recarga de vehículos eléctricos con SPL.',
    payload: PASO_DE_LA_ARENA_PAYLOAD,
    projectInfo: projectInfo({
      titularName: 'Comunidad de Propietarios Paso de la Arena',
      uso: 'Edificio de viviendas con garaje e IRVE',
      workAddress: 'Calle Paso de la Arena 12, 33401 Avilés (Asturias)',
      addressCity: 'Avilés',
      addressPostalCode: '33401',
      floors: '3',
      installType: 'ampliacion',
      distributorName: 'E-Distribución Redes Digitales',
    }),
  },
  {
    slug: 'nave-industrial-ruta-8',
    name: 'Nave industrial Ruta 8 · 6 locales',
    description: 'Seis naves industriales y un local comercial en una planta, sin viviendas ni garajes.',
    payload: NAVE_INDUSTRIAL_PAYLOAD,
    projectInfo: projectInfo({
      titularName: 'Logística Ruta 8 S.L.',
      uso: 'Naves industriales y locales',
      workAddress: 'Ruta 8, km 12, 50014 Zaragoza',
      addressCity: 'Zaragoza',
      addressPostalCode: '50014',
      floors: '1',
      installType: 'nueva',
      distributorName: 'Endesa Distribución',
    }),
  },
]

/** Devuelve copias independientes de los cuatro ejemplos. */
export function exampleProjects(): ExampleProject[] {
  return structuredClone(EXAMPLES)
}
